import {
  ArrowLeft,
  Download,
  Globe,
  Heart,
  Image,
  ImagePlus,
  LayoutGrid,
  Link2,
  Map as MapIcon,
  MessageSquareQuote,
  Moon,
  Palette,
  Shapes,
  Sparkles,
  Star,
  Sticker,
  Sun,
  Target,
  Trophy,
  Type,
  Upload,
  Wand2,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useBeforeUnload, useBlocker, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { getBackendVisionBoardId, saveVisionBoardLink } from "@/lib/api/visionBoardLinkStore";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  createVisionBoard as backendCreateVisionBoard,
  updateVisionBoard as backendUpdateVisionBoard,
} from "@/services/visionBoardService";
import { ImageWithFallback } from "../components/figma/ImageWithFallback";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { UpgradePaywallDialog } from "../components/UpgradePaywallDialog";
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
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Textarea } from "../components/ui/textarea";
import { cn } from "../components/ui/utils";
import { ItemControlsPopover } from "../components/visionBoard/ItemControlsPopover";
import { StickerSVG } from "../components/visionBoard/StickerSVGs";
import { VisionBoardCanvas } from "../components/visionBoard/VisionBoardCanvas";
import { VisionBoardSidebar } from "../components/visionBoard/VisionBoardSidebar";
import { type VisionBoardStorySeed, VisionBoardStoryWizard } from "../components/visionBoard/VisionBoardStoryWizard";
import {
  celebrateAchievementUnlock,
  celebrateSpotlight,
  getAchievementCelebrationCopy,
  getUnlockedAchievements,
} from "../utils/experience";
import { hasReachedLimit } from "../utils/feature-entitlements";
import {
  addVisionBoard,
  calculateGoalProgress,
  getCurrentPlan,
  getUserData,
  updateVisionBoard,
  type VisionBoard,
  type VisionBoardItem,
  type VisionBoardThemeId,
} from "../utils/storage";
import { LIFE_AREA_LABELS, LIFE_AREAS } from "../utils/storage-constants";
import type { VisionBoardStickerId } from "../utils/storage-types";
import {
  IMAGE_FRAME_STYLES,
  QUOTE_BACKGROUNDS,
  QUOTE_FONT_STYLES,
  SIZE_PRESETS,
  STICKER_DEFS,
  VISION_BOARD_THEMES,
} from "../utils/vision-board-config";
import {
  downloadDataUrl,
  EXPORT_RATIOS,
  type ExportOptions,
  exportVisionBoardToPng,
  getRatioLabel,
} from "../utils/vision-board-export";
import { VISION_BOARD_TEMPLATES, type VisionBoardTemplate } from "../utils/vision-board-templates";

const ICON_COMPONENTS = {
  Star,
  Heart,
  Target,
  Trophy,
  Zap,
  Sun,
  Moon,
  Sparkles,
};

type IconName = keyof typeof ICON_COMPONENTS;
type AddTab = "image" | "quote" | "goal_card" | "sticker" | "icon";
type VisionBoardItemStyle = NonNullable<VisionBoardItem["style"]>;
type ImageFrameId = NonNullable<VisionBoardItemStyle["imageFrame"]>;
type QuoteFontId = NonNullable<VisionBoardItemStyle["quoteFont"]>;
type IconSizePreset = NonNullable<VisionBoardItemStyle["sizePreset"]>;
type QuoteBackgroundId = NonNullable<VisionBoardItemStyle["quoteBackground"]>;

const ICON_OPTIONS = Object.keys(ICON_COMPONENTS) as IconName[];
const IMAGE_SUGGESTIONS = ["không gian làm việc đẹp", "buổi sáng khỏe mạnh", "du lịch tự do", "ngôi nhà mơ ước"];
const QUOTE_SUGGESTIONS = [
  "Mỗi ngày tiến một chút vẫn là tiến lên.",
  "Kỷ luật là cây cầu nối tầm nhìn với kết quả.",
  "Tôi đang xây một cuộc sống mình thật sự muốn thức dậy mỗi sáng.",
];

const TOOL_ITEMS: Array<{
  id: AddTab | "theme";
  label: string;
  icon: typeof ImagePlus;
}> = [
  { id: "image", label: "Ảnh", icon: ImagePlus },
  { id: "quote", label: "Câu nói", icon: MessageSquareQuote },
  { id: "goal_card", label: "Mục tiêu", icon: Target },
  { id: "icon", label: "Biểu tượng", icon: Shapes },
  { id: "sticker", label: "Sticker", icon: Sticker },
  { id: "theme", label: "Nền", icon: Palette },
];

function getExportRatioDescription(ratio: ExportOptions["ratio"]): string {
  if (ratio === "wallpaper") return "Để làm hình nền điện thoại - gợi nhắc mỗi lần mở máy.";
  if (ratio === "desktop") return "Để làm hình nền máy tính.";
  return "Để chia sẻ lên mạng xã hội.";
}

const CURATED_IMAGES: Array<{ label: string; url: string }> = [
  { label: "Không gian", url: "/curated/vision-board/khong-gian.webp" },
  { label: "Bình minh", url: "/curated/vision-board/binh-minh.webp" },
  { label: "Du lịch", url: "/curated/vision-board/du-lich.webp" },
  { label: "Nhà", url: "/curated/vision-board/nha.webp" },
  { label: "Vận động", url: "/curated/vision-board/van-dong.webp" },
  { label: "Thiên nhiên", url: "/curated/vision-board/thien-nhien.webp" },
  { label: "Thành phố", url: "/curated/vision-board/thanh-pho.webp" },
  { label: "Biển", url: "/curated/vision-board/bien.webp" },
  { label: "Sách", url: "/curated/vision-board/sach.webp" },
  { label: "Ẩm thực", url: "/curated/vision-board/am-thuc.webp" },
  { label: "Nghệ thuật", url: "/curated/vision-board/nghe-thuat.webp" },
  { label: "Vườn", url: "/curated/vision-board/vuon.webp" },
];

function createImageItem(
  content: string,
  items: VisionBoardItem[],
  lifeArea: string | null,
  frame: ImageFrameId,
): VisionBoardItem {
  return {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: "image",
    content,
    x: 10 + ((items.length * 6) % 48),
    y: 12 + ((items.length * 5) % 42),
    width: SIZE_PRESETS.M.width,
    height: SIZE_PRESETS.M.width,
    lifeAreaId: lifeArea ?? undefined,
    style: { sizePreset: "M", imageFrame: frame },
  };
}

