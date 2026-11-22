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
  const mockSetProfileAutoLinkTags = vi.fn().mockResolvedValue({});
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveAutoSwitchConfig.mockReset();
    mockSetProfileAutoLinkTags.mockReset().mockResolvedValue({});
    useCharacterStore.setState({
      characters: [],
      autoSwitchConfig: { enabled: false, mappings: {} },
      saveAutoSwitchConfig: mockSaveAutoSwitchConfig,
    } as any);
    useProfileStore.setState({
      profiles: [
        {
          id: "p-dps-pve",
          name: "DPS PvE Raid",
          auto_link_tags: ["role:dps", "environment:pve"],
          auto_link_match_mode: "all",
        } as any,
        {
          id: "p-pvp",
          name: "Cyrodiil PvP",
          auto_link_tags: [],
          auto_link_match_mode: "all",
        } as any,
      ],
      fetchProfiles: mockFetchProfiles,
      setProfileAutoLinkTags: mockSetProfileAutoLinkTags,
    } as any);
  });

  it("renders off-by-default toggle, profile tag rules, and saves updates", async () => {
    mockSaveAutoSwitchConfig.mockResolvedValueOnce({
      enabled: true,
      mappings: {},
      migrated_to_profile_tags: true,
    });

    render(<CharacterAutoSwitchModal isOpen={true} onClose={mockOnClose} />);

    const toggle = screen.getByLabelText(
      /Enable Automatic Profile Switching/i,
    ) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    expect(
      screen.getByText(/Manual profile link > Most matched tags/i),
    ).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);

    const pvpInput = screen.getByLabelText("Auto-link tags for Cyrodiil PvP");
    fireEvent.change(pvpInput, { target: { value: "environment:pvp" } });
    fireEvent.keyDown(pvpInput, { key: "," });

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));

    await waitFor(() => {
      expect(mockSaveAutoSwitchConfig).toHaveBeenCalledWith({
        enabled: true,
        mappings: {},
        migrated_to_profile_tags: true,
      });
      expect(mockSetProfileAutoLinkTags).toHaveBeenCalledWith(
        "p-pvp",
        ["environment:pvp"],
        "all",
        false,
      );
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("displays an inline error and keeps modal open when saving fails", async () => {
    mockSaveAutoSwitchConfig.mockRejectedValueOnce(
      new Error("disk write failed"),
    );

    render(<CharacterAutoSwitchModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("disk write failed");
    });
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});
