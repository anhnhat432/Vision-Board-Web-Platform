import { ArrowLeft, ArrowRight, Loader2, Percent, Plus, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type AdminCouponUsageSummary,
  type AdminDiscountCreatePayload,
  type AdminDiscountSummary,
  adminCreateDiscount,
  adminDeleteDiscount,
  adminListCouponUsages,
  adminListDiscounts,
  adminUpdateDiscount,
} from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { useAdminSearch } from "../components/admin/AdminSearchContext";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import { formatDate, formatVnd, getErrorMessage } from "../components/admin/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Checkbox } from "../components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

const DISCOUNT_TYPE_LABELS: Record<string, string> = {
  coupon: "Mã nhập tay",
  sale_event: "Đợt ưu đãi",
};

const DEFAULT_FORM: AdminDiscountCreatePayload = {
  type: "coupon",
  code: "",
  name: "",
  discountType: "percentage",
  discountValue: 10,
  startsAt: new Date().toISOString(),
  appliesTo: ["PLUS", "physical_order"],
};

type FormStep = 1 | 2 | 3;
const TOTAL_STEPS = 3;

function getDiscountLabel(d: AdminDiscountSummary): string {
  if (d.discountType === "percentage") return `${d.discountValue}%`;
  return formatVnd(d.discountValue);
}

function getUsageLabel(d: AdminDiscountSummary): string {
  if (d.maxUses) return `${d.usedCount} trên ${d.maxUses}`;
  return `${d.usedCount} lượt`;
}

function getUsagePercent(d: AdminDiscountSummary): number | null {
  if (!d.maxUses || d.maxUses <= 0) return null;
  return Math.min(100, Math.round((d.usedCount / d.maxUses) * 100));
}

