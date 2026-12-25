import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AIAssistant, dispatchOpenAssistant } from "../AIAssistant";
import { publishAssistantNudge, resetAssistantNudgeStore } from "../assistantNudgeStore";
import { HeaderAssistantButton } from "../HeaderAssistantButton";
import type { NudgeState } from "../useProactiveNudge";

const proactiveNudgeMock = vi.hoisted(() => ({
  nudge: {
    active: false,
    id: "",
    type: null,
    reason: null,
    priority: "low",
    title: "",
    message: "",
    actionLabel: "",
    createdAt: "",
    expiresAt: "",
    cooldownKey: "",
  } as NudgeState,
  dismissNudge: vi.fn(),
  actOnNudge: vi.fn(),
}));

vi.mock("../useProactiveNudge", () => ({
  useProactiveNudge: () => ({
    nudge: proactiveNudgeMock.nudge,
    dismissNudge: proactiveNudgeMock.dismissNudge,
    actOnNudge: proactiveNudgeMock.actOnNudge,
  }),
}));

vi.mock("../AssistantPanel", () => ({
  AssistantPanel: ({ open }: { open: boolean }) => (open ? <div data-testid="mock-assistant-panel">Panel</div> : null),
}));

const sampleNudge: NudgeState = {
  active: true,
  id: "nudge-1",
  type: "today_task_pending",
  reason: "today_task_pending",
  priority: "medium",
  title: "Nhắc việc hôm nay",
  message: "Bạn còn 1 việc cốt lõi cần chốt hôm nay.",
  actionLabel: "Mở Hôm nay",
  route: "/12-week-system?tab=today",
  createdAt: "2026-05-19T08:00:00.000Z",
  expiresAt: "2026-05-20T08:00:00.000Z",
  cooldownKey: "assistant.nudgeCooldown:u1.today_task_pending",
};

describe("HeaderAssistantButton & proactive nudge bridge", () => {
  beforeEach(() => {
    resetAssistantNudgeStore();
    proactiveNudgeMock.dismissNudge.mockReset();
    proactiveNudgeMock.actOnNudge.mockReset();
    proactiveNudgeMock.nudge = sampleNudge;
  });

  afterEach(() => {
    act(() => {
      resetAssistantNudgeStore();
    });
  });

  it.each(["desktop", "mobile"] as const)(
    "renders dot and anchored nudge bubble on %s header button and wires action/dismiss",
    (variant) => {
      const dismissNudge = vi.fn();
      const actOnNudge = vi.fn();
      const onOpenAssistant = vi.fn();

      publishAssistantNudge({
        nudge: sampleNudge,
        isOpen: false,
        dismissNudge,
        actOnNudge,
      });

      render(<HeaderAssistantButton variant={variant} onOpenAssistant={onOpenAssistant} />);

      expect(screen.getByTestId("assistant-header-nudge-dot")).toBeInTheDocument();
      const bubble = screen.getByTestId("assistant-header-nudge");
      expect(bubble).toHaveTextContent("Bạn còn 1 việc cốt lõi cần chốt hôm nay.");

      fireEvent.click(screen.getByRole("button", { name: "Mở Hôm nay" }));
      expect(actOnNudge).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole("button", { name: "Ẩn gợi ý" }));
      expect(dismissNudge).toHaveBeenCalledTimes(1);
    },
  );

  it("bridges live useProactiveNudge from AIAssistant without floating trigger and hides on panel open", async () => {
    render(
      <MemoryRouter>
        <HeaderAssistantButton variant="desktop" onOpenAssistant={dispatchOpenAssistant} />
        <AIAssistant />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("assistant-header-nudge-dot")).toBeInTheDocument();
    expect(screen.getByTestId("assistant-header-nudge")).toHaveTextContent(sampleNudge.message);

    fireEvent.click(screen.getByRole("button", { name: "Hỏi Cú — Mở trợ lý AI" }));

    expect(await screen.findByTestId("mock-assistant-panel")).toBeInTheDocument();
    expect(proactiveNudgeMock.dismissNudge).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("assistant-header-nudge")).not.toBeInTheDocument();
    expect(screen.queryByTestId("assistant-header-nudge-dot")).not.toBeInTheDocument();
  });
});
