/**
 * Shared editorial tokens for the admin redesign.
 *
 * Use these instead of hard-coding colours across pages so the
 * admin surfaces stay visually aligned. Tailwind reads strings literally so the
 * full class string must appear here for the JIT to keep them in the bundle.
 */

export const adminSurface = {
  card: "rounded-2xl border border-app-line bg-app-surface",
  cardHover:
    "transition-colors duration-150 motion-reduce:transition-none hover:bg-app-bg-subtle/40",
  cardAccent:
    "relative overflow-hidden rounded-2xl border border-app-line bg-app-surface",
  muted: "rounded-xl border border-app-line bg-app-bg-subtle",
  divider: "border-app-line",
  glass: "rounded-2xl border border-app-line bg-app-surface",
} as const;

export const adminText = {
  hi: "text-app-ink",
  body: "text-app-ink-soft",
  muted: "text-app-ink-muted",
  dim: "text-app-ink-muted",
} as const;

export const adminInput =
  "h-11 rounded-xl bg-app-surface border-app-line text-app-ink placeholder:text-app-ink-muted focus-visible:ring-app-accent/30 transition-colors duration-150 motion-reduce:transition-none";

export const adminFocusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 focus-visible:ring-offset-0";

export const statAccentBars = {
  users: "bg-app-accent",
  plus: "bg-app-accent",
  revenue: "bg-app-accent",
  orders: "bg-app-accent",
} as const;

export const statIconBg = {
  users: "bg-app-accent-soft text-app-accent",
  plus: "bg-app-accent-soft text-app-accent",
  revenue: "bg-app-accent-soft text-app-accent",
  orders: "bg-app-accent-soft text-app-accent",
} as const;
