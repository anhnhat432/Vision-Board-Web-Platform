export interface LifeWheelRadarPoint {
  key: string;
  label: string;
  score: number;
}

interface LifeWheelRadarProps {
  items: LifeWheelRadarPoint[];
  /** Desktop SVG width in px (default 430). Mobile automatically renders a 316px SVG with >=12px labels. */
  desktopSize?: number;
  /** Optional mobile SVG width in px (default 316). */
  mobileSize?: number;
  /** Optional highlighted area key (e.g. selected focus area). */
  highlightedKey?: string | null;
  className?: string;
}

const SHORT_LABELS: Record<string, string> = {
  "Phát triển bản thân": "Phát triển",
  "Phát triển cá nhân": "Phát triển",
  "Giải trí & Tận hưởng": "Giải trí",
  "Đóng góp & Cộng đồng": "Cộng đồng",
};

function getCompactRadarLabel(label: string): string {
  return SHORT_LABELS[label] ?? label;
}

function RadarSvg({
  items,
  size,
  highlightedKey,
  className,
}: {
  items: LifeWheelRadarPoint[];
  size: number;
  highlightedKey?: string | null;
  className?: string;
}) {
  const count = Math.max(items.length, 3);
  const isCompact = size < 380;
  const center = size / 2;
  const sideMargin = isCompact ? 78 : 98;
  const radius = Math.max(54, Math.min(size * 0.31, center - sideMargin));
  const labelGap = isCompact ? 13 : 20;
  const fontSize = isCompact ? 12 : 14;
  const halfHeight = radius + labelGap + fontSize + 6;
  const viewHeight = Math.round(halfHeight * 2);

  const pointAt = (index: number, r: number): [number, number] => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    return [center + Math.cos(angle) * r, center + Math.sin(angle) * r];
  };

  const toPolygon = (radiusOf: (index: number) => number) =>
    items
      .map((_, index) => {
        const [x, y] = pointAt(index, radiusOf(index));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const rings = [0.25, 0.5, 0.75, 1];

  return (
    <svg
      width={size}
      height={viewHeight}
      viewBox={`0 ${center - viewHeight / 2} ${size} ${viewHeight}`}
      role="img"
      aria-label="Biểu đồ cân bằng 8 mảng cuộc sống"
      className={`block max-w-full h-auto ${className ?? ""}`}
    >
      {/* Concentric octagon rings */}
      {rings.map((ratio) => (
        <polygon
          key={`ring-${ratio}`}
          points={toPolygon(() => radius * ratio)}
          fill="none"
          stroke="var(--app-line)"
          strokeWidth={1}
        />
      ))}

      {/* Subtle spoke lines */}
      {items.map((item, index) => {
        const [x, y] = pointAt(index, radius);
        return (
          <line
            key={`spoke-${item.key}`}
            x1={center.toFixed(1)}
            y1={center.toFixed(1)}
            x2={x.toFixed(1)}
            y2={y.toFixed(1)}
            stroke="var(--app-line)"
            strokeOpacity={0.55}
            strokeWidth={1}
          />
        );
      })}

      {/* Score area */}
      <polygon
        points={toPolygon((index) => radius * (Math.min(10, Math.max(0, items[index].score)) / 10))}
        fill="var(--app-accent)"
        fillOpacity={0.16}
        stroke="var(--app-accent)"
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Vertex dots + >=12px readable labels */}
      {items.map((item, index) => {
        const clampedScore = Math.min(10, Math.max(0, item.score));
        const [dx, dy] = pointAt(index, radius * (clampedScore / 10));
        const [lx, ly] = pointAt(index, radius + labelGap);
        const anchor = Math.abs(lx - center) < 8 ? "middle" : lx > center ? "start" : "end";
        const isHighlighted = highlightedKey && item.key === highlightedKey;

        return (
          <g key={item.key}>
            <circle
              cx={dx.toFixed(1)}
              cy={dy.toFixed(1)}
              r={isHighlighted ? 5.5 : 4}
              fill={isHighlighted ? "var(--app-highlight)" : "var(--app-accent)"}
              stroke="var(--app-accent)"
              strokeWidth={isHighlighted ? 2 : 0}
            />
            <text
              x={lx.toFixed(1)}
              y={(ly + 4).toFixed(1)}
              textAnchor={anchor}
              fontSize={fontSize}
              fontWeight={isHighlighted ? 700 : 500}
              fontFamily="Be Vietnam Pro, system-ui, sans-serif"
              fill={isHighlighted ? "var(--app-accent)" : "var(--app-ink)"}
            >
              {getCompactRadarLabel(item.label)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Clean 8-area radar chart matching design-mockup/source/lib.js.
 * Renders dedicated desktop & mobile SVGs so mobile text stays >= 12px and never clips at 390px.
 */
export function LifeWheelRadar({
  items,
  desktopSize = 430,
  mobileSize = 316,
  highlightedKey,
  className = "",
}: LifeWheelRadarProps) {
  if (items.length === 0) return null;

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <RadarSvg items={items} size={mobileSize} highlightedKey={highlightedKey} className="sm:hidden" />
      <RadarSvg items={items} size={desktopSize} highlightedKey={highlightedKey} className="hidden sm:block" />
    </div>
  );
}
