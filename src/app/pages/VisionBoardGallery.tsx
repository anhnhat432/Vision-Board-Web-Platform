import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Download,
  Edit,
  Gem,
  Heart,
  LayoutGrid,
  List as ListIcon,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Sun,
  Target,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { type NavigateFunction, useLocation, useNavigate } from "react-router";
import { MamArtwork } from "@/app/components/shared/MascotArtwork";
import { EmptyState } from "@/app/components/states/EmptyState";
import { UpgradePaywallDialog } from "@/app/components/UpgradePaywallDialog";
import { getBackendVisionBoardId, getLocalVisionBoardId, saveVisionBoardLink } from "@/lib/api/visionBoardLinkStore";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  deleteVisionBoard as backendDeleteVisionBoard,
  getVisionBoards as backendGetVisionBoards,
} from "@/services/visionBoardService";
import { ImageWithFallback } from "../components/figma/ImageWithFallback";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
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
import { Card, CardContent } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { cn } from "../components/ui/utils";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { FREE_TIER_LIMITS, hasReachedLimit } from "../utils/feature-entitlements";
import { deleteVisionBoard, getCurrentPlan, getUserData, saveUserData, type VisionBoard } from "../utils/storage";
import { formatDisplayDate } from "../utils/storage-date-utils";
import { generateId } from "../utils/storage-types";
import {
  filterAndSortBoards,
  groupBoardsByYear,
  resolveGroupedByYear,
} from "./vision-board-gallery/gallerySelectors";

const ICON_COMPONENTS = {
  Sparkles,
  Trophy,
  Zap,
  Heart,
  Star,
  Sun,
  Moon,
  Target,
};

type IconName = keyof typeof ICON_COMPONENTS;
type VisionBoardSort = "newest" | "oldest" | "name" | "items";

function BoardPreviewIcon({ content }: { content: string }) {
  const Icon = ICON_COMPONENTS[content as IconName] ?? Sparkles;
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </div>
  );
}

/**
 * Clean gap-free bento collage preview matching mockup 35 (web + compact mobile).
 * Adapts spans strictly to real item count so no empty corner gap appears.
 */
