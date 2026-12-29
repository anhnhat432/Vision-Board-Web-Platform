import { ImagePlus, Info, Loader2, Package, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Switch } from "@/app/components/ui/switch";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import type { CatalogItem, CatalogItemType } from "@/features/order/catalog/types";
import { formatVnd } from "@/features/order/lib/pricing";
import { getApiBaseUrl } from "@/lib/api/apiClient";
import { authedFetch } from "@/lib/auth/authedFetch";

import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import { getErrorMessage } from "../components/admin/utils";

function buildAdminApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/api/") ? path.slice(4) : path;
  const apiPath = normalizedPath.startsWith("/") ? normalizedPath : `/${normalizedPath}`;
  return `${getApiBaseUrl()}${apiPath}`;
}

async function adminFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authedFetch(buildAdminApiUrl(path), {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

interface CatalogResponse {
  data: CatalogItem[];
}

interface CatalogItemResponse {
  data: CatalogItem;
}

const ALLOWED_THUMBNAIL_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;

const TAB_LABELS: Record<CatalogItemType, string> = {
  frame: "Khung gỗ",
  theme: "Set ảnh",
  sticker: "Sticker",
};

export function AdminCatalogPage() {
  const isCompact = useIsAdminCompact();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await adminFetch<CatalogResponse>("/api/admin/order-catalog");
      setItems(json.data);
      setHasLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách sản phẩm kit."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function updatePrice(itemId: string, priceVnd: number) {
    setError(null);
    setSaving(itemId);
    const prev = items;
    setItems(items.map((i) => (i.itemId === itemId ? { ...i, priceVnd } : i)));
    try {
      await adminFetch(`/api/admin/order-catalog/${encodeURIComponent(itemId)}`, {
        method: "PUT",
        body: JSON.stringify({ priceVnd }),
      });
    } catch (err) {
      setItems(prev);
      setError(`Lỗi lưu giá: ${err}`);
    } finally {
      setSaving(null);
    }
  }

  async function toggleActive(itemId: string, isActive: boolean) {
    setError(null);
    setSaving(itemId);
    const prev = items;
    setItems(items.map((i) => (i.itemId === itemId ? { ...i, isActive } : i)));
    try {
      await adminFetch(`/api/admin/order-catalog/${encodeURIComponent(itemId)}/active`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
    } catch (err) {
      setItems(prev);
      setError(`Lỗi đổi trạng thái: ${err}`);
    } finally {
      setSaving(null);
    }
  }

  async function uploadThumbnail(itemId: string, file: File) {
    if (!ALLOWED_THUMBNAIL_MIMES.has(file.type)) {
      setError("Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.");
      return;
    }
    if (file.size > MAX_THUMBNAIL_BYTES) {
      setError("Ảnh quá lớn. Tối đa 2MB.");
      return;
    }

    setError(null);
    setUploading(itemId);
    try {
      const formData = new FormData();
      formData.append("thumbnail", file);
      const res = await authedFetch(
        buildAdminApiUrl(`/api/admin/order-catalog/${encodeURIComponent(itemId)}/thumbnail`),
        {
          method: "POST",
          credentials: "include",
          body: formData,
        },
      );
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as { message?: string };
          if (body?.message) message = body.message;
        } catch {
          // ignore body parse error
        }
        throw new Error(message);
      }
      const json = (await res.json()) as CatalogItemResponse;
      const updated = json.data;
      setItems((prev) =>
        prev.map((i) => (i.itemId === itemId ? { ...i, thumbnail: updated.thumbnail } : i)),
      );
    } catch (err) {
      setError(`Lỗi tải ảnh: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(null);
      const input = fileInputs.current[itemId];
      if (input) input.value = "";
    }
  }

  function renderTab(type: CatalogItemType) {
    const list = items.filter((i) => i.type === type).sort((a, b) => a.sortOrder - b.sortOrder);

    return (
      <AdminDataPanel title={`Danh sách ${TAB_LABELS[type]}`} visuallyHiddenTitle busy={loading}>
        {list.length === 0 ? (
          <div className="p-4">
            <AdminEmptyState
              icon={Package}
              title="Chưa có sản phẩm nào"
              description={`Nhóm ${TAB_LABELS[type]} chưa có sản phẩm nào trong hệ thống.`}
            />
          </div>
        ) : isCompact ? (
          /* Mobile list matching design-mockup/mobile/50-admin-san-pham.png */
          <ul className="divide-y divide-app-line">
            {list.map((item) => (
              <li key={item.itemId} className="space-y-3 p-4">
                <div className="flex items-center gap-3.5">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.label}
                      className="h-14 w-14 shrink-0 rounded-xl border border-app-line object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-app-accent-soft text-app-accent">
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-app-ink">{item.label}</p>
                    <p className="truncate text-sm text-app-ink-muted">
                      {formatVnd(item.priceVnd)} · <span className="font-mono text-xs">{item.itemId}</span>
                    </p>
                  </div>
                  <Switch
                    checked={item.isActive}
                    disabled={saving === item.itemId}
                    onCheckedChange={(checked) => void toggleActive(item.itemId, Boolean(checked))}
                    aria-label={`${item.label}: ${item.isActive ? "đang bán" : "đã ẩn"}`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    aria-label={`Giá ${item.label}`}
                    className={`${adminInput} h-9 w-32 text-left tabular-nums`}
                    defaultValue={item.priceVnd}
                    disabled={saving === item.itemId}
                    onBlur={(event) => {
                      const value = Number(event.target.value);
                      if (!Number.isFinite(value) || value < 0) return;
                      if (value !== item.priceVnd) void updatePrice(item.itemId, value);
                    }}
                  />
                  <input
                    ref={(el) => {
                      fileInputs.current[item.itemId] = el;
                    }}
                    type="file"
                    aria-label={`Tải ảnh cho ${item.label}`}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadThumbnail(item.itemId, file);
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                    aria-label={`Đổi ảnh ${item.label}`}
                    disabled={uploading === item.itemId}
                    onClick={() => fileInputs.current[item.itemId]?.click()}
                  >
                    {uploading === item.itemId ? (
                      <span className="inline-flex items-center gap-1">
                        <Loader2
                          className="h-3 w-3 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                        Đang tải lên…
                      </span>
                    ) : (
                      "Đổi ảnh"
                    )}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          /* Desktop table matching design-mockup/web/50-admin-san-pham.png */
          <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
            <TableCaption className="sr-only">Danh sách {TAB_LABELS[type]}</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Sản phẩm
                </TableHead>
                <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                  Giá
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Hiện trên trang đặt
                </TableHead>
                <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                  Ảnh đại diện
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {list.map((item) => (
                <TableRow key={item.itemId} className="border-app-line hover:bg-app-bg-subtle/40">
                  <TableCell>
                    <div className="flex items-center gap-3.5">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.label}
                          className="h-14 w-[72px] shrink-0 rounded-xl border border-app-line object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-[72px] shrink-0 items-center justify-center rounded-xl bg-app-accent-soft text-app-accent">
                          <ImagePlus className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-app-ink">{item.label}</p>
                        <p className="font-mono text-xs text-app-ink-muted">{item.itemId}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Input
                        type="number"
                        aria-label={`Giá ${item.label}`}
                        className={`${adminInput} h-10 w-32 text-right tabular-nums`}
                        defaultValue={item.priceVnd}
                        disabled={saving === item.itemId}
                        onBlur={(event) => {
                          const value = Number(event.target.value);
                          if (!Number.isFinite(value) || value < 0) return;
                          if (value !== item.priceVnd) void updatePrice(item.itemId, value);
                        }}
                      />
                      <span className="min-w-[76px] text-right text-sm tabular-nums text-app-ink-muted">
                        {formatVnd(item.priceVnd)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="inline-flex items-center gap-2.5 text-sm">
                      <Switch
                        checked={item.isActive}
                        disabled={saving === item.itemId}
                        onCheckedChange={(checked) => void toggleActive(item.itemId, Boolean(checked))}
                        aria-label={`${item.label}: ${item.isActive ? "đang bán" : "đã ẩn"}`}
                      />
                      <span className={item.isActive ? "font-medium text-app-accent" : "text-app-ink-muted"}>
                        {item.isActive ? "Đang bán" : "Đã ẩn"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <input
                      ref={(el) => {
                        fileInputs.current[item.itemId] = el;
                      }}
                      type="file"
                      aria-label={`Tải ảnh cho ${item.label}`}
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void uploadThumbnail(item.itemId, file);
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3.5 text-app-ink hover:bg-app-bg-subtle"
                      aria-label={`Đổi ảnh ${item.label}`}
                      disabled={uploading === item.itemId}
                      onClick={() => fileInputs.current[item.itemId]?.click()}
                    >
                      {uploading === item.itemId ? (
                        <span className="inline-flex items-center gap-1">
                          <Loader2
                            className="h-3 w-3 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                          Đang tải lên…
                        </span>
                      ) : (
                        "Đổi ảnh"
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </AdminDataPanel>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Sản phẩm kit"
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={loading}
            onClick={() => void refresh()}
          >
            {loading ? (
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Tải lại
          </Button>
        }
      />

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          onDismiss={() => setError(null)}
          dismissLabel="Đóng lỗi sản phẩm kit"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void refresh()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {loading && items.length === 0 ? (
        <div className="flex min-h-[36vh] items-center justify-center" role="status">
          <Loader2
            className="h-6 w-6 animate-spin text-app-ink-muted motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span className="sr-only">Đang tải danh sách sản phẩm kit</span>
        </div>
      ) : error && !hasLoaded ? null : (
        <Tabs defaultValue="frame" className="space-y-5">
          <TabsList
            aria-label="Loại sản phẩm kit"
            className="h-auto flex-wrap justify-start gap-2 rounded-none border-0 bg-transparent p-0 shadow-none"
          >
            {(["frame", "theme", "sticker"] as const).map((type) => (
              <TabsTrigger
                key={type}
                value={type}
                className="h-10 rounded-full border border-app-line bg-app-surface px-4 text-[15px] font-medium text-app-ink data-[state=active]:border-app-ink data-[state=active]:bg-app-ink data-[state=active]:text-app-bg data-[state=active]:shadow-none"
              >
                {TAB_LABELS[type]} {items.filter((item) => item.type === type).length}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="frame" className="mt-0">
            {renderTab("frame")}
          </TabsContent>
          <TabsContent value="theme" className="mt-0">
            {renderTab("theme")}
          </TabsContent>
          <TabsContent value="sticker" className="mt-0">
            {renderTab("sticker")}
          </TabsContent>
        </Tabs>
      )}

      <div className="flex items-start gap-3 rounded-xl bg-app-accent-soft px-4 py-3.5 text-[15px] text-app-ink">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
        <p>Thay đổi có hiệu lực khi khách tải lại trang đặt kit.</p>
      </div>
    </div>
  );
}

export default AdminCatalogPage;