function formatShortDate(iso: string): string | null {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return null;
  }
}

const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_COMPRESSED_CHARS = 600_000;
const CANVAS_MAX_WIDTH = 1200;
const CANVAS_MAX_HEIGHT = 900;

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_failed"));
    reader.onload = (evt) => {
      const raw = evt.target?.result;
      if (typeof raw !== "string") {
        reject(new Error("invalid_result"));
        return;
      }
      const img = new window.Image();
      img.onerror = () => reject(new Error("decode_failed"));
      img.onload = () => {
        const scale = Math.min(1, CANVAS_MAX_WIDTH / img.width, CANVAS_MAX_HEIGHT / img.height);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("canvas_unavailable"));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let compressed = canvas.toDataURL("image/webp", 0.8);
        if (compressed.startsWith("data:image/png")) {
          compressed = canvas.toDataURL("image/jpeg", 0.82);
        }
        if (compressed.length > MAX_COMPRESSED_CHARS) {
          reject(new Error("too_large_after_compress"));
          return;
        }
        resolve(compressed);
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

export function VisionBoardEditor() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const [board, setBoard] = useState<VisionBoard | null>(null);
  const [isResolvingBoard, setIsResolvingBoard] = useState(Boolean(id));
  const [boardName, setBoardName] = useState("");
  const [boardYear, setBoardYear] = useState(new Date().getFullYear().toString());
  const [themeId, setThemeId] = useState<VisionBoardThemeId>("aurora");
  const [showZones, setShowZones] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [activeAddTab, setActiveAddTab] = useState<AddTab>("image");
  const [isThemeDialogOpen, setIsThemeDialogOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isInitDialogOpen, setIsInitDialogOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedRatio, setSelectedRatio] = useState<ExportOptions["ratio"]>("wallpaper");
  const [searchQuery, setSearchQuery] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [iconName, setIconName] = useState<IconName>("Sparkles");
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedLifeArea, setSelectedLifeArea] = useState<string | null>(null);
  const [selectedImageFrame, setSelectedImageFrame] = useState<ImageFrameId>("shadow");
  const [selectedQuoteFont, setSelectedQuoteFont] = useState<QuoteFontId>("default");
  const [selectedIconSize, setSelectedIconSize] = useState<IconSizePreset>("M");
  const [selectedStickerId, setSelectedStickerId] = useState<VisionBoardStickerId>("flower-pink");
  const [selectedQuoteBg, setSelectedQuoteBg] = useState<QuoteBackgroundId>("none");
  const [isSearching, setIsSearching] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isVisionBoardLimitPaywallOpen, setIsVisionBoardLimitPaywallOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [showAdvancedImageOptions, setShowAdvancedImageOptions] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  );
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  const canvasExportRef = useRef<HTMLDivElement>(null);
  const boardNameInputRef = useRef<HTMLTextAreaElement>(null);
  const handledQueryActionRef = useRef(false);
  const blocker = useBlocker(hasUnsavedChanges);
  const editorUserData = useMemo(() => getUserData(), []);
  const editorGoals = editorUserData.goals;
  const currentPlanForPaywall = useMemo(
    () => getCurrentPlan(isVisionBoardLimitPaywallOpen ? getUserData() : editorUserData),
    [editorUserData, isVisionBoardLimitPaywallOpen],
  );

  const handleBeforeUnload = useCallback(
    (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    },
    [hasUnsavedChanges],
  );

  useBeforeUnload(handleBeforeUnload);

  useEffect(() => {
    if (!isAddingItem) {
      setSelectedGoalId(null);
      setSelectedLifeArea(null);
      setSelectedImageFrame("shadow");
      setSelectedQuoteFont("default");
      setSelectedIconSize("M");
      setShowAdvancedImageOptions(false);
    }
  }, [isAddingItem]);

  useEffect(() => {
    if (id) {
      const existingBoard = editorUserData.visionBoards.find((item) => item.id === id);
      if (existingBoard) {
        setBoard(existingBoard);
        setBoardName(existingBoard.name);
        setBoardYear(existingBoard.year);
        setThemeId(existingBoard.theme ?? "aurora");
        setIsResolvingBoard(false);
        return;
      }

      toast.info("Vision board này không còn tồn tại. Đang đưa bạn về thư viện.");
      navigate("/gallery", { replace: true });
      return;
    }

    setBoard({
      id: "temp",
      name: "",
      year: new Date().getFullYear().toString(),
      items: [],
      createdAt: new Date().toISOString(),
    });
    setThemeId("aurora");
    setIsResolvingBoard(false);
  }, [editorUserData, id, navigate]);

  // Honor ?mode=templates and ?export=1 entry intents from VisionBoardGallery
  useEffect(() => {
    if (isResolvingBoard || !board || handledQueryActionRef.current) return;
    if (searchParams.get("mode") === "templates") {
      handledQueryActionRef.current = true;
      setIsInitDialogOpen(true);
    } else if (searchParams.get("export") === "1" && board.items.length > 0) {
      handledQueryActionRef.current = true;
      setIsExportDialogOpen(true);
    }
  }, [board, isResolvingBoard, searchParams]);

  const missingAreas = useMemo(() => {
    const covered = new Set<string>();
    board?.items.forEach((item) => {
      if (item.lifeAreaId) covered.add(item.lifeAreaId);
    });
    return LIFE_AREAS.filter((area) => !covered.has(area.name));
  }, [board]);

  const goalsById = useMemo(
    () =>
      Object.fromEntries(
        editorGoals.map((goal) => [
          goal.id,
          {
            title: goal.title,
            category: goal.category,
            deadline: goal.deadline,
            progress: calculateGoalProgress(goal),
          },
        ]),
      ),
    [editorGoals],
  );

  const wizardGoals = useMemo(
    () =>
      editorGoals.map((goal) => ({
        id: goal.id,
        title: goal.title,
        category: goal.category,
      })),
    [editorGoals],
  );

  const availableGoalCards = useMemo(() => {
    if (!board) return editorGoals;
    const pinnedGoalIds = new Set(board.items.filter((item) => item.type === "goal_card").map((item) => item.content));
    return editorGoals.filter((goal) => !pinnedGoalIds.has(goal.id));
  }, [board, editorGoals]);

  const goalCardProgressById = useMemo(
    () => Object.fromEntries(editorGoals.map((goal) => [goal.id, calculateGoalProgress(goal)])),
    [editorGoals],
  );

  const openTool = (toolId: AddTab | "theme", preselectedArea?: string) => {
    if (toolId === "theme") {
      setIsThemeDialogOpen(true);
      return;
    }
    setActiveAddTab(toolId);
    if (preselectedArea) {
      setSelectedLifeArea(preselectedArea);
      setShowAdvancedImageOptions(true);
    }
    setIsAddingItem(true);
  };

  const handleSave = () => {
    if (!board) return;

    if (!boardName.trim()) {
      toast.error("Hãy đặt tên cho vision board trước khi lưu.", {
        description: "Tên bảng giúp bạn nhận ra bảng này trong thư viện.",
      });
      boardNameInputRef.current?.focus();
      boardNameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const beforeData = getUserData();
    if (!id && hasReachedLimit(beforeData, "maxVisionBoards")) {
      setIsVisionBoardLimitPaywallOpen(true);
      return;
    }

    let savedBoardId = id ?? "";
    const payload = {
      name: boardName.trim(),
      year: boardYear.trim(),
      items: board.items,
      theme: themeId,
      storyAnswers: board.storyAnswers,
    };

    if (id) {
      const updated = updateVisionBoard(id, payload);
      if (!updated) return;
      savedBoardId = id;
    } else {
      const newId = addVisionBoard(payload);
      if (!newId) return;
      savedBoardId = newId;
    }

    if (user) {
      const itemsPayload = board.items.map(({ type, content, x, y, width, height, lifeAreaId, style }) => ({
        type,
        content,
        x,
        y,
        width,
        height,
        lifeAreaId,
        style,
      }));

      const backendId = getBackendVisionBoardId(savedBoardId);
      if (backendId) {
        void backendUpdateVisionBoard(backendId, {
          name: boardName.trim(),
          year: boardYear.trim(),
          items: itemsPayload,
          theme: themeId,
        }).catch((err: unknown) => {
          console.warn("Backend vision board update failed silently.", err);
        });
      } else {
        void backendCreateVisionBoard({
          name: boardName.trim(),
          year: boardYear.trim(),
          items: itemsPayload,
          theme: themeId,
        })
          .then((created) => {
            saveVisionBoardLink(savedBoardId, created.id);
          })
          .catch((err: unknown) => {
            console.warn("Backend vision board creation failed silently.", err);
          });
      }
    }

    const afterData = getUserData();
    const unlockedAchievements = getUnlockedAchievements(beforeData.achievements, afterData.achievements);
    const achievementCopy = getAchievementCelebrationCopy(unlockedAchievements);

    celebrateSpotlight({ x: 0.84, y: 0.14 });
    if (achievementCopy) {
      window.setTimeout(() => {
        celebrateAchievementUnlock({ x: 0.5, y: 0.16 });
      }, 140);
    }

    toast.success(id ? "Bảng đã được cập nhật." : "Vision board đã vào thư viện.", {
      description: achievementCopy?.title
        ? `${achievementCopy.title}. ${achievementCopy.description}`
        : id
          ? "Phiên bản mới nhất của bảng này đã sẵn sàng để bạn xem lại."
          : "Vision board mới của bạn đã được lưu vào thư viện.",
    });

    setHasUnsavedChanges(false);
    navigate("/gallery", { state: { spotlightBoardId: savedBoardId } });
  };

  const handleAddImage = async () => {
    if (!searchQuery.trim() || !board) return;

    setIsSearching(true);
    const keyword = encodeURIComponent(searchQuery.trim());
    const url = `https://source.unsplash.com/480x360/?${keyword}`;

    const newItem = createImageItem(url, board.items, selectedLifeArea, selectedImageFrame);

    setBoard({ ...board, items: [...board.items, newItem] });
    setSearchQuery("");
    setIsSearching(false);
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleAddImageFromUrl = () => {
    if (!board) return;
    const trimmed = imageUrl.trim();
    if (!trimmed) return;

    if (!/^https?:\/\/.+\..+/i.test(trimmed)) {
      toast.error("URL không hợp lệ. Vui lòng nhập liên kết bắt đầu bằng https://");
      return;
    }

    const newItem = createImageItem(trimmed, board.items, selectedLifeArea, selectedImageFrame);

    setBoard({ ...board, items: [...board.items, newItem] });
    setImageUrl("");
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleAddCuratedImage = (url: string) => {
    if (!board) return;

    const newItem = createImageItem(url, board.items, selectedLifeArea, selectedImageFrame);

    setBoard({ ...board, items: [...board.items, newItem] });
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Tệp không hợp lệ. Vui lòng chọn tệp ảnh (JPG, PNG, WEBP...).");
      return;
    }

    if (file.size > MAX_SOURCE_BYTES) {
      toast.error("Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 5 MB.");
      return;
    }

    void compressImageFile(file)
      .then((dataUrl) => {
        setBoard((prev) => {
          if (!prev) return prev;
          const newItem = createImageItem(dataUrl, prev.items, selectedLifeArea, selectedImageFrame);
          return { ...prev, items: [...prev.items, newItem] };
        });
        setIsAddingItem(false);
        setHasUnsavedChanges(true);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        if (msg === "too_large_after_compress") {
          toast.error("Ảnh vẫn còn quá lớn sau khi nén. Vui lòng thử ảnh nhỏ hơn.");
        } else {
          toast.error("Không thể xử lý ảnh. Vui lòng thử lại với ảnh khác.");
        }
      });
  };

  const handleAddQuote = () => {
    if (!quoteText.trim() || !board) return;

    const newItem: VisionBoardItem = {
      id: `item_${Date.now()}`,
      type: "quote",
      content: quoteText.trim(),
      x: 12 + ((board.items.length * 5) % 50),
      y: 14 + ((board.items.length * 4) % 40),
      width: SIZE_PRESETS.L.width,
      height: 120,
      lifeAreaId: selectedLifeArea ?? undefined,
      style: { sizePreset: "L", quoteFont: selectedQuoteFont, quoteBackground: selectedQuoteBg },
    };

    setBoard({ ...board, items: [...board.items, newItem] });
    setQuoteText("");
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleAddGoalCard = () => {
    if (!board || !selectedGoalId) return;

    const goal = editorGoals.find((item) => item.id === selectedGoalId);
    if (!goal) {
      toast.error("Mục tiêu không còn tồn tại.");
      return;
    }

    const newItem: VisionBoardItem = {
      id: `item_${Date.now()}`,
      type: "goal_card",
      content: selectedGoalId,
      x: 10 + ((board.items.length * 6) % 48),
      y: 12 + ((board.items.length * 5) % 42),
      width: SIZE_PRESETS.M.width,
      height: 140,
      lifeAreaId: goal.category,
      style: { sizePreset: "M" },
    };

    setBoard({ ...board, items: [...board.items, newItem] });
    setSelectedGoalId(null);
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
    toast.success(`Đã ghim mục tiêu "${goal.title}" lên bảng.`);
  };

  const handleAddIcon = () => {
    if (!board) return;

    const iconWidth = SIZE_PRESETS[selectedIconSize].width;
    const newItem: VisionBoardItem = {
      id: `item_${Date.now()}`,
      type: "icon",
      content: iconName,
      x: 16 + ((board.items.length * 5) % 50),
      y: 16 + ((board.items.length * 4) % 42),
      width: iconWidth,
      height: iconWidth,
      style: { sizePreset: selectedIconSize },
    };

    setBoard({ ...board, items: [...board.items, newItem] });
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleAddSticker = () => {
    if (!board) return;

    const iconWidth = SIZE_PRESETS[selectedIconSize].width;
    const newItem: VisionBoardItem = {
      id: `item_${Date.now()}`,
      type: "sticker",
      content: selectedStickerId,
      x: 16 + ((board.items.length * 5) % 50),
      y: 16 + ((board.items.length * 4) % 42),
      width: iconWidth,
      height: iconWidth,
      style: { sizePreset: selectedIconSize },
    };

    setBoard({ ...board, items: [...board.items, newItem] });
    setIsAddingItem(false);
    setHasUnsavedChanges(true);
  };

  const handleWizardComplete = (seed: VisionBoardStorySeed) => {
    if (!board) return;

    setThemeId(seed.themeId);
    setBoard({
      ...board,
      items: [...board.items, ...seed.items],
      theme: seed.themeId,
      storyAnswers: seed.storyAnswers,
    });
    setHasUnsavedChanges(true);
    setIsWizardOpen(false);
    toast.success("Đã tạo bảng theo câu chuyện của bạn. Kéo thả để chỉnh nếu muốn.");
  };

  const handleSelectTemplate = (template: VisionBoardTemplate) => {
    if (!board) return;

    const ts = Date.now();
    const itemsWithIds = template.items.map((item, idx) => ({
      ...item,
      id: `tmpl_${template.id}_${ts}_${idx}`,
    })) as VisionBoardItem[];

    setBoard({
      ...board,
      name: template.name,
      items: itemsWithIds,
      theme: template.themeId,
    });
    setBoardName(template.name);
    setThemeId(template.themeId);
    setHasUnsavedChanges(true);
    setIsInitDialogOpen(false);
    toast.success(`Đã áp dụng mẫu "${template.name}". Bạn có thể tự do kéo thả và chỉnh sửa.`);
  };

  const handleExport = async () => {
    if (!canvasExportRef.current || !board) return;

    setIsExporting(true);
    try {
      setSelectedItemId(null);
      await new Promise((resolve) => window.setTimeout(resolve, 50));

      const dataUrl = await exportVisionBoardToPng(canvasExportRef.current, {
        ratio: selectedRatio,
        pixelRatio: 2,
      });
      const filename = `${boardName.trim() || board.name || "vision-board"}-${boardYear.trim() || board.year || "2026"}-${selectedRatio}.png`;
      downloadDataUrl(dataUrl, filename);
      toast.success("Đã tải bảng về máy. Đặt làm hình nền điện thoại nhé!");
      setIsExportDialogOpen(false);
    } catch (error) {
      console.error("Export failed", error);
      toast.error("Không thể xuất ảnh. Vui lòng thử lại hoặc thử trình duyệt khác.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleUpdateItemPosition = useCallback((itemId: string, x: number, y: number) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === itemId ? { ...item, x, y } : item)),
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  const handleUpdateItem = useCallback((itemId: string, updates: Partial<VisionBoardItem>) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === itemId ? { ...item, ...updates } : item)),
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  const handleDeleteItem = useCallback((itemId: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return { ...prev, items: prev.items.filter((item) => item.id !== itemId) };
    });
    setSelectedItemId((current) => (current === itemId ? null : current));
    setHasUnsavedChanges(true);
  }, []);

  if (isResolvingBoard || !board) return null;

  const selectedItem = selectedItemId ? board.items.find((item) => item.id === selectedItemId) : undefined;

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-20 pt-5 lg:px-12 lg:pb-14 lg:pt-7">
      <UpgradePaywallDialog
        open={isVisionBoardLimitPaywallOpen}
        onOpenChange={setIsVisionBoardLimitPaywallOpen}
        context="plan"
        currentPlan={currentPlanForPaywall}
        title="Bạn đã có 1 bảng tầm nhìn"
        description="Nâng cấp Plus để tạo thêm bảng tầm nhìn. Dữ liệu hiện có vẫn được giữ nguyên."
        source="paywall_dialog"
      />

      <AlertDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open && blocker.state === "blocked") {
            blocker.reset();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rời khỏi bảng khi chưa lưu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn đang có thay đổi chưa được lưu. Nếu rời trang bây giờ, các thay đổi trên bảng sẽ bị mất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                if (blocker.state === "blocked") blocker.reset();
              }}
            >
              Ở lại
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-app-status-error text-[var(--app-ink-on-accent)] hover:bg-app-status-error/90"
              onClick={() => {
                if (blocker.state === "blocked") blocker.proceed();
              }}
            >
              Rời khỏi trang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <VisionBoardStoryWizard
        open={isWizardOpen}
        onOpenChange={setIsWizardOpen}
        onComplete={handleWizardComplete}
        availableGoals={wizardGoals}
        year={boardYear}
      />

      <div aria-hidden={isWizardOpen} className={isWizardOpen ? "hidden" : "space-y-6"}>

        {/* Export Dialog */}
        <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tải hình nền về máy</DialogTitle>
              <DialogDescription>
                Chọn tỉ lệ phù hợp với mục đích sử dụng. Bảng sẽ được xuất thành ảnh PNG chất lượng cao.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              {EXPORT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setSelectedRatio(ratio)}
                  className={`w-full rounded-card border p-3 text-left transition ${
                    selectedRatio === ratio
                      ? "border-app-accent bg-app-accent-soft"
                      : "border-app-line bg-app-surface hover:border-app-accent/50"
                  }`}
                >
                  <p className="text-sm font-semibold text-app-ink">{getRatioLabel(ratio)}</p>
                  <p className="text-xs text-app-ink-soft">{getExportRatioDescription(ratio)}</p>
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsExportDialogOpen(false)} disabled={isExporting}>
                Hủy
              </Button>
              <Button onClick={handleExport} disabled={isExporting}>
                {isExporting ? "Đang xuất..." : "Tải về"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Background / Theme & Zones Dialog (Nền) */}
        <Dialog open={isThemeDialogOpen} onOpenChange={setIsThemeDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Nền bảng tầm nhìn</DialogTitle>
              <DialogDescription>
                Chọn màu nền, bật khung hướng dẫn theo mảng cuộc sống hoặc bắt đầu từ một mẫu có sẵn.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 py-2">
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-app-ink">Màu nền</p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {VISION_BOARD_THEMES.map((theme) => {
                    const isActive = themeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          setThemeId(theme.id);
                          setHasUnsavedChanges(true);
                        }}
                        className={cn(
                          "rounded-card border p-2.5 text-left transition-colors",
                          isActive
                            ? "border-app-accent bg-app-accent-soft"
                            : "border-app-line bg-app-surface hover:border-app-accent/50",
                        )}
                      >
                        <span
                          className="block h-10 w-full rounded-control border border-app-line/40"
                          style={{ background: theme.preview.gradient }}
                          aria-hidden="true"
                        />
                        <span className="mt-2 block text-xs font-semibold text-app-ink">{theme.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-card border border-app-line bg-app-bg-subtle px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-app-ink">Khung mảng cuộc sống</p>
                  <p className="text-xs text-app-ink-muted">Hiện lưới chia mảng trên bảng để dễ sắp xếp.</p>
                </div>
                <Button
                  type="button"
                  variant={showZones ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowZones((prev) => !prev)}
                >
                  {showZones ? "Đang hiện" : "Đang ẩn"}
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-line pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsThemeDialogOpen(false);
                    setIsInitDialogOpen(true);
                  }}
                >
                  Dùng mẫu có sẵn
                </Button>
                <Button type="button" onClick={() => setIsThemeDialogOpen(false)}>
                  Xong
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Init / Templates Dialog */}
        <Dialog open={isInitDialogOpen} onOpenChange={setIsInitDialogOpen}>
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl text-app-ink">Khởi tạo Vision board của bạn</DialogTitle>
              <DialogDescription className="text-app-ink-soft">
                Chọn một cách bắt đầu phù hợp để hình ảnh hóa mục tiêu của bạn.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-6 py-4 md:grid-cols-2">
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-app-ink">1. Dùng mẫu theo chủ đề</h3>
                <p className="text-xs text-app-ink-soft">
                  Nạp sẵn bố cục ảnh mẫu, câu nói truyền cảm hứng và biểu tượng phù hợp với chủ đề lựa chọn.
                </p>
                <div className="grid gap-2.5">
                  {VISION_BOARD_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tmpl)}
                      className="group w-full rounded-card border border-app-line bg-app-surface p-3 text-left transition hover:border-app-accent hover:bg-app-accent-soft"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-app-ink group-hover:text-app-accent">{tmpl.name}</span>
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-app-line"
                          style={{
                            background: VISION_BOARD_THEMES.find((t) => t.id === tmpl.themeId)?.preview.gradient,
                          }}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-app-ink-muted">{tmpl.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-app-ink">2. Chế độ Kể chuyện</h3>
                  <div className="flex flex-col gap-3 rounded-card border border-app-line bg-app-surface p-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-control bg-app-accent-soft text-app-accent">
                      <Wand2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-app-ink">Tự động dựng bảng</h4>
                      <p className="mt-1 text-xs leading-relaxed text-app-ink-muted">
                        Trả lời 4 câu hỏi nhanh về cảm xúc và mảng ưu tiên để hệ thống tự dựng bản nháp cho bạn.
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={() => {
                        setIsInitDialogOpen(false);
                        setTimeout(() => {
                          setIsWizardOpen(true);
                        }, 180);
                      }}
                      className="mt-1.5 w-full"
                    >
                      Bắt đầu Kể chuyện
                    </Button>
                  </div>
                </div>

                <div className="space-y-3 border-t border-app-line pt-4">
                  <h3 className="text-sm font-semibold text-app-ink">3. Bắt đầu từ trang trắng</h3>
                  <p className="text-xs text-app-ink-soft">
                    Nếu bạn đã có sẵn ý tưởng, hãy tự thêm ảnh và câu nói từ đầu.
                  </p>
                  <Button type="button" variant="outline" onClick={() => setIsInitDialogOpen(false)} className="w-full">
                    Tạo bảng trống
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Element Dialog */}
        <Dialog open={isAddingItem} onOpenChange={setIsAddingItem}>
          <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Thêm vào vision board</DialogTitle>
              <DialogDescription>
                Chọn loại phần tử phù hợp để làm bảng của bạn sống động và rõ ràng hơn.
              </DialogDescription>
            </DialogHeader>

            <Tabs value={activeAddTab} onValueChange={(value) => setActiveAddTab(value as AddTab)} className="mt-4">
              <TabsList className="mb-3 inline-flex flex-wrap rounded-full border border-app-line bg-app-bg p-1">
                <TabsTrigger value="image">
                  <Image className="h-4 w-4" />
                  Hình ảnh
                </TabsTrigger>
                <TabsTrigger value="quote">
                  <MessageSquareQuote className="h-4 w-4" />
                  Câu nói
                </TabsTrigger>
                <TabsTrigger value="goal_card">
                  <Target className="h-4 w-4" />
                  Mục tiêu
                </TabsTrigger>
                <TabsTrigger value="sticker">
                  <Sticker className="h-4 w-4" />
                  Sticker
                </TabsTrigger>
                <TabsTrigger value="icon">
                  <Sparkles className="h-4 w-4" />
                  Biểu tượng
                </TabsTrigger>
              </TabsList>

              <TabsContent value="image" className="stack-stack pt-4">
                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink-soft">
                    <Upload className="h-4 w-4" />
                    Tải ảnh từ thiết bị
                  </div>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button variant="outline" className="w-full" onClick={() => uploadInputRef.current?.click()}>
                    <Upload className="h-4 w-4" />
                    Chọn ảnh từ máy / điện thoại
                  </Button>
                  <p className="text-xs text-app-ink-muted">
                    Hỗ trợ JPG, PNG, WEBP, GIF — tối đa 5 MB (ảnh sẽ được nén tự động)
                  </p>
                </div>

                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink-soft">
                    <Link2 className="h-4 w-4" />
                    Dán URL hình ảnh
                  </div>
                  <Input
                    placeholder="https://example.com/my-image.jpg"
                    value={imageUrl}
                    onChange={(event) => setImageUrl(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && handleAddImageFromUrl()}
                  />
                  <Button className="w-full" onClick={handleAddImageFromUrl} disabled={!imageUrl.trim()}>
                    Thêm ảnh từ URL
                  </Button>
                </div>

                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink-soft">
                    <Image className="h-4 w-4" />
                    Chọn từ thư viện gợi ý
                  </div>
                  <div className="grid max-h-52 grid-cols-3 gap-2 overflow-y-auto rounded-card sm:grid-cols-4">
                    {CURATED_IMAGES.map((img) => (
                      <button
                        key={img.label}
                        type="button"
                        className="group relative overflow-hidden rounded-card border border-app-line transition-colors transition-shadow duration-150 hover:border-app-accent hover:shadow-app-sm"
                        onClick={() => handleAddCuratedImage(img.url)}
                      >
                        <ImageWithFallback
                          src={img.url}
                          alt={img.label}
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1.5 text-xs font-medium text-white">
                          {img.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                    <Globe className="h-4 w-4" />
                    Tìm theo cảm giác
                  </div>
                  <Input
                    placeholder="Tìm một cảm giác hình ảnh, ví dụ: văn phòng mơ ước, sống khỏe..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && handleAddImage()}
                  />
                  <div className="flex flex-wrap gap-2">
                    {IMAGE_SUGGESTIONS.map((item) => (
                      <Button key={item} variant="outline" size="sm" onClick={() => setSearchQuery(item)}>
                        {item}
                      </Button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedImageOptions(!showAdvancedImageOptions)}
                    className="mt-2 flex items-center gap-1 self-start text-xs font-semibold text-app-accent hover:underline"
                  >
                    {showAdvancedImageOptions
                      ? "Ẩn tùy chọn nâng cao"
                      : "Hiển thị tùy chọn nâng cao (Mảng cuộc sống, Khung ảnh)..."}
                  </button>

                  {showAdvancedImageOptions && (
                    <div className="mt-2 space-y-4 border-t border-app-line pt-4">
                      <div className="stack-tight">
                        <div className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                          <LayoutGrid className="h-4 w-4" />
                          Gắn ảnh vào mảng nào?{" "}
                          <span className="text-xs font-normal text-app-ink-soft">(tùy chọn)</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {LIFE_AREAS.map((area) => (
                            <button
                              key={area.name}
                              type="button"
                              onClick={() => setSelectedLifeArea((prev) => (prev === area.name ? null : area.name))}
                              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                selectedLifeArea === area.name
                                  ? "border-app-accent bg-app-accent-soft text-app-accent"
                                  : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/50"
                              }`}
                            >
                              {LIFE_AREA_LABELS[area.name]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="stack-tight">
                        <div className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                          <Palette className="h-4 w-4" />
                          Khung ảnh
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {IMAGE_FRAME_STYLES.map((frame) => (
                            <button
                              key={frame.id}
                              type="button"
                              onClick={() => setSelectedImageFrame(frame.id)}
                              className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                                selectedImageFrame === frame.id
                                  ? "border-app-accent bg-app-accent-soft text-app-accent"
                                  : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/50"
                              }`}
                            >
                              {frame.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    className="mt-4 w-full"
                    onClick={handleAddImage}
                    disabled={isSearching || !searchQuery.trim()}
                  >
                    {isSearching ? "Đang thêm hình..." : "Thêm hình theo cảm giác"}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="quote" className="stack-stack pt-4">
                <Textarea
                  rows={4}
                  placeholder="Viết một câu nhắc nhở bạn muốn nhìn thấy mỗi ngày..."
                  value={quoteText}
                  onChange={(event) => setQuoteText(event.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {QUOTE_SUGGESTIONS.map((item) => (
                    <Button key={item} variant="outline" size="sm" onClick={() => setQuoteText(item)}>
                      {item}
                    </Button>
                  ))}
                </div>
                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                    <Type className="h-4 w-4" />
                    Kiểu chữ
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {QUOTE_FONT_STYLES.map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => setSelectedQuoteFont(font.id)}
                        className={`rounded-card border p-3 text-left transition ${
                          selectedQuoteFont === font.id
                            ? "border-app-accent bg-app-accent-soft"
                            : "border-app-line bg-app-surface hover:border-app-accent/50"
                        }`}
                      >
                        <p
                          className={`text-base ${font.className}`}
                          style={font.fontFamily ? { fontFamily: font.fontFamily } : undefined}
                        >
                          Aa
                        </p>
                        <p className="mt-1 text-xs text-app-ink-soft">{font.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="stack-tight">
                  <div className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                    <Palette className="h-4 w-4" />
                    Nền câu nói
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUOTE_BACKGROUNDS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setSelectedQuoteBg(bg.id)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                          selectedQuoteBg === bg.id
                            ? "border-app-accent bg-app-accent-soft text-app-accent"
                            : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/50"
                        }`}
                      >
                        {bg.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Button className="w-full" onClick={handleAddQuote} disabled={!quoteText.trim()}>
                  Thêm câu nói vào bảng
                </Button>
              </TabsContent>

              <TabsContent value="sticker" className="stack-stack pt-4">
                <p className="text-sm text-app-ink-soft">Chọn sticker để trang trí bảng tầm nhìn.</p>
                <div className="grid max-h-56 grid-cols-5 gap-3 overflow-y-auto sm:grid-cols-5">
                  {STICKER_DEFS.map((sticker) => {
                    const isActive = selectedStickerId === sticker.id;
                    return (
                      <button
                        key={sticker.id}
                        type="button"
                        onClick={() => setSelectedStickerId(sticker.id)}
                        className={`flex flex-col items-center gap-1 rounded-card border p-3 transition-colors duration-150 ${
                          isActive
                            ? "border-app-accent bg-app-accent-soft text-app-accent shadow-app-sm"
                            : "border-app-line bg-app-surface hover:border-app-accent/50"
                        }`}
                      >
                        <StickerSVG id={sticker.id} className="h-10 w-10" />
                        <span className="mt-1 text-[10px] leading-tight text-app-ink-muted">{sticker.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="stack-tight">
                  <span className="text-sm font-semibold text-app-ink">Kích thước</span>
                  <div className="flex gap-2">
                    {(["S", "M", "L", "XL"] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedIconSize(size)}
                        className={`flex-1 rounded-md border px-3 py-2 text-sm ${
                          selectedIconSize === size
                            ? "border-app-accent bg-app-accent-soft text-app-accent"
                            : "border-app-line bg-app-surface text-app-ink-soft"
                        }`}
                      >
                        {SIZE_PRESETS[size].label}
                      </button>
                    ))}
                  </div>
                </div>
                <Button className="w-full" onClick={handleAddSticker}>
                  Thêm sticker vào bảng
                </Button>
              </TabsContent>

              <TabsContent value="goal_card" className="stack-stack pt-4">
                {editorGoals.length === 0 ? (
                  <div className="surface-empty rounded-card border border-dashed border-app-line bg-app-bg/50 p-6 text-center">
                    <Target className="mx-auto h-10 w-10 text-app-ink-muted" />
                    <p className="mt-3 text-base font-semibold text-app-ink">
                      Bạn chưa có mục tiêu nào để ghim lên bảng
                    </p>
                    <p className="mt-1 text-sm text-app-ink-soft">
                      Hãy tạo một mục tiêu SMART trước, rồi quay lại để ghim mục tiêu lên Vision board.
                    </p>
                    <Button
                      className="mt-4"
                      onClick={() => {
                        setIsAddingItem(false);
                        navigate("/goals");
                      }}
                    >
                      Đi tới Mục tiêu
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-app-ink-soft">
                      Chọn một mục tiêu để ghim lên bảng. Thẻ sẽ tự cập nhật khi tiến độ thay đổi.
                    </p>
                    <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {availableGoalCards.map((goal) => {
                        const area = LIFE_AREAS.find((item) => item.name === goal.category);
                        const areaLabel = LIFE_AREA_LABELS[goal.category] ?? goal.category;
                        const progress = goalCardProgressById[goal.id] ?? 0;
                        const isActive = selectedGoalId === goal.id;

                        return (
                          <button
                            key={goal.id}
                            type="button"
                            onClick={() => setSelectedGoalId(goal.id)}
                            className={`rounded-card border p-3 text-left transition ${
                              isActive
                                ? "border-app-accent bg-app-accent-soft ring-1 ring-app-accent/30"
                                : "border-app-line bg-app-surface hover:bg-app-bg"
                            }`}
                          >
                            {area && (
                              <span
                                className="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wider"
                                style={{ backgroundColor: `${area.color}22`, color: area.color }}
                              >
                                {areaLabel}
                              </span>
                            )}
                            <p className="mt-2 line-clamp-2 text-sm font-semibold text-app-ink">{goal.title}</p>
                            <div className="mt-2 flex items-center justify-between text-xs text-app-ink-soft">
                              <span>HSD: {formatShortDate(goal.deadline)}</span>
                              <span className="font-semibold">{progress}%</span>
                            </div>
                            <div className="mt-1 h-1 overflow-hidden rounded-full bg-app-bg">
                              <div className="h-full bg-app-accent" style={{ width: `${progress}%` }} />
                            </div>
                          </button>
                        );
                      })}
                      {availableGoalCards.length === 0 && (
                        <p className="col-span-full rounded-card border border-app-line bg-app-bg-subtle p-4 text-center text-sm text-app-ink-soft">
                          Tất cả mục tiêu đã được ghim trên bảng này.
                        </p>
                      )}
                    </div>
                    <Button className="w-full" onClick={handleAddGoalCard} disabled={!selectedGoalId}>
                      Ghim mục tiêu vào bảng
                    </Button>
                  </>
                )}
              </TabsContent>

              <TabsContent value="icon" className="stack-stack pt-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {ICON_OPTIONS.map((item) => {
                    const Icon = ICON_COMPONENTS[item];
                    const isActive = iconName === item;

                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setIconName(item)}
                        className={`rounded-card border p-4 transition-colors transition-shadow duration-150 ${
                          isActive
                            ? "border-app-accent bg-app-accent-soft text-app-accent shadow-app-sm"
                            : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/50 hover:text-app-accent"
                        }`}
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-card bg-app-accent-soft">
                          <Icon className="h-6 w-6" />
                        </div>
                        <div className="mt-[var(--space-inline)] text-sm font-semibold text-app-ink">{item}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="stack-tight">
                  <span className="text-sm font-semibold text-app-ink">Kích thước</span>
                  <div className="flex gap-2">
                    {(["S", "M", "L", "XL"] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedIconSize(size)}
                        className={`flex-1 rounded-md border px-3 py-2 text-sm ${
                          selectedIconSize === size
                            ? "border-app-accent bg-app-accent-soft text-app-accent"
                            : "border-app-line bg-app-surface text-app-ink-soft"
                        }`}
                      >
                        {SIZE_PRESETS[size].label}
                      </button>
                    ))}
                  </div>
                </div>
                <Button className="w-full" onClick={handleAddIcon}>
                  Thêm biểu tượng vào bảng
                </Button>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>

        {/* Page Header matching mockup 36 */}
        <header className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Thư viện
            </Link>
            <ScreenGuide {...SCREEN_GUIDES.visionBoardEditor} />
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2.5">
              <h1 className="sr-only">{boardName.trim() || "Bảng tầm nhìn mới"}</h1>
              <div className="grid w-full min-w-0 flex-1">
                <div
                  aria-hidden="true"
                  className={cn(
                    "invisible pointer-events-none col-start-1 row-start-1 min-h-[38px] whitespace-pre-wrap break-words border border-transparent py-1 font-serif text-[26px] font-extrabold leading-[1.18] tracking-tight sm:text-[32px]",
                    boardName.trim() ? "px-0" : "px-3",
                  )}
                >
                  {`${boardName || "Tên vision board của bạn"}\u200b`}
                </div>
                <textarea
                  ref={boardNameInputRef}
                  rows={1}
                  aria-label="Tên vision board"
                  placeholder="Tên vision board của bạn"
                  value={boardName}
                  onChange={(event) => {
                    setBoardName(event.target.value.replace(/\r?\n/g, " "));
                    setHasUnsavedChanges(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                  className={cn(
                    "col-start-1 row-start-1 min-h-[38px] w-full min-w-0 resize-none overflow-hidden rounded-control border py-1 font-serif text-[26px] font-extrabold leading-[1.18] tracking-tight text-app-ink shadow-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/35 sm:text-[32px]",
                    boardName.trim()
                      ? "border-transparent bg-transparent px-0 hover:border-app-line focus-visible:border-app-accent focus-visible:bg-app-surface focus-visible:px-3"
                      : "border-app-line bg-app-surface px-3",
                  )}
                />
              </div>
              <Input
                type="number"
                aria-label="Năm"
                placeholder="Năm"
                value={boardYear}
                onChange={(event) => {
                  setBoardYear(event.target.value);
                  setHasUnsavedChanges(true);
                }}
                className="h-9 w-[82px] shrink-0 rounded-full border-app-line bg-app-surface px-3 text-center font-mono text-[13px] font-semibold text-app-ink-soft shadow-none"
              />
            </div>

            {isDesktop ? (
              <div className="flex shrink-0 items-center gap-2.5">
                <Button type="button" variant="outline" onClick={() => setIsWizardOpen(true)}>
                  <Wand2 className="h-4 w-4" aria-hidden="true" />
                  Kể chuyện
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsExportDialogOpen(true)}
                  disabled={board.items.length === 0}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Tải hình nền
                </Button>
                <Button
                  type="button"
                  onClick={handleSave}
                  className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                >
                  Lưu bảng
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        {/* Main Workspace: Desktop 3-column (tool rail + canvas + life areas), Mobile stacked (canvas -> tools -> missing areas -> actions) */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          {/* Tool Rail (desktop vertical rail on left, mobile 3x2 grid below canvas) */}
          <nav
            aria-label="Công cụ thêm phần tử"
            className="order-3 grid grid-cols-3 gap-2 lg:order-1 lg:flex lg:w-[98px] lg:shrink-0 lg:flex-col lg:gap-1 lg:rounded-card lg:border lg:border-app-line lg:bg-app-surface lg:p-2"
          >
            {TOOL_ITEMS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => openTool(tool.id)}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-card border border-app-line bg-app-surface px-2 py-3 text-[13px] font-semibold text-app-ink transition-colors hover:border-app-accent/50 hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 lg:rounded-control lg:border-0 lg:bg-transparent lg:py-2.5 lg:font-medium"
                >
                  <Icon className="h-5 w-5 text-app-ink" aria-hidden="true" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Center Canvas Panel */}
          <div className="order-1 min-w-0 flex-1 space-y-2.5 lg:order-2">
            <div className="rounded-card border border-app-line bg-app-surface p-3 sm:p-4">
              <VisionBoardCanvas
                items={board.items}
                themeId={themeId}
                showZones={showZones}
                focusAreaIds={board.storyAnswers?.focusAreas}
                goalsById={goalsById}
                selectedItemId={selectedItemId}
                exportRef={canvasExportRef}
                onItemPositionChange={handleUpdateItemPosition}
                onItemDelete={handleDeleteItem}
                onItemSelect={setSelectedItemId}
                className="h-[460px] sm:h-[520px] lg:h-[580px]"
                emptyStateSlot={
                  board.items.length === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-8">
                      <div className="relative z-10 w-full max-w-[360px] rounded-card border border-app-line bg-app-surface px-6 py-7 text-center shadow-app-md">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-card bg-app-accent-soft text-app-accent">
                          <MapIcon className="h-7 w-7" strokeWidth={1.7} aria-hidden="true" />
                        </div>
                        <h2 className="font-serif text-lg font-bold leading-snug text-app-ink">
                          Bảng của bạn đang chờ câu chuyện đầu tiên
                        </h2>
                        <p className="mt-2 text-xs leading-relaxed text-app-ink-soft">
                          Bắt đầu bằng một hình ảnh đại diện, câu nói tạo động lực hoặc dùng chế độ Kể chuyện để dựng
                          nhanh bảng nháp.
                        </p>
                        <Button className="mt-5 w-full" onClick={() => setIsWizardOpen(true)}>
                          <Wand2 className="h-4 w-4" aria-hidden="true" />
                          Bắt đầu Kể chuyện
                        </Button>
                        <div className="mt-3 flex items-center justify-center gap-4">
                          <button
                            type="button"
                            className="text-xs font-semibold text-app-accent hover:underline"
                            onClick={() => openTool("image")}
                          >
                            Tự thêm phần tử
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-app-ink-soft hover:text-app-ink hover:underline"
                            onClick={() => setIsInitDialogOpen(true)}
                          >
                            Dùng mẫu có sẵn
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null
                }
              />
            </div>
            <p className="text-[13px] text-app-ink-muted lg:hidden">
              Chạm giữ để di chuyển, chạm vào phần tử để đổi cỡ.
            </p>
          </div>

          {/* Right Sidebar (desktop) & Selected Item Controls (all breakpoints) */}
          <aside className="order-2 shrink-0 space-y-4 lg:sticky lg:top-24 lg:order-3 lg:w-[240px]">
            {selectedItem && (
              <ItemControlsPopover
                item={selectedItem}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
                onClose={() => setSelectedItemId(null)}
              />
            )}
            <div className="hidden lg:block">
              <VisionBoardSidebar
                items={board.items}
                focusAreaIds={board.storyAnswers?.focusAreas}
                onSelectArea={(areaName) => openTool("image", areaName)}
              />
            </div>
          </aside>
        </div>

        {/* Mobile Missing Areas & Sticky Save Bar matching mobile/36-soan-vision-board.png */}
        {!isDesktop ? (
          <div className="space-y-6 pt-1">
            <section className="space-y-3">
              <h2 className="font-serif text-[18px] font-bold tracking-tight text-app-ink">Mảng chưa có hình</h2>
              {missingAreas.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {missingAreas.map((area) => (
                    <button
                      key={area.name}
                      type="button"
                      onClick={() => openTool("image", area.name)}
                      className="rounded-full border border-app-line bg-app-surface px-3.5 py-2 text-[13px] font-medium text-app-ink transition-colors hover:border-app-accent"
                    >
                      {LIFE_AREA_LABELS[area.name] ?? area.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-app-ink-muted">Cả 8 mảng cuộc sống đều đã có hình ảnh.</p>
              )}
            </section>

            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="outline" onClick={() => setIsWizardOpen(true)} className="w-full">
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                Kể chuyện
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsExportDialogOpen(true)}
                disabled={board.items.length === 0}
                className="w-full"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Tải hình nền
              </Button>
            </div>

            <div className="sticky bottom-[calc(71px+env(safe-area-inset-bottom))] z-20 -mx-5 border-t border-app-line bg-app-bg/95 px-5 py-3 backdrop-blur-sm">
              <Button
                type="button"
                size="lg"
                onClick={handleSave}
                className="w-full bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              >
                Lưu bảng
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