function BoardCollagePreview({ board }: { board: VisionBoard }) {
  const images = useMemo(() => board.items.filter((item) => item.type === "image"), [board.items]);
  const quotes = useMemo(() => board.items.filter((item) => item.type === "quote"), [board.items]);
  const icons = useMemo(() => board.items.filter((item) => item.type === "icon"), [board.items]);

  if (images.length === 0 && quotes.length === 0) {
    return (
      <div className="flex h-[180px] w-full flex-col items-center justify-center gap-2 rounded-control bg-app-bg-subtle p-6 text-center sm:h-[220px]">
        <p className="text-sm font-medium text-app-ink-muted">Bảng chưa có hình ảnh hoặc câu nói nào</p>
        {icons.length > 0 ? (
          <div className="flex justify-center gap-2 pt-1">
            {icons.slice(0, 4).map((ico) => (
              <BoardPreviewIcon key={ico.id} content={ico.content} />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // Order tiles: up to 2 hero images -> primary quote -> remaining images -> secondary quote (max 6 tiles)
  type PreviewTile =
    | { id: string; kind: "image"; content: string }
    | { id: string; kind: "quote-light" | "quote-dark"; content: string };

  const tiles: PreviewTile[] = [];
  if (images[0]) tiles.push({ id: images[0].id, kind: "image", content: images[0].content });
  if (images[1]) tiles.push({ id: images[1].id, kind: "image", content: images[1].content });
  if (quotes[0]) tiles.push({ id: quotes[0].id, kind: "quote-light", content: quotes[0].content });
  for (const img of images.slice(2, 6)) {
    if (tiles.length < 6) tiles.push({ id: img.id, kind: "image", content: img.content });
  }
  if (quotes[1] && tiles.length < 6) {
    tiles.push({ id: quotes[1].id, kind: "quote-dark", content: quotes[1].content });
  }

  const getTileSpanClass = (count: number, index: number): string => {
    if (count === 1) return "col-span-6 row-span-2";
    if (count === 2) return "col-span-3 row-span-2";
    if (count === 3) return "col-span-2 row-span-2";
    if (count === 4) {
      // Exact 6x2 gap-free rectangle (2 tall + 2 stacked tiles = 12 cells)
      if (index === 0 || index === 1) return "col-span-2 row-span-2";
      return "col-span-2 row-span-1";
    }
    if (count === 5) {
      // Exact 6x2 gap-free rectangle on both mobile & desktop (matches mockup 35 proportions)
      if (index === 0) return "col-span-2 row-span-2";
      if (index === 1) return "col-span-2 row-span-2";
      if (index === 2) return "col-span-2 row-span-1";
      return "col-span-1 row-span-1";
    }
    // 6 tiles: exact 6x3 gap-free bento matching mockup 35
    if (index === 0) return "col-span-2 row-span-2";
    if (index === 1) return "col-span-2 row-span-2";
    if (index === 2) return "col-span-2 row-span-1";
    if (index === 3) return "col-span-1 row-span-2";
    if (index === 4) return "col-span-1 row-span-2";
    return "col-span-4 row-span-1";
  };

  return (
    <div className="grid grid-flow-dense auto-rows-[76px] grid-cols-6 gap-2 sm:auto-rows-[116px] sm:gap-2.5">
      {tiles.map((tile, index) => {
        const spanClass = getTileSpanClass(tiles.length, index);
        if (tile.kind === "image") {
          return (
            <div key={tile.id} className={cn("overflow-hidden rounded-control bg-app-bg-subtle", spanClass)}>
              <ImageWithFallback src={tile.content} alt={board.name} className="h-full w-full object-cover" />
            </div>
          );
        }
        return (
          <div
            key={tile.id}
            className={cn(
              "flex items-end rounded-control p-2.5 font-serif text-xs font-bold leading-snug sm:p-4 sm:text-base",
              tile.kind === "quote-light" ? "bg-app-highlight text-app-band" : "bg-app-band text-white",
              spanClass,
            )}
          >
            <p className="line-clamp-3">{tile.content}</p>
          </div>
        );
      })}
    </div>
  );
}

function BoardListView({
  boards,
  navigate,
  onDeleteClick,
}: {
  boards: VisionBoard[];
  navigate: NavigateFunction;
  onDeleteClick: (id: string) => void;
}) {
  const { user } = useAuthContext();

  return (
    <Card className="overflow-hidden rounded-card border border-app-line bg-app-surface shadow-none">
      <div className="divide-y divide-app-line">
        {boards.map((board) => {
          const imageCount = board.items.filter((item) => item.type === "image").length;
          const quoteCount = board.items.filter((item) => item.type === "quote").length;
          const backendId = getBackendVisionBoardId(board.id);
          const isSynced = Boolean(backendId);
          const firstImage = board.items.find((item) => item.type === "image")?.content;

          return (
            <div
              key={board.id}
              className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-app-bg-subtle sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-control border border-app-line bg-app-bg-subtle">
                  {firstImage ? (
                    <ImageWithFallback src={firstImage} alt={board.name} className="h-full w-full object-cover" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-app-ink-muted" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-serif text-base font-bold text-app-ink">{board.name}</h3>
                    <Badge variant="outline" className="border-app-line bg-app-bg-subtle text-xs text-app-ink-soft">
                      {board.year}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-app-ink-muted">
                    Tạo ngày {formatDisplayDate(board.createdAt)} · {imageCount} ảnh · {quoteCount} câu nói
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                {user ? (
                  isSynced ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-app-status-success">
                      <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                      Đã đồng bộ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-app-ink-muted">
                      <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Lưu trên thiết bị
                    </span>
                  )
                ) : null}

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/vision-board/${board.id}`)}
                    aria-label={`Chỉnh sửa bảng ${board.name}`}
                  >
                    <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                    Chỉnh sửa
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0 text-app-status-error hover:bg-app-status-error/10 hover:text-app-status-error"
                    onClick={() => onDeleteClick(board.id)}
                    aria-label={`Xóa bảng ${board.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function BoardGridCard({
  board,
  isSpotlight,
  user,
  navigate,
  onDeleteClick,
}: {
  board: VisionBoard;
  isSpotlight: boolean;
  user: ReturnType<typeof useAuthContext>["user"];
  navigate: NavigateFunction;
  onDeleteClick: (id: string) => void;
}) {
  const backendId = getBackendVisionBoardId(board.id);
  const isSynced = Boolean(backendId);

  return (
    <Card
      className={cn(
        "overflow-hidden rounded-card border border-app-line bg-app-surface shadow-none",
        isSpotlight ? "ring-2 ring-app-accent" : "",
      )}
    >
      <CardContent className="space-y-4 p-3 sm:p-5">
        <BoardCollagePreview board={board} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="break-words font-serif text-xl font-bold leading-snug text-app-ink">{board.name}</h3>
              <Badge variant="outline" className="border-app-line bg-app-bg-subtle text-xs text-app-ink-soft">
                {board.year}
              </Badge>
              {isSpotlight ? (
                <Badge className="border-0 bg-app-accent text-xs text-[var(--app-ink-on-accent)]">Vừa lưu</Badge>
              ) : null}
              {user ? (
                isSynced ? (
                  <span title="Đã đồng bộ tài khoản">
                    <Cloud className="h-4 w-4 text-app-status-success" aria-hidden="true" />
                  </span>
                ) : (
                  <span title="Chỉ lưu trên thiết bị">
                    <CloudOff className="h-4 w-4 text-app-ink-muted" aria-hidden="true" />
                  </span>
                )
              ) : null}
            </div>
            <p className="mt-1 text-sm text-app-ink-muted">Tạo ngày {formatDisplayDate(board.createdAt)}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="bg-app-surface"
              onClick={() => navigate(`/vision-board/${board.id}`)}
              aria-label={`Chỉnh sửa bảng ${board.name}`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Chỉnh sửa
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="bg-app-surface"
              onClick={() => navigate(`/vision-board/${board.id}?export=1`)}
              aria-label={`Tải hình nền bảng ${board.name}`}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải hình nền
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-9 w-9 p-0 text-app-ink-muted hover:bg-app-status-error/10 hover:text-app-status-error"
              onClick={() => onDeleteClick(board.id)}
              aria-label={`Xóa bảng ${board.name}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function VisionBoardGallery() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthContext();
  const { userData, reloadUserData } = useSyncedUserData();
  const [boardToDelete, setBoardToDelete] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [isLimitPaywallOpen, setIsLimitPaywallOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [sortBy, setSortBy] = useState<VisionBoardSort>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    if (!user) return;

    void backendGetVisionBoards()
      .then((backendBoards) => {
        if (backendBoards.length === 0) return;

        const localData = getUserData();
        let didHydrate = false;

        for (const backendBoard of backendBoards) {
          const existingLocalId = getLocalVisionBoardId(backendBoard.id);
          if (existingLocalId) continue;

          const localBoard: VisionBoard = {
            id: generateId("board"),
            name: backendBoard.name,
            year: backendBoard.year,
            items: backendBoard.items.map((item) => ({
              id: generateId("item"),
              type: item.type,
              content: item.content,
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
            })),
            createdAt: backendBoard.createdAt,
          };

          localData.visionBoards.push(localBoard);
          saveVisionBoardLink(localBoard.id, backendBoard.id);
          didHydrate = true;
        }

        if (didHydrate) {
          saveUserData(localData);
          reloadUserData();
        }
      })
      .catch((err: unknown) => {
        console.warn("Backend vision board hydration failed silently.", err);
      });
  }, [user, reloadUserData]);

  useEffect(() => {
    if (userData) {
      setLoadError(false);
      return;
    }
    try {
      getUserData();
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [userData]);

  const handleRetryLoad = () => {
    setLoadError(false);
    reloadUserData();
  };

  const handleDeleteBoard = (boardId: string) => {
    setBoardToDelete(boardId);
  };

  const confirmDeleteBoard = () => {
    if (!boardToDelete) return;
    deleteVisionBoard(boardToDelete);

    if (user) {
      const backendId = getBackendVisionBoardId(boardToDelete);
      if (backendId) {
        void backendDeleteVisionBoard(backendId).catch(() => {});
      }
    }

    setBoardToDelete(null);
    reloadUserData();
  };

  const originalYears = useMemo(() => {
    if (!userData) return [];
    const yrs = userData.visionBoards.map((b) => b.year);
    return Array.from(new Set(yrs)).sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10));
  }, [userData]);

  const filteredAndSortedBoards = useMemo(() => {
    if (!userData) return [];
    return filterAndSortBoards(userData.visionBoards, searchTerm, selectedYear, sortBy);
  }, [userData, searchTerm, selectedYear, sortBy]);

  const isGroupedByYear = resolveGroupedByYear(viewMode, searchTerm, sortBy);

  const boardsByYear = useMemo(() => groupBoardsByYear(filteredAndSortedBoards), [filteredAndSortedBoards]);

  const activeYears = useMemo(
    () => Object.keys(boardsByYear).sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10)),
    [boardsByYear],
  );

  if (loadError) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 pb-12 pt-8 sm:px-6 lg:px-8">
        <EmptyState
          icon={<AlertTriangle className="h-10 w-10 text-app-status-error" aria-hidden="true" />}
          title="Không tải được dữ liệu thư viện"
          description="Đã xảy ra sự cố khi đọc dữ liệu thư viện trên thiết bị này. Vui lòng thử lại."
          actions={<Button onClick={handleRetryLoad}>Thử lại</Button>}
        />
      </div>
    );
  }

  if (!userData) return <VisionBoardGallerySkeleton />;

  const currentPlanCode = getCurrentPlan(userData);
  const reachedBoardLimit = currentPlanCode === "FREE" && hasReachedLimit(userData, "maxVisionBoards");
  const spotlightBoardId =
    typeof location.state === "object" && location.state && "spotlightBoardId" in location.state
      ? (location.state as { spotlightBoardId?: string }).spotlightBoardId
      : undefined;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-12 pt-8 sm:px-6 lg:px-8">
      <UpgradePaywallDialog
        open={isLimitPaywallOpen}
        onOpenChange={setIsLimitPaywallOpen}
        context="plan"
        currentPlan={currentPlanCode}
        title={`Gói Miễn phí lưu được ${FREE_TIER_LIMITS.maxVisionBoards} bảng`}
        description="Nâng cấp Plus để giữ thêm bảng tầm nhìn cho từng năm."
        source="paywall_dialog"
      />

      <AlertDialog
        open={Boolean(boardToDelete)}
        onOpenChange={(open) => {
          if (!open) setBoardToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa vision board này?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động này không thể hoàn tác. Toàn bộ hình ảnh, câu nói và biểu tượng trong bảng sẽ bị xóa vĩnh viễn
              khỏi thiết bị này và tài khoản.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteBoard}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clean page header matching mockup 35 */}
      <ScreenGuide {...SCREEN_GUIDES.visionBoardGallery} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 data-slot="page-hero-title" className="font-serif text-3xl font-bold leading-tight text-app-ink sm:text-4xl">
            Thư viện
          </h1>
          {userData.visionBoards.length > 0 ? (
            <p className="text-sm text-app-ink-muted sm:text-base">Các bảng tầm nhìn của bạn, xếp theo năm.</p>
          ) : null}
        </div>

        {userData.visionBoards.length > 0 ? (
          <Button
            variant="outline"
            className="w-full bg-app-surface sm:w-auto"
            onClick={() => navigate("/vision-board")}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tạo bảng mới
          </Button>
        ) : null}
      </header>

      {/* Compact filter/search toolbar when boards exist (keeps all search/year/sort/view features) */}
      {userData.visionBoards.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-card border border-app-line bg-app-surface p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:max-w-[260px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Tìm bảng tầm nhìn theo tên"
                placeholder="Tìm tên bảng tầm nhìn..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-[var(--r-input)] border border-app-line bg-app-surface py-2 pl-9 pr-3 text-sm text-app-ink placeholder:text-app-ink-muted focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent"
              />
            </div>

            <select
              aria-label="Lọc bảng theo năm"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-[var(--r-input)] border border-app-line bg-app-surface px-3 py-2 text-sm font-medium text-app-ink-soft focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent"
            >
              <option value="all">Tất cả năm</option>
              {originalYears.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Sắp xếp danh sách bảng"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as VisionBoardSort)}
              className="rounded-[var(--r-input)] border border-app-line bg-app-surface px-3 py-2 text-sm font-medium text-app-ink-soft focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent"
            >
              <option value="newest">Mới nhất trước</option>
              <option value="oldest">Cũ nhất trước</option>
              <option value="name">Tên A - Z</option>
              <option value="items">Nhiều phần tử nhất</option>
            </select>
          </div>

          <div className="flex items-center gap-1 self-end rounded-[var(--r-input)] border border-app-line bg-app-bg-subtle p-0.5 sm:self-center">
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-8 rounded-[var(--r-input)] px-3 text-xs font-semibold",
                viewMode === "grid"
                  ? "border border-app-line bg-app-surface text-app-accent"
                  : "text-app-ink-muted hover:text-app-ink",
              )}
              aria-label="Xem dạng lưới"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Lưới
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-8 rounded-[var(--r-input)] px-3 text-xs font-semibold",
                viewMode === "list"
                  ? "border border-app-line bg-app-surface text-app-accent"
                  : "text-app-ink-muted hover:text-app-ink",
              )}
              aria-label="Xem dạng danh sách"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
            >
              <ListIcon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Danh sách
            </Button>
          </div>
        </div>
      ) : null}

      {/* Main Boards Content */}
      {userData.visionBoards.length === 0 ? (
        <section className="flex flex-col items-start gap-5 rounded-card border border-app-line bg-app-surface px-5 py-7 lg:p-12">
          <div aria-hidden="true">
            <span className="sm:hidden">
              <MamArtwork width={72} title="Mầm" />
            </span>
            <span className="hidden sm:block">
              <MamArtwork width={92} title="Mầm" />
            </span>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold leading-snug text-app-ink sm:text-2xl">
              Đặt điều bạn muốn ở nơi mình nhìn thấy
            </h2>
            <p className="mt-1.5 max-w-[480px] text-sm leading-relaxed text-app-ink-muted sm:text-base">
              Ghép vài bức ảnh và một câu nói thành bảng tầm nhìn, rồi tải về làm hình nền. Bí ý tưởng thì trả lời 4 câu
              hỏi để có bảng tự dựng.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Button size="lg" onClick={() => navigate("/vision-board")}>
              Tạo bảng đầu tiên
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate("/vision-board?mode=templates")}>
              Bắt đầu từ mẫu
            </Button>
          </div>
        </section>
      ) : filteredAndSortedBoards.length === 0 ? (
        <EmptyState
          icon={<Search className="h-10 w-10 text-app-ink-muted" aria-hidden="true" />}
          title="Không tìm thấy bảng phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc lọc các năm khác."
          actions={
            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                setSelectedYear("all");
                setSortBy("newest");
              }}
            >
              Thiết lập lại bộ lọc
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <BoardListView boards={filteredAndSortedBoards} navigate={navigate} onDeleteClick={handleDeleteBoard} />
      ) : isGroupedByYear ? (
        <div className="space-y-8">
          {activeYears.map((year) => {
            const yearBoards = boardsByYear[year];
            return (
              <section key={year} className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl font-bold text-app-ink">Năm {year}</h2>
                  <p className="mt-0.5 text-sm text-app-ink-muted">{yearBoards.length} bảng tầm nhìn</p>
                </div>

                <div className={cn("grid gap-6", yearBoards.length > 1 ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}>
                  {yearBoards.map((board) => (
                    <BoardGridCard
                      key={board.id}
                      board={board}
                      isSpotlight={spotlightBoardId === board.id}
                      user={user}
                      navigate={navigate}
                      onDeleteClick={handleDeleteBoard}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredAndSortedBoards.map((board) => (
            <BoardGridCard
              key={board.id}
              board={board}
              isSpotlight={spotlightBoardId === board.id}
              user={user}
              navigate={navigate}
              onDeleteClick={handleDeleteBoard}
            />
          ))}
        </div>
      )}

      {/* Free-tier limit note matching mockup 35 */}
      {userData.visionBoards.length > 0 && reachedBoardLimit ? (
        <div className="flex flex-col gap-3 rounded-card bg-app-accent-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-sm leading-relaxed text-app-ink">
            <Gem className="mt-0.5 h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
            <p>
              <strong className="font-semibold">Gói Miễn phí lưu được {FREE_TIER_LIMITS.maxVisionBoards} bảng.</strong>{" "}
              Nâng cấp Plus để giữ thêm bảng cho từng năm.
            </p>
          </div>
          <Button
            size="sm"
            className="shrink-0 self-start sm:self-center"
            onClick={() => setIsLimitPaywallOpen(true)}
          >
            Mở Plus
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function VisionBoardGallerySkeleton() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 pb-12 pt-8 sm:px-6 lg:px-8"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Đang tải bộ sưu tập tầm nhìn...</span>
      <Skeleton className="h-24 rounded-card bg-app-line/60" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
        <Skeleton className="h-24 rounded-card bg-app-line/40 md:col-span-2" />
        <Skeleton className="h-24 rounded-card bg-app-line/40" />
        <Skeleton className="h-24 rounded-card bg-app-line/40" />
      </div>
      <Skeleton className="h-12 rounded-card bg-app-line/40" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <Skeleton key={index} className="aspect-[16/11] rounded-card bg-app-line/50" />
        ))}
      </div>
    </div>
  );
}
