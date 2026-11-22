import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TagInput } from "./TagInput";
import { CHARACTER_TAG_PRESETS } from "./tagUtils";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, opts?: any) => {
      let str = opts?.defaultValue || _key;
      if (opts?.tag) str = str.replace("{{tag}}", opts.tag);
      if (opts?.count !== undefined) str = str.replace("{{count}}", String(opts.count));
      return str;
    },
  }),
}));

describe("TagInput", () => {
  it("renders existing tags and removes a tag via its remove button", () => {
    const onChange = vi.fn();
    render(
      <TagInput
        tags={["role:tank", "environment:pve"]}
        onChange={onChange}
        presets={CHARACTER_TAG_PRESETS}
      />,
    );

    expect(screen.getByText("tank")).toBeInTheDocument();
    expect(screen.getByText("pve")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove tag role:tank" }));
    expect(onChange).toHaveBeenCalledWith(["environment:pve"]);
  });

  it("normalizes 'role: tank' on comma submission and selects presets", () => {
    const onChange = vi.fn();
    render(
      <TagInput
        tags={[]}
        onChange={onChange}
        presets={CHARACTER_TAG_PRESETS}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "role: tank" } });
    fireEvent.keyDown(input, { key: "," });

    expect(onChange).toHaveBeenCalledWith(["role:tank"]);
  });

  it("selects a preset or custom option from the Combobox dropdown", async () => {
    const onChange = vi.fn();
    render(
      <TagInput
        tags={["role:tank"]}
        onChange={onChange}
        presets={CHARACTER_TAG_PRESETS}
        existingTags={["trial-lead"]}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "trial-lead" } });
    const option = await screen.findByRole("option", { name: /trial-lead/i });
    fireEvent.mouseDown(option);
    fireEvent.click(option);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(["role:tank", "trial-lead"]);
    });
  });

  it("removes the last tag on Backspace when input is empty", () => {
    const onChange = vi.fn();
    render(
      <TagInput
        tags={["role:dps", "main"]}
        onChange={onChange}
        presets={CHARACTER_TAG_PRESETS}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith(["role:dps"]);
  });

  it("displays validation error for malformed tag input", () => {
    const onChange = vi.fn();
    render(<TagInput tags={[]} onChange={onChange} />);

    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "a:b:c" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
