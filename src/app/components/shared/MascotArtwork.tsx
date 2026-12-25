import { useId } from "react";

interface BrandLogoProps {
  compact?: boolean;
  label?: string;
  className?: string;
}

export function BrandLogo({ compact = false, label = "Dear Our Future", className = "" }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap ${className}`}>
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--app-band)] font-serif text-[18px] font-bold leading-none text-[var(--app-highlight)]"
      >
        D
      </span>
      <span
        className={`font-serif font-bold tracking-[-0.015em] text-app-ink ${
          compact ? "text-[17px]" : "text-[18px]"
        }`}
      >
        {label}
      </span>
    </span>
  );
}

interface MamArtworkProps {
  width?: number;
  className?: string;
  title?: string;
}

/**
 * Mầm SVG matching design-mockup/source/lib.js (derived from MamCompanion).
 */
export function MamArtwork({ width = 72, className = "", title }: MamArtworkProps) {
  const uid = useId().replace(/:/g, "");
  const height = Math.round((width * 104) / 76);

  return (
    <svg
      width={width}
      height={height}
      viewBox="10 0 76 104"
      className={`block shrink-0 ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`mam-b-${uid}`} x1="22" y1="20" x2="76" y2="102" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF7DA" />
          <stop offset="1" stopColor="#CFEFA8" />
        </linearGradient>
        <linearGradient id={`mam-l-${uid}`} x1="42" y1="5" x2="65" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D6F277" />
          <stop offset="1" stopColor="#3F9A5C" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round">
        <path d="M49 34 C48 23 47 17 44 10" stroke="#3F9A5C" strokeWidth="3.2" />
        <path d="M42 13 C29 8 22 14 21 25 C33 28 41 24 45 16 Z" fill={`url(#mam-l-${uid})`} />
        <path d="M47 10 C59 2 70 8 72 20 C59 25 50 21 46 14 Z" fill={`url(#mam-l-${uid})`} />
        <path
          d="M18 66 C10 67 9 76 17 79M78 66 C86 67 87 76 79 79M32 93 C31 99 37 101 41 96M58 96 C63 101 69 98 66 92"
          stroke="#6FA77F"
          strokeWidth="4"
        />
        <rect
          x="18"
          y="35"
          width="60"
          height="58"
          rx="22"
          fill={`url(#mam-b-${uid})`}
          stroke="#244432"
          strokeWidth="3.2"
        />
        <path d="M30 45 C38 39 59 39 67 47" stroke="#FFFBEA" strokeWidth="4" opacity="0.75" />
        <circle cx="39" cy="64" r="3.6" fill="#233629" />
        <circle cx="58" cy="64" r="3.6" fill="#233629" />
        <path d="M43 74 C47 77 52 77 56 74" stroke="#43654A" strokeWidth="2.4" />
        <circle cx="31" cy="70" r="4.2" fill="#F3B7A5" opacity="0.55" />
        <circle cx="66" cy="70" r="4.2" fill="#F3B7A5" opacity="0.55" />
      </g>
    </svg>
  );
}

interface OwlBadgeProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Cú SVG inside dark-green circular badge, matching design-mockup/source/lib.js.
 */
export function OwlBadge({ size = 32, className = "", title }: OwlBadgeProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={`block shrink-0 ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <circle cx="16" cy="16" r="16" fill="#0B5D3B" />
      <path d="M9.5 9 C 9 6, 10.5 4.5, 12.5 6.5 L 11.5 9.5 Z" fill="#FFF7DA" />
      <path d="M22.5 9 C 23 6, 21.5 4.5, 19.5 6.5 L 20.5 9.5 Z" fill="#FFF7DA" />
      <path d="M16 8C21.5 8 25 11.5 25 17C25 22.5 21 26 16 26C11 26 7 22.5 7 17C7 11.5 10.5 8 16 8Z" fill="#FFF7DA" />
      <ellipse cx="16" cy="21" rx="5.5" ry="4.4" fill="#CFEFA8" />
      <circle cx="12" cy="15" r="3.2" fill="#fff" stroke="#6FA77F" strokeWidth="0.8" />
      <circle cx="20" cy="15" r="3.2" fill="#fff" stroke="#6FA77F" strokeWidth="0.8" />
      <circle cx="12" cy="15" r="1.7" fill="#10261B" />
      <circle cx="20" cy="15" r="1.7" fill="#10261B" />
      <circle cx="11.3" cy="14.3" r="0.6" fill="#fff" />
      <circle cx="19.3" cy="14.3" r="0.6" fill="#fff" />
      <path d="M16 17.8L14.4 20.4L17.6 20.4Z" fill="#E8912D" />
    </svg>
  );
}

interface MamSpeechBubbleProps {
  message: string;
  tone?: "light" | "tinted";
  className?: string;
}

export function MamSpeechBubble({ message, tone = "light", className = "" }: MamSpeechBubbleProps) {
  return (
    <div
      className={`rounded-[11px] px-2.5 py-2 text-[13px] font-medium leading-snug sm:rounded-[14px] sm:px-3.5 sm:py-2.5 sm:text-[15px] ${
        tone === "tinted"
          ? "bg-app-accent-soft text-app-ink"
          : "bg-white text-app-ink dark:text-[var(--app-ink-on-accent)]"
      } ${className}`}
    >
      <span>{message}</span>
    </div>
  );
}
