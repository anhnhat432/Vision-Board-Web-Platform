import { useEffect, useState } from "react";

const ADMIN_COMPACT_QUERY = "(max-width: 1023px)";

/**
 * Returns true on mobile and narrow tablet viewports (< 1024px) so Admin tables
 * render as mockup cards without duplicating interactive DOM nodes in desktop
 * or test environments.
 */
export function useIsAdminCompact(): boolean {
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia(ADMIN_COMPACT_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(ADMIN_COMPACT_QUERY);
    const update = () => setIsCompact(mediaQuery.matches);
    update();
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", update);
      return () => mediaQuery.removeEventListener("change", update);
    }
    mediaQuery.addListener(update);
    return () => mediaQuery.removeListener(update);
  }, []);

  return isCompact;
}
