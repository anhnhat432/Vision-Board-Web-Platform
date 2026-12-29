import { Volume2 } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";

const MindfulPlayer = lazy(() =>
  import("./mindful-player").then((module) => ({
    default: module.MindfulPlayer,
  })),
);

const DEFAULT_DEFER_LOAD_MS = 5200;

interface LazyMindfulPlayerProps {
  deferMs?: number;
}

function MindfulPlayerFallback({ onWarmLoad }: { onWarmLoad?: () => void }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-surface hover:text-app-ink"
      onFocus={onWarmLoad}
      onPointerDown={onWarmLoad}
      onPointerEnter={onWarmLoad}
      onTouchStart={onWarmLoad}
    >
      <Volume2 className="size-5" strokeWidth={1.8} />
    </span>
  );
}

export function LazyMindfulPlayer({ deferMs = DEFAULT_DEFER_LOAD_MS }: LazyMindfulPlayerProps = {}) {
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (shouldLoad) return;

    let idleHandle: number | null = null;
    const load = () => setShouldLoad(true);
    const timeoutHandle = window.setTimeout(() => {
      if ("requestIdleCallback" in window) {
        idleHandle = window.requestIdleCallback(load, { timeout: 1200 });
        return;
      }

      load();
    }, deferMs);

    return () => {
      window.clearTimeout(timeoutHandle);
      if (idleHandle !== null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
    };
  }, [deferMs, shouldLoad]);

  const warmLoad = () => setShouldLoad(true);

  if (!shouldLoad) {
    return <MindfulPlayerFallback onWarmLoad={warmLoad} />;
  }

  return (
    <Suspense fallback={<MindfulPlayerFallback />}>
      <MindfulPlayer />
    </Suspense>
  );
}
