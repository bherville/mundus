import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ProfileAddonRulesModal } from "./ProfileAddonRulesModal";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { domain, profile } from "../../wailsjs/go/models";

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("./help/HelpButton", () => ({
  HelpButton: () => <span data-testid="help-btn" />,
}));

describe("ProfileAddonRulesModal", () => {
  const mockSetRules = vi.fn().mockResolvedValue(undefined);
  const targetProfile = profile.Profile.createFrom({
    id: "prof-trials",
    name: "Trials",
    created_at: new Date().toISOString(),
    addon_tag_rules: [
      {
        id: "r1",
        action: "enable",
        match_mode: "all",
        tags: ["environment:pve"],
      },
    ],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    useAddonStore.setState({
      installed: [
        domain.Addon.createFrom({
          installed_path: "/AddOns/RaidNotifier",
          metadata: { id: "1", name: "RaidNotifier", category: "Combat" },
          tags: ["environment:pve", "essential"],
          source_tags: ["category:combat"],
        }),
        domain.Addon.createFrom({
          installed_path: "/AddOns/MapPins",
          metadata: { id: "2", name: "MapPins", category: "Map Pins" },
          tags: ["environment:pvp"],
          source_tags: ["category:map-pins"],
        }),
      ],
    });
    useProfileStore.setState({
      setProfileAddonTagRules: mockSetRules,
    });
  });

  it("renders existing rules, live preview matches, adds a rule, and saves", async () => {
    const onClose = vi.fn();
    render(
      <ProfileAddonRulesModal
        isOpen={true}
        onClose={onClose}
        targetProfile={targetProfile}
      />,
    );

    expect(
      screen.getByText('Addon Tag Rules for "Trials"'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Live Rule Preview \(1 matched addon\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText("RaidNotifier")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Add Rule/i }));
    fireEvent.change(screen.getByLabelText("Rule 2 action"), {
      target: { value: "disable" },
    });
    const rule2Input = screen.getByPlaceholderText(/Select or type tags/i);
    fireEvent.change(rule2Input, { target: { value: "environment:pvp" } });
    fireEvent.keyDown(rule2Input, { key: "Enter" });

    expect(
      screen.getByText(/Live Rule Preview \(2 matched addons\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText("MapPins")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Save Rules/i }));

    await waitFor(() => {
      expect(mockSetRules).toHaveBeenCalledWith(
        "prof-trials",
        expect.arrayContaining([
          expect.objectContaining({
            action: "enable",
            match_mode: "all",
            tags: ["environment:pve"],
          }),
          expect.objectContaining({
            action: "disable",
            match_mode: "all",
            tags: ["environment:pvp"],
          }),
        ]),
        false,
      );
      expect(onClose).toHaveBeenCalled();
    });
  });
});