export function AdminDiscountsPage() {
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";
  const isCompact = useIsAdminCompact();

  const [items, setItems] = useState<AdminDiscountSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [showInactive, setShowInactive] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDiscountSummary | null>(null);
  const [form, setForm] = useState<AdminDiscountCreatePayload>({ ...DEFAULT_FORM });
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState<FormStep>(1);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminDiscountSummary | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<AdminDiscountSummary | null>(null);

  const [usagesOpen, setUsagesOpen] = useState(false);
  const [usagesDiscount, setUsagesDiscount] = useState<AdminDiscountSummary | null>(null);
  const [usages, setUsages] = useState<AdminCouponUsageSummary[]>([]);
  const [usagesTotal, setUsagesTotal] = useState(0);
  const [usagesLoading, setUsagesLoading] = useState(false);
  const [usagesError, setUsagesError] = useState<string | null>(null);
  const limit = 100;

  const handleSearchChange = useCallback((next: string) => {
    setPage(1);
    setQuery(next);
  }, []);
  useAdminSearch(query, handleSearchChange, "Tìm mã, tên ưu đãi");

  const loadDiscounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminListDiscounts({
        q: query,
        type: typeFilter || undefined,
        active: showInactive ? undefined : true,
        page,
        limit,
      });
      const boundedPages = Math.max(1, result.totalPages);
      if (page > boundedPages) {
        setPage(boundedPages);
        return;
      }
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
      setTotalPages(boundedPages);
      setHasLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải danh sách mã giảm giá."));
    } finally {
      setLoading(false);
    }
  }, [page, query, showInactive, typeFilter]);

  useEffect(() => {
    if (authLoading || userProfileLoading) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    void loadDiscounts();
  }, [authLoading, isAdmin, user, userProfileLoading, loadDiscounts]);

  const openCreate = () => {
    setFormError(null);
    setEditing(null);
    setCurrentStep(1);
    setForm({
      ...DEFAULT_FORM,
      startsAt: new Date().toISOString(),
    });
    setFormOpen(true);
  };

  const openEdit = (d: AdminDiscountSummary) => {
    setFormError(null);
    setEditing(d);
    setCurrentStep(1);
    setForm({
      type: d.type,
      code: d.code,
      name: d.name,
      discountType: d.discountType,
      discountValue: d.discountValue,
      minAmount: d.minAmount ?? undefined,
      maxUses: d.maxUses ?? undefined,
      startsAt: d.startsAt,
      endsAt: d.endsAt ?? undefined,
      appliesTo: d.appliesTo,
      active: d.active,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.code.trim() || !form.name.trim()) {
      toast.error("Vui lòng nhập mã và tên.");
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await adminUpdateDiscount(editing._id, form);
        toast.success("Đã cập nhật mã giảm giá.");
      } else {
        await adminCreateDiscount(form);
        toast.success("Đã tạo mã giảm giá.");
      }
      setFormOpen(false);
      await loadDiscounts();
    } catch (err) {
      setFormError(getErrorMessage(err, "Không thể lưu mã giảm giá."));
    } finally {
      setSubmitting(false);
    }
  };

  const performToggleActive = async (d: AdminDiscountSummary) => {
    setMutationError(null);
    setActionBusy(true);
    try {
      await adminUpdateDiscount(d._id, { active: !d.active });
      toast.success(d.active ? "Đã tắt mã giảm giá." : "Đã bật mã giảm giá.");
      setDeactivateTarget(null);
      await loadDiscounts();
    } catch (err) {
      setMutationError(getErrorMessage(err, "Không thể thay đổi trạng thái."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleActive = (d: AdminDiscountSummary) => {
    if (d.active) {
      setMutationError(null);
      setDeactivateTarget(d);
      return;
    }
    void performToggleActive(d);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setMutationError(null);
    setActionBusy(true);
    try {
      await adminDeleteDiscount(deleteTarget._id);
      toast.success("Đã vô hiệu hóa mã giảm giá.");
      setDeleteTarget(null);
      await loadDiscounts();
    } catch (err) {
      setMutationError(getErrorMessage(err, "Không thể xóa mã giảm giá."));
    } finally {
      setActionBusy(false);
    }
  };

  const openUsages = async (d: AdminDiscountSummary) => {
    setUsagesError(null);
    setUsagesDiscount(d);
    setUsagesOpen(true);
    setUsagesLoading(true);
    try {
      const result = await adminListCouponUsages(d._id, 1, 50);
      setUsages(result.items);
      setUsagesTotal(result.total);
    } catch (err) {
      setUsagesError(getErrorMessage(err, "Không thể tải lịch sử sử dụng."));
    } finally {
      setUsagesLoading(false);
    }
  };

  const isExpired = (d: AdminDiscountSummary): boolean => {
    if (!d.endsAt) return false;
    return new Date(d.endsAt) < new Date();
  };

  const toggleAppliesTo = (target: string) => {
    setForm((f) => {
      const current = f.appliesTo ?? ["PLUS", "physical_order"];
      if (current.includes(target)) {
        const next = current.filter((t) => t !== target);
        return { ...f, appliesTo: next.length > 0 ? next : ["PLUS"] };
      }
      return { ...f, appliesTo: [...current, target] };
    });
  };

  const previewOriginal = 99000;
  const previewFinal =
    form.discountType === "percentage"
      ? Math.max(previewOriginal - Math.round((previewOriginal * form.discountValue) / 100), 1000)
      : Math.max(previewOriginal - form.discountValue, 1000);

  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Giảm giá"
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              type="button"
              className="h-11 flex-1 gap-2 rounded-xl bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover sm:flex-none"
              onClick={openCreate}
              disabled={!isAdmin}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tạo mới
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
              onClick={() => void loadDiscounts()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
              Tải lại
            </Button>
          </div>
        }
      />

      {/* Quick filter chips matching mockup */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={!showInactive}
          onClick={() => {
            setPage(1);
            setShowInactive(false);
          }}
          className={`inline-flex h-10 items-center rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
            !showInactive
              ? "border-app-ink bg-app-ink text-app-bg"
              : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
          }`}
        >
          Đang chạy
        </button>
        <button
          type="button"
          aria-pressed={showInactive}
          onClick={() => {
            setPage(1);
            setShowInactive(true);
          }}
          className={`inline-flex h-10 items-center rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
            showInactive
              ? "border-app-ink bg-app-ink text-app-bg"
              : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
          }`}
        >
          Tất cả (gồm đã tắt)
        </button>
      </div>

      <AdminToolbar
        label="Bộ lọc giảm giá"
        meta={hasLoaded ? `${total.toLocaleString("vi-VN")} mã giảm giá` : undefined}
      >
        <div className="relative w-full sm:max-w-md md:hidden">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Tìm kiếm giảm giá"
            autoComplete="off"
            placeholder="Tìm mã, tên ưu đãi"
            value={query}
            onChange={(event) => handleSearchChange(event.target.value)}
            className={`${adminInput} pl-10`}
          />
        </div>
        <Select
          value={typeFilter || "all"}
          onValueChange={(value) => {
            setPage(1);
            setTypeFilter(value === "all" ? "" : value);
          }}
        >
          <SelectTrigger className={`${adminInput} w-full sm:w-44`} aria-label="Loại ưu đãi">
            <SelectValue placeholder="Tất cả loại" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả loại</SelectItem>
            <SelectItem value="coupon">Mã nhập tay</SelectItem>
            <SelectItem value="sale_event">Đợt ưu đãi</SelectItem>
          </SelectContent>
        </Select>
      </AdminToolbar>

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void loadDiscounts()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {mutationError && deleteTarget === null && deactivateTarget === null ? (
        <AdminFeedbackBanner
          tone="error"
          summary={mutationError}
          onDismiss={() => setMutationError(null)}
          dismissLabel="Đóng lỗi cập nhật mã giảm giá"
        />
      ) : null}

      {initialLoadFailed ? null : (
        <AdminDataPanel title="Danh sách mã giảm giá" visuallyHiddenTitle busy={loading}>
          {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-3 p-10 text-app-ink-muted" role="status">
            <Loader2
              className="h-5 w-5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span>Đang tải danh sách mã giảm giá...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <AdminEmptyState icon={Percent} title="Chưa có mã giảm giá nào." />
          </div>
        ) : isCompact ? (
          /* Mobile card list matching design-mockup/mobile/51-admin-giam-gia.png */
          <ul className="divide-y divide-app-line">
            {items.map((d) => {
              const usagePercent = getUsagePercent(d);
              return (
                <li key={d._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-base font-semibold uppercase text-app-ink">
                        {d.code}
                      </p>
                      <p className="text-sm text-app-ink-muted">{d.name}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {d.active ? (
                        <AdminStatusBadge tone="completed">Đang chạy</AdminStatusBadge>
                      ) : (
                        <AdminStatusBadge tone="expired">Đã tắt</AdminStatusBadge>
                      )}
                      {d.active && isExpired(d) ? (
                        <AdminStatusBadge tone="pending">Hết hạn</AdminStatusBadge>
                      ) : null}
                    </div>
                  </div>

                  <dl className="space-y-2 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Giảm</dt>
                      <dd className="text-right">
                        <span className="block font-semibold text-app-ink">
                          {getDiscountLabel(d)}
                        </span>
                        {d.minAmount ? (
                          <span className="block text-xs text-app-ink-muted">
                            Đơn từ {formatVnd(d.minAmount)}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Đã dùng</dt>
                      <dd className="w-36 text-right">
                        <span className="font-medium tabular-nums text-app-ink">
                          {getUsageLabel(d)}
                        </span>
                        {usagePercent !== null ? (
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-app-line">
                            <div
                              className="h-full rounded-full bg-app-accent"
                              style={{ width: `${usagePercent}%` }}
                            />
                          </div>
                        ) : null}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Thời hạn</dt>
                      <dd className="text-right text-app-ink-soft">
                        {formatDate(d.startsAt)}
                        {d.endsAt ? ` đến ${formatDate(d.endsAt)}` : " · Không giới hạn"}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3.5 text-app-ink hover:bg-app-bg-subtle"
                      onClick={() => openEdit(d)}
                    >
                      Sửa
                    </Button>
                    {d.type === "coupon" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                        onClick={() => void openUsages(d)}
                      >
                        Chi tiết
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                      disabled={actionBusy}
                      onClick={() => handleToggleActive(d)}
                    >
                      {d.active ? "Tắt" : "Bật"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error"
                      disabled={actionBusy}
                      onClick={() => {
                        setMutationError(null);
                        setDeleteTarget(d);
                      }}
                    >
                      Xóa
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          /* Desktop table matching design-mockup/web/51-admin-giam-gia.png */
          <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
            <TableCaption className="sr-only">Danh sách mã giảm giá</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Mã
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Giảm
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Đã dùng
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Thời hạn
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Trạng thái
                </TableHead>
                <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                  Hành động
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {items.map((d) => {
                const usagePercent = getUsagePercent(d);
                return (
                  <TableRow key={d._id} className="border-app-line hover:bg-app-bg-subtle/40">
                    <TableCell className="max-w-[260px] whitespace-normal align-top">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold uppercase text-app-ink">
                          {d.code}
                        </span>
                        <Badge variant="outline" className="text-xs font-normal text-app-ink-muted">
                          {DISCOUNT_TYPE_LABELS[d.type] ?? d.type}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-sm text-app-ink-muted">{d.name}</p>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="font-semibold tabular-nums text-app-ink">
                        {getDiscountLabel(d)}
                      </p>
                      {d.minAmount ? (
                        <p className="text-xs text-app-ink-muted">
                          Đơn từ {formatVnd(d.minAmount)}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="w-32 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-sm tabular-nums text-app-ink">
                          <span>{getUsageLabel(d)}</span>
                          {d.type === "coupon" ? (
                            <button
                              type="button"
                              className="text-xs font-semibold text-app-accent hover:underline"
                              onClick={() => void openUsages(d)}
                            >
                              Chi tiết
                            </button>
                          ) : null}
                        </div>
                        {usagePercent !== null ? (
                          <div className="h-2 w-full overflow-hidden rounded-full bg-app-line">
                            <div
                              className="h-full rounded-full bg-app-accent"
                              style={{ width: `${usagePercent}%` }}
                            />
                          </div>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal align-top text-sm text-app-ink-soft">
                      <span className="block">{formatDate(d.startsAt)}</span>
                      <span className="block text-xs text-app-ink-muted">
                        {d.endsAt ? `đến ${formatDate(d.endsAt)}` : "Không giới hạn"}
                      </span>
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-col items-start gap-1">
                        {d.active ? (
                          <AdminStatusBadge tone="completed">Đang chạy</AdminStatusBadge>
                        ) : (
                          <AdminStatusBadge tone="expired">Đã tắt</AdminStatusBadge>
                        )}
                        {d.active && isExpired(d) ? (
                          <AdminStatusBadge tone="pending">Hết hạn</AdminStatusBadge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                          onClick={() => openEdit(d)}
                        >
                          Sửa
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 px-2.5 text-sm text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                          disabled={actionBusy}
                          onClick={() => handleToggleActive(d)}
                        >
                          {d.active ? "Tắt" : "Bật"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 px-2.5 text-sm text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error"
                          disabled={actionBusy}
                          onClick={() => {
                            setMutationError(null);
                            setDeleteTarget(d);
                          }}
                        >
                          Xóa
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        </AdminDataPanel>
      )}

      {totalPages > 1 ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          itemLabel="mã giảm giá"
          onPageChange={setPage}
        />
      ) : null}

      {/* Create/Edit Dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (submitting) return;
          setFormOpen(open);
          if (!open) {
            setCurrentStep(1);
            setFormError(null);
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa mã giảm giá" : "Tạo mã giảm giá mới"}</DialogTitle>
            <DialogDescription className="flex items-center gap-2">
              <span>
                {editing
                  ? "Cập nhật thông tin mã giảm giá."
                  : "Điền thông tin để tạo mã giảm giá mới."}
              </span>
              <span className="ml-auto text-xs font-medium tabular-nums text-app-ink-muted">
                Bước {currentStep}/{TOTAL_STEPS}
              </span>
            </DialogDescription>
          </DialogHeader>

          {formError ? (
            <AdminFeedbackBanner
              tone="error"
              summary={formError}
              onDismiss={() => setFormError(null)}
              dismissLabel="Đóng lỗi lưu mã giảm giá"
            />
          ) : null}

          <div className="flex gap-1.5">
            {([1, 2, 3] as FormStep[]).map((s) => (
              <div
                key={s}
                className={`h-1 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
                  s <= currentStep ? "bg-app-accent" : "bg-app-line"
                }`}
              />
            ))}
          </div>

          <div className="space-y-5 py-2">
            {currentStep === 1 && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Loại</Label>
                    <Select
                      value={form.type}
                      onValueChange={(v) => setForm({ ...form, type: v })}
                      disabled={!!editing}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="coupon">Mã nhập tay (Coupon)</SelectItem>
                        <SelectItem value="sale_event">Đợt ưu đãi</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-app-ink-muted">
                      Mã nhập tay: khách tự nhập. Đợt ưu đãi: tự động áp dụng.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Hình thức giảm</Label>
                    <Select
                      value={form.discountType}
                      onValueChange={(v) => setForm({ ...form, discountType: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Phần trăm (%)</SelectItem>
                        <SelectItem value="fixed">Số tiền cố định (VNĐ)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="discount-code">Mã code</Label>
                  <Input
                    id="discount-code"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="VD: KHOIDAU15"
                    disabled={!!editing}
                    className="font-mono uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="discount-name">Tên hiển thị</Label>
                  <Input
                    id="discount-name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="VD: Ưu đãi khởi đầu chu kỳ 12 tuần"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Giá trị giảm</Label>
                  <Input
                    type="number"
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm({ ...form, discountValue: Math.max(0, Number(e.target.value)) })
                    }
                    min={0}
                    max={form.discountType === "percentage" ? 100 : undefined}
                    className="max-w-[200px]"
                  />
                  {form.discountType === "percentage" && (
                    <p className="text-[11px] text-app-ink-muted">
                      {form.discountValue}% của {formatVnd(previewOriginal)} ={" "}
                      {formatVnd(Math.round((previewOriginal * form.discountValue) / 100))}
                    </p>
                  )}
                </div>
              </>
            )}

            {currentStep === 2 && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Đơn tối thiểu (VNĐ)</Label>
                    <Input
                      type="number"
                      value={form.minAmount ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          minAmount: e.target.value
                            ? Math.max(0, Number(e.target.value))
                            : undefined,
                        })
                      }
                      min={0}
                      placeholder="Không giới hạn"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Số lượt dùng tối đa</Label>
                    <Input
                      type="number"
                      value={form.maxUses ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          maxUses: e.target.value
                            ? Math.max(1, Number(e.target.value))
                            : undefined,
                        })
                      }
                      min={1}
                      placeholder="Không giới hạn"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Áp dụng cho</Label>
                  <div className="space-y-2 rounded-xl border border-app-line bg-app-bg-subtle p-3">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="apply-plus"
                        checked={(form.appliesTo ?? []).includes("PLUS")}
                        onCheckedChange={() => toggleAppliesTo("PLUS")}
                      />
                      <Label htmlFor="apply-plus" className="cursor-pointer text-sm">
                        <span className="font-medium">Plus</span>
                        <span className="ml-1.5 text-xs text-app-ink-muted">Gói nâng cấp</span>
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="apply-kit"
                        checked={(form.appliesTo ?? []).includes("physical_order")}
                        onCheckedChange={() => toggleAppliesTo("physical_order")}
                      />
                      <Label htmlFor="apply-kit" className="cursor-pointer text-sm">
                        <span className="font-medium">Bộ kit Vision board</span>
                        <span className="ml-1.5 text-xs text-app-ink-muted">Sản phẩm vật lý</span>
                      </Label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {currentStep === 3 && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Bắt đầu</Label>
                    <Input
                      type="datetime-local"
                      value={form.startsAt ? form.startsAt.slice(0, 16) : ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          startsAt: e.target.value
                            ? new Date(e.target.value).toISOString()
                            : new Date().toISOString(),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Kết thúc</Label>
                    <Input
                      type="datetime-local"
                      value={form.endsAt ? form.endsAt.slice(0, 16) : ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          endsAt: e.target.value
                            ? new Date(e.target.value).toISOString()
                            : undefined,
                        })
                      }
                    />
                    <p className="text-[11px] text-app-ink-muted">Để trống nếu không giới hạn</p>
                  </div>
                </div>

                {editing && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="form-active"
                      checked={form.active !== false}
                      onCheckedChange={(v) => setForm({ ...form, active: v })}
                    />
                    <Label htmlFor="form-active" className="cursor-pointer">
                      Kích hoạt
                    </Label>
                  </div>
                )}

                <div className="rounded-xl border border-app-line bg-app-bg-subtle p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-app-ink-muted">
                    Xem trước hiển thị
                  </p>
                  <div className="mb-2 flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {DISCOUNT_TYPE_LABELS[form.type] ?? form.type}
                    </Badge>
                    <span className="font-mono text-sm uppercase text-app-ink">
                      {form.code || "MA_GIAM"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-app-ink">
                    {form.name || "Tên ưu đãi"}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-sm text-app-ink-muted line-through">
                      {formatVnd(previewOriginal)}
                    </span>
                    <span className="text-lg font-semibold text-app-accent">
                      {formatVnd(previewFinal)}
                    </span>
                    <AdminStatusBadge tone="completed">
                      {form.discountType === "percentage"
                        ? `-${form.discountValue}%`
                        : `-${formatVnd(form.discountValue)}`}
                    </AdminStatusBadge>
                  </div>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="flex items-center gap-2 sm:gap-0">
            {currentStep > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep((s) => (s - 1) as FormStep)}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Quay lại
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => {
                setFormOpen(false);
                setCurrentStep(1);
                setFormError(null);
              }}
            >
              Hủy
            </Button>
            <div className="flex-1" />
            {currentStep < TOTAL_STEPS ? (
              <Button
                type="button"
                size="sm"
                className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                onClick={() => setCurrentStep((s) => (s + 1) as FormStep)}
              >
                Tiếp theo
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? "Đang lưu…" : editing ? "Cập nhật" : "Tạo mã giảm giá"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate confirmation */}
      <AlertDialog
        open={!!deactivateTarget}
        onOpenChange={(v) => {
          if (!v && !actionBusy) setDeactivateTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tắt mã giảm giá này?</AlertDialogTitle>
            <AlertDialogDescription>
              Mã “{deactivateTarget?.name}” ({deactivateTarget?.code}) sẽ ngừng áp dụng cho các đơn
              mới. Bạn có thể bật lại sau.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {mutationError ? (
            <AdminFeedbackBanner
              tone="error"
              summary={mutationError}
              onDismiss={() => setMutationError(null)}
              dismissLabel="Đóng lỗi tắt mã giảm giá"
            />
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionBusy}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={actionBusy}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              onClick={(event) => {
                event.preventDefault();
                if (deactivateTarget) void performToggleActive(deactivateTarget);
              }}
            >
              {actionBusy ? "Đang tắt..." : "Tắt mã giảm giá"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => {
          if (!v && !actionBusy) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Vô hiệu hóa discount?</AlertDialogTitle>
            <AlertDialogDescription>
              Mã “{deleteTarget?.name}” ({deleteTarget?.code}) sẽ bị vô hiệu hóa. Hành động này
              không xóa lịch sử nhưng mã sẽ không còn áp dụng được.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {mutationError ? (
            <AdminFeedbackBanner
              tone="error"
              summary={mutationError}
              onDismiss={() => setMutationError(null)}
              dismissLabel="Đóng lỗi cập nhật mã giảm giá"
            />
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionBusy}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={actionBusy}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {actionBusy ? "Đang xử lý..." : "Vô hiệu hóa"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Usages Dialog */}
      <Dialog
        open={usagesOpen}
        onOpenChange={(open) => {
          setUsagesOpen(open);
          if (!open) setUsagesError(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Lịch sử sử dụng: {usagesDiscount?.code}</DialogTitle>
            <DialogDescription>{usagesTotal} lượt sử dụng</DialogDescription>
          </DialogHeader>
          {usagesError ? <AdminFeedbackBanner tone="error" summary={usagesError} /> : null}
          {usagesLoading ? (
            <div className="flex items-center gap-3 py-8" role="status">
              <Loader2
                className="h-5 w-5 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span>Đang tải...</span>
            </div>
          ) : usages.length === 0 ? (
            <p className="py-8 text-center text-sm text-app-ink-muted">
              Chưa có lượt sử dụng nào.
            </p>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <TableCaption className="sr-only">Lịch sử sử dụng mã giảm giá</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Người dùng</TableHead>
                    <TableHead scope="col">Đơn hàng</TableHead>
                    <TableHead scope="col">Thời gian</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usages.map((u) => (
                    <TableRow key={u._id}>
                      <TableCell className="font-mono text-xs">{u.userId}</TableCell>
                      <TableCell className="font-mono text-xs">{u.orderId}</TableCell>
                      <TableCell className="text-xs">{formatDate(u.usedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
