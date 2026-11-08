import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CreateSubProfileModal } from "./CreateSubProfileModal";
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

describe("CreateSubProfileModal", () => {
  const mockCreateSubProfile = vi.fn().mockResolvedValue({});
  const parentProfile = new profile.Profile({
    id: "parent-1",
    name: "Healer Base",
  });

  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState({
      createSubProfile: mockCreateSubProfile,
    });
  });

  it("renders with parent profile name and submits new sub-profile name", async () => {
    const onClose = vi.fn();
    render(
      <CreateSubProfileModal
        isOpen={true}
        onClose={onClose}
        parentProfile={parentProfile}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Create Sub-Profile" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Healer Base").length).toBeGreaterThanOrEqual(1);

    const input = screen.getByPlaceholderText(/Arcanist, Warden/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Arcanist Variant" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(mockCreateSubProfile).toHaveBeenCalledWith(
        "parent-1",
        "Arcanist Variant",
      );
      expect(onClose).toHaveBeenCalled();
    });
  });
});
