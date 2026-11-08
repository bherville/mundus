import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { RenameProfileModal } from "./RenameProfileModal";
import { useProfileStore } from "../stores/profileStore";
import { profile } from "../../wailsjs/go/models";

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("RenameProfileModal", () => {
  const mockRenameProfile = vi.fn().mockResolvedValue(undefined);
  const targetProfile = new profile.Profile({
    id: "p1",
    name: "Original Name",
  });

  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState({
      renameProfile: mockRenameProfile,
    });
  });

  it("pre-fills name and calls renameProfile when changed", async () => {
    const onClose = vi.fn();
    render(
      <RenameProfileModal
        isOpen={true}
        onClose={onClose}
        targetProfile={targetProfile}
      />,
    );

    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input.value).toBe("Original Name");

    fireEvent.change(input, { target: { value: "New Better Name" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(mockRenameProfile).toHaveBeenCalledWith("p1", "New Better Name");
      expect(onClose).toHaveBeenCalled();
    });
  });
});
