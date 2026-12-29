import {
  Heart,
  Image as ImageIcon,
  MessageSquareQuote,
  Moon,
  Sparkles,
  Star,
  Sun,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import type { CSSProperties, JSX } from "react";

import { ImageWithFallback } from "@/app/components/figma/ImageWithFallback";
import { AspectRatio } from "@/app/components/ui/aspect-ratio";
import { LIFE_AREA_LABELS, LIFE_AREAS } from "@/app/utils/storage-constants";
import type { VisionBoardItem, VisionBoardStickerId } from "@/app/utils/storage-types";
import { IMAGE_FRAME_STYLES, QUOTE_FONT_STYLES, SIZE_PRESETS } from "@/app/utils/vision-board-config";
import { GoalCardChip } from "./GoalCardChip";
import { StickerSVG } from "./StickerSVGs";

const ICON_COMPONENTS = { Star, Heart, Target, Trophy, Zap, Sun, Moon, Sparkles };
type IconName = keyof typeof ICON_COMPONENTS;

export interface VisionBoardItemRendererProps {
  item: VisionBoardItem;
  goalsById: Record<string, { title: string; category: string; deadline: string; progress: number }>;
}

export function VisionBoardItemRenderer({ item, goalsById }: VisionBoardItemRendererProps): JSX.Element {
  const width = item.style?.sizePreset ? SIZE_PRESETS[item.style.sizePreset].width : item.width;

  if (item.type === "image") {
    const frameId = item.style?.imageFrame ?? "shadow";
    const frame = IMAGE_FRAME_STYLES.find((itemFrame) => itemFrame.id === frameId) ?? IMAGE_FRAME_STYLES[0];
    const areaLabel = item.lifeAreaId ? (LIFE_AREA_LABELS[item.lifeAreaId] ?? item.lifeAreaId) : null;
    const areaColor = item.lifeAreaId
      ? (LIFE_AREAS.find((a) => a.name === item.lifeAreaId)?.color ?? undefined)
      : undefined;

    return (
      <div
        className={`${frame.wrapperClassName} vision-frame-${frame.id} shadow-app-lg rounded-[var(--radius-card)] overflow-hidden`}
        data-frame-id={frame.id}
        style={{ width: "100%", maxWidth: `${width}px`, position: "relative" }}
      >
        {frame.decorationsLayout === "washi" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 left-4 h-5 w-16 -rotate-6 rounded-sm bg-app-warm opacity-80"
          />
        )}
        {frame.decorationsLayout === "scalloped" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 right-4 h-4 w-14 -rotate-2 rounded-full border border-dashed border-rose-300/50 bg-rose-50/40"
          />
        )}
        {frame.decorationsLayout === "filmstrip" && (
          <div className="pointer-events-none absolute inset-x-0 -top-1 flex justify-between px-1" aria-hidden="true">
            {["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((slot) => (
              <span key={`fs-top-${slot}`} className="inline-block h-1 w-1.5 rounded-[1px] bg-neutral-600" />
            ))}
          </div>
        )}
        {frame.decorationsLayout === "watercolor" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -left-2 h-8 w-8 rounded-full bg-app-highlight/30 blur-md"
          />
        )}
        {!item.content ? (
          <ImageIcon className="mx-auto h-10 w-10 text-app-ink-muted" aria-hidden="true" />
        ) : (
          <AspectRatio ratio={1}>
            <ImageWithFallback
              src={item.content}
              alt="Phần tử vision board"
              className={frame.imageClassName}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </AspectRatio>
        )}
        {frame.decorationsLayout === "polaroid" && (
          <div className="mt-2 px-1 pb-1 text-center text-xs uppercase tracking-widest text-app-ink-soft">
            {areaLabel ?? "Tầm nhìn"}
          </div>
        )}
        {areaLabel && frame.decorationsLayout !== "polaroid" && (
          <span
            className="absolute bottom-2 left-2 z-10 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-app-sm"
            style={{ backgroundColor: areaColor }}
          >
            {areaLabel}
          </span>
        )}
        {frame.decorationsLayout === "filmstrip" && (
          <div
            className="pointer-events-none absolute inset-x-0 -bottom-1 flex justify-between px-1"
            aria-hidden="true"
          >
            {["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((slot) => (
              <span key={`fs-bot-${slot}`} className="inline-block h-1 w-1.5 rounded-[1px] bg-neutral-600" />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (item.type === "quote") {
    const fontId = item.style?.quoteFont ?? "default";
    const font = QUOTE_FONT_STYLES.find((itemFont) => itemFont.id === fontId) ?? QUOTE_FONT_STYLES[0];
    const quoteBg = item.style?.quoteBackground ?? "none";
    const areaLabel = item.lifeAreaId ? (LIFE_AREA_LABELS[item.lifeAreaId] ?? item.lifeAreaId) : null;
    const areaColor = item.lifeAreaId
      ? (LIFE_AREAS.find((a) => a.name === item.lifeAreaId)?.color ?? undefined)
      : undefined;

    const quoteBackgroundStyle: CSSProperties = {};
    let quoteBackgroundOverlay: JSX.Element | null = null;

    if (quoteBg === "dots") {
      quoteBackgroundOverlay = (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-card-lg"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(236,72,153,0.12) 1px, transparent 1px)",
            backgroundSize: "12px 12px",
          }}
        />
      );
    } else if (quoteBg === "highlight") {
      quoteBackgroundStyle.backgroundImage =
        "linear-gradient(to top, rgba(251,191,36,0.2) 0%, rgba(251,191,36,0.2) 40%, transparent 40%)";
    }

    return (
      <div
        className="relative overflow-hidden rounded-card-lg border border-app-line bg-app-surface p-3 shadow-app-lg sm:p-5"
        style={{ width: "100%", maxWidth: `${width}px`, ...quoteBackgroundStyle }}
      >
        {quoteBackgroundOverlay}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-app-accent">
            <MessageSquareQuote className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] sm:text-xs sm:tracking-[0.18em]">
              Câu nói
            </span>
          </div>
          {areaLabel && (
            <span
              className="max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-app-sm"
              style={{ backgroundColor: areaColor }}
            >
              {areaLabel}
            </span>
          )}
        </div>
        <p
          className={`relative z-10 mt-2 break-words text-[13px] leading-snug sm:mt-3 sm:text-[15px] sm:leading-relaxed ${font.className}`}
          style={font.fontFamily ? { fontFamily: font.fontFamily } : undefined}
        >
          {item.content}
        </p>
      </div>
    );
  }

  if (item.type === "sticker") {
    const stickerId = item.content as VisionBoardStickerId;
    const size = item.style?.sizePreset ? { S: 64, M: 80, L: 100, XL: 120 }[item.style.sizePreset] : 80;

    return <StickerSVG id={stickerId} className="select-none" style={{ width: size, height: size }} />;
  }

  if (item.type === "icon") {
    const Icon = ICON_COMPONENTS[item.content as IconName] ?? Sparkles;
    const size = item.style?.sizePreset ? { S: 80, M: 96, L: 128, XL: 160 }[item.style.sizePreset] : 96;

    return (
      <div
        className="flex items-center justify-center rounded-card-lg bg-app-accent text-[var(--app-ink-on-accent)] shadow-app-lg"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        <Icon className="h-10 w-10" style={{ width: size * 0.4, height: size * 0.4 }} />
      </div>
    );
  }

  if (item.type === "goal_card") {
    const goal = goalsById[item.content];
    return <GoalCardChip goal={goal} lifeAreaId={item.lifeAreaId} width={width} />;
  }

  return <span aria-hidden="true" />;
}
