import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LIFE_AREAS } from "@/app/utils/storage-constants";
import type { VisionBoardItem } from "@/app/utils/storage-types";
import { VisionBoardSidebar } from "./VisionBoardSidebar";

const BASE_ITEM: VisionBoardItem = {
  id: "item_1",
  type: "image",
  content: "https://example.com/image.jpg",
  x: 10,
  y: 12,
  width: 220,
  height: 140,
};

function createItem(overrides: Partial<VisionBoardItem>): VisionBoardItem {
  return { ...BASE_ITEM, id: overrides.id ?? BASE_ITEM.id, ...overrides };
}

describe("VisionBoardSidebar", () => {
  it("renders coverage summary and all 8 life areas when empty", () => {
    render(<VisionBoardSidebar items={[]} />);

    expect(screen.getByText(`0 trên ${LIFE_AREAS.length} đã có hình`)).toBeInTheDocument();
    LIFE_AREAS.forEach((area) => {
      expect(screen.getByTestId(`life-area-row-${area.name}`)).toBeInTheDocument();
    });
    expect(screen.getByText("0 phần tử đang có trên bảng")).toBeInTheDocument();
  });

  it("renders covered area counts and total elements for mixed items", () => {
    render(
      <VisionBoardSidebar
        items={[
          createItem({ id: "item_1", type: "image", lifeAreaId: "Health" }),
          createItem({ id: "item_2", type: "image", lifeAreaId: "Health" }),
          createItem({ id: "item_3", type: "quote", content: "Tôi khỏe hơn mỗi ngày", lifeAreaId: "Career" }),
        ]}
      />,
    );

    expect(screen.getByText(`2 trên ${LIFE_AREAS.length} đã có hình`)).toBeInTheDocument();
    expect(within(screen.getByTestId("life-area-row-Health")).getByText("2")).toBeInTheDocument();
    expect(within(screen.getByTestId("life-area-row-Career")).getByText("1")).toBeInTheDocument();
    expect(screen.getByText("3 phần tử đang có trên bảng")).toBeInTheDocument();
  });

  it("sorts focus areas first and renders focus badges", () => {
    render(
      <VisionBoardSidebar
        items={[createItem({ id: "item_1", lifeAreaId: "Health" })]}
        focusAreaIds={["Health", "Career"]}
      />,
    );

    const rows = screen.getAllByTestId(/life-area-row-/);
    expect(rows[0]).toHaveAttribute("data-testid", "life-area-row-Health");
    expect(rows[1]).toHaveAttribute("data-testid", "life-area-row-Career");
    expect(screen.getAllByText("Trọng tâm")).toHaveLength(2);
  });

  it("calls onSelectArea with the clicked life area name", async () => {
    const user = userEvent.setup();
    const onSelectArea = vi.fn();

    render(<VisionBoardSidebar items={[]} onSelectArea={onSelectArea} />);

    await user.click(screen.getByTestId("life-area-row-Finance"));
    expect(onSelectArea).toHaveBeenCalledWith("Finance");
  });
});
