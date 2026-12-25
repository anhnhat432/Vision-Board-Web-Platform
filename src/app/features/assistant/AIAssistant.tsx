import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { loadWithChunkReload } from "@/app/utils/chunkLoad";
import { AssistantMascot } from "./AssistantMascot";
import { publishAssistantNudge, resetAssistantNudgeStore } from "./assistantNudgeStore";
import { MascotBubble } from "./MascotBubble";
import { useBubblePeek } from "./useBubblePeek";
import { useDraggableMascot } from "./useDraggableMascot";
import { useProactiveNudge } from "./useProactiveNudge";

export const OPEN_ASSISTANT_EVENT = "dof:open-assistant";

export function dispatchOpenAssistant() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT_EVENT));
  }
}

const AssistantPanel = lazy(() =>
  loadWithChunkReload(async () => ({
    default: (await import("./AssistantPanel")).AssistantPanel,
  })),
);

interface AIAssistantProps {
  /** When false (default), Cú is triggered from the topbar button instead of floating over content. */
  showFloatingTrigger?: boolean;
}

export function AIAssistant({ showFloatingTrigger = false }: AIAssistantProps) {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpenedPanel, setHasOpenedPanel] = useState(false);
  const { position, isDragging, handlePointerDown, wasDragged } = useDraggableMascot();
  const { nudge, dismissNudge, actOnNudge } = useProactiveNudge(isOpen);
  const { peek, resetPeekCount, dismissPeek, pauseAutoHide, resumeAutoHide } = useBubblePeek({
    pause: !showFloatingTrigger || isOpen || isDragging || nudge.active,
  });
  const previousOpenRef = useRef(false);

  useEffect(() => {
    publishAssistantNudge({
      nudge,
      isOpen,
      dismissNudge,
      actOnNudge,
    });
  }, [actOnNudge, dismissNudge, isOpen, nudge]);

  useEffect(() => {
    return () => {
      resetAssistantNudgeStore();
    };
  }, []);

  useEffect(() => {
    const handleOpen = () => {
      setIsOpen(true);
    };
    window.addEventListener(OPEN_ASSISTANT_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    if (!previousOpenRef.current && isOpen) {
      setHasOpenedPanel(true);
      dismissNudge();
      resetPeekCount();
    }

    previousOpenRef.current = isOpen;
  }, [dismissNudge, isOpen, resetPeekCount]);

  return (
    <div data-testid="ai-assistant">
      {showFloatingTrigger ? (
        <>
          <AssistantMascot
            onClick={() => setIsOpen(true)}
            isOpen={isOpen}
            nudge={nudge}
            dismissNudge={dismissNudge}
            onNudgeAction={actOnNudge}
            position={position}
            isDragging={isDragging}
            handlePointerDown={handlePointerDown}
            wasDragged={wasDragged}
          />
          <MascotBubble
            text={peek.text}
            active={peek.active}
            mascotPosition={position}
            onDismiss={dismissPeek}
            onHoverStart={pauseAutoHide}
            onHoverEnd={resumeAutoHide}
          />
        </>
      ) : null}
      {hasOpenedPanel ? (
        <Suspense fallback={null}>
          <AssistantPanel open={isOpen} onClose={() => setIsOpen(false)} route={location.pathname} />
        </Suspense>
      ) : null}
    </div>
  );
}
