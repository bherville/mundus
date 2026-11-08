import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DuplicateProfileModal } from "./DuplicateProfileModal";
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

describe("DuplicateProfileModal", () => {
  const mockDuplicateProfile = vi.fn().mockResolvedValue(undefined);
  const sourceProfile = new profile.Profile({
    id: "p1",
    name: "PvP Setup",
  });

  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState({
      duplicateProfile: mockDuplicateProfile,
    });
  });

  it("pre-fills name with '(Copy)' and calls duplicateProfile on submit", async () => {
    const onClose = vi.fn();
    render(
      <DuplicateProfileModal
        isOpen={true}
        onClose={onClose}
        sourceProfile={sourceProfile}
      />,
    );

    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input.value).toBe("PvP Setup (Copy)");

    fireEvent.change(input, { target: { value: "PvP Setup 2" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(mockDuplicateProfile).toHaveBeenCalledWith("p1", "PvP Setup 2");
      expect(onClose).toHaveBeenCalled();
    });
  });
});
