import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { CharacterAutoSwitchModal } from "./CharacterAutoSwitchModal";
import { useCharacterStore } from "../../stores/characterStore";
import { useProfileStore } from "../../stores/profileStore";
import "../../i18n/config";

describe("CharacterAutoSwitchModal", () => {
  const mockSaveAutoSwitchConfig = vi.fn();
  const mockFetchProfiles = vi.fn().mockResolvedValue(undefined);
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useCharacterStore.setState({
      autoSwitchConfig: { enabled: false, mappings: {} },
      saveAutoSwitchConfig: mockSaveAutoSwitchConfig,
    } as any);
    useProfileStore.setState({
      profiles: [
        { id: "p-dps-pve", name: "DPS PvE Raid" } as any,
        { id: "p-pvp", name: "Cyrodiil PvP" } as any,
      ],
      fetchProfiles: mockFetchProfiles,
    } as any);
  });

  it("renders off-by-default toggle, precedence guidance, and saves mappings", async () => {
    mockSaveAutoSwitchConfig.mockResolvedValueOnce({
      enabled: true,
      mappings: { "dps+pve": "p-dps-pve", "env:pvp": "p-pvp" },
    });

    render(<CharacterAutoSwitchModal isOpen={true} onClose={mockOnClose} />);

    const toggle = screen.getByLabelText(/Enable Automatic Profile Switching/i) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    expect(
      screen.getByText(/Role \+ Environment match > Role match > Environment match/i),
    ).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);

    const comboSelect = screen.getByLabelText("DPS + PvE") as HTMLSelectElement;
    fireEvent.change(comboSelect, { target: { value: "p-dps-pve" } });

    const envSelect = screen.getByLabelText("PvP") as HTMLSelectElement;
    fireEvent.change(envSelect, { target: { value: "p-pvp" } });

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));

    await waitFor(() => {
      expect(mockSaveAutoSwitchConfig).toHaveBeenCalledWith({
        enabled: true,
        mappings: {
          "dps+pve": "p-dps-pve",
          "env:pvp": "p-pvp",
        },
      });
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("displays an inline error and keeps modal open when saving fails", async () => {
    mockSaveAutoSwitchConfig.mockRejectedValueOnce(new Error("disk write failed"));

    render(<CharacterAutoSwitchModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("disk write failed");
    });
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});
