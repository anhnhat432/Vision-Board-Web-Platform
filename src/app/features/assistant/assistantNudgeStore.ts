import type { NudgeState } from "./useProactiveNudge";

export interface AssistantNudgeSnapshot {
  nudge: NudgeState | null;
  isOpen: boolean;
  dismissNudge: () => void;
  actOnNudge: () => void;
}

const noop = () => {};

const EMPTY_SNAPSHOT: AssistantNudgeSnapshot = {
  nudge: null,
  isOpen: false,
  dismissNudge: noop,
  actOnNudge: noop,
};

let currentSnapshot: AssistantNudgeSnapshot = EMPTY_SNAPSHOT;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeAssistantNudge(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAssistantNudgeSnapshot(): AssistantNudgeSnapshot {
  return currentSnapshot;
}

export function publishAssistantNudge(snapshot: AssistantNudgeSnapshot): void {
  currentSnapshot = snapshot;
  emitChange();
}

export function resetAssistantNudgeStore(): void {
  currentSnapshot = EMPTY_SNAPSHOT;
  emitChange();
}
