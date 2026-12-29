import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { NotesField, type NotesFieldValue } from "./NotesField";

describe("NotesField", () => {
  it("preserves spaces and commas while typing key-by-key and splits keywords on blur", async () => {
    const user = userEvent.setup();
    const onChangeSpy = vi.fn();

    function ControlledHarness() {
      const [value, setValue] = useState<NotesFieldValue>({ keywords: [], note: "" });
      return (
        <div>
          <NotesField
            value={value}
            onChange={(next) => {
              onChangeSpy(next);
              setValue(next);
            }}
          />
          <button type="button">Rời ô</button>
        </div>
      );
    }

    render(<ControlledHarness />);

    const input = screen.getByLabelText(/Từ khóa in lên kit/i);
    await user.type(input, "Tập trung, Bình an");

    expect(input).toHaveValue("Tập trung, Bình an");
    expect(onChangeSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Rời ô" }));

    expect(onChangeSpy).toHaveBeenCalledWith({
      keywords: ["Tập trung", "Bình an"],
      note: "",
    });
  });
});
