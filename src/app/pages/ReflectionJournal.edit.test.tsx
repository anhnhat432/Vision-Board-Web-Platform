import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getUserData, resetUserDataCache, saveUserData } from "../utils/storage";
import {
  CURRENT_STORAGE_VERSION,
  DEFAULT_APP_PREFERENCES,
  MOTIVATIONAL_QUOTES,
} from "../utils/storage-constants";
import { createEmptyUserData } from "../utils/storage-demo-data";
import { ReflectionJournal } from "./ReflectionJournal";

vi.mock("../features/assistant/AssistantPageContextProvider", () => ({
  useSetAssistantPageContext: () => undefined,
}));

const REFLECTION_DRAFT_STORAGE_KEY = "visionboard_reflection_draft";

describe("ReflectionJournal edit existing entry", () => {
  beforeEach(() => {
    localStorage.clear();
    resetUserDataCache();

    const data = createEmptyUserData({
      currentStorageVersion: CURRENT_STORAGE_VERSION,
      defaultAppPreferences: DEFAULT_APP_PREFERENCES,
      motivationalQuotes: MOTIVATIONAL_QUOTES,
    });
    data.onboardingCompleted = true;
    data.reflections = [
      {
        id: "ref_weekly_2",
        date: "2026-12-20",
        title: "Đánh giá tuần 2",
        content: "Nội dung ban đầu của đánh giá tuần 2.",
        mood: "happy",
        entryType: "weekly-review",
        linkedGoalId: "goal_12w_main",
        linkedWeekNumber: 2,
      },
      {
        id: "ref_free_1",
        date: "2026-12-22",
        title: "Ghi chú tự do",
        content: "Nội dung tự do.",
        mood: "neutral",
        entryType: "freeform",
      },
    ];
    saveUserData(data);

    // Seed a pending new-entry draft that must NOT be overwritten or cleared when editing an existing entry.
    localStorage.setItem(
      REFLECTION_DRAFT_STORAGE_KEY,
      JSON.stringify({
        content: "Bản nháp bài viết mới đang viết dở",
        savedAt: "2026-12-27T08:00:00.000Z",
      }),
    );
  });

  it("updates a weekly-review reflection in place without duplicating, losing metadata, or clobbering new-post draft", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/journal"]}>
        <ReflectionJournal />
      </MemoryRouter>,
    );

    const menuTrigger = await screen.findByRole("button", {
      name: "Mở tùy chọn cho nhật ký Đánh giá tuần 2",
    });
    await user.click(menuTrigger);
    await user.click(await screen.findByRole("menuitem", { name: "Chỉnh sửa" }));

    expect(await screen.findByRole("heading", { name: "Sửa nhật ký" })).toBeInTheDocument();
    const saveButton = screen.getByRole("button", { name: "Lưu thay đổi" });
    expect(saveButton).toBeInTheDocument();

    const titleInput = screen.getByLabelText("Tiêu đề");
    const contentInput = screen.getByLabelText("Nội dung");

    await user.clear(titleInput);
    await user.type(titleInput, "Đánh giá tuần 2 (đã cập nhật)");
    await user.clear(contentInput);
    await user.type(contentInput, "Nội dung sau khi sửa của tuần 2.");

    // Typing while editing must NOT overwrite the pending draft of a new post
    const draftDuringEdit = JSON.parse(localStorage.getItem(REFLECTION_DRAFT_STORAGE_KEY) || "null");
    expect(draftDuringEdit?.content).toBe("Bản nháp bài viết mới đang viết dở");

    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Sửa nhật ký" })).not.toBeInTheDocument();
    });

    const updatedData = getUserData();
    expect(updatedData.reflections).toHaveLength(2);

    const edited = updatedData.reflections.find((item) => item.id === "ref_weekly_2");
    expect(edited).toBeDefined();
    expect(edited?.title).toBe("Đánh giá tuần 2 (đã cập nhật)");
    expect(edited?.content).toBe("Nội dung sau khi sửa của tuần 2.");
    expect(edited?.mood).toBe("happy");
    expect(edited?.entryType).toBe("weekly-review");
    expect(edited?.linkedGoalId).toBe("goal_12w_main");
    expect(edited?.linkedWeekNumber).toBe(2);

    // Saving an edit must NOT clear the pending draft of a new post
    const draftAfterSave = JSON.parse(localStorage.getItem(REFLECTION_DRAFT_STORAGE_KEY) || "null");
    expect(draftAfterSave?.content).toBe("Bản nháp bài viết mới đang viết dở");
  });
});
