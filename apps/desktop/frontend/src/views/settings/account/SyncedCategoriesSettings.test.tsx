import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SyncedCategoriesSettings } from "./SyncedCategoriesSettings";
import { useSettingsStore } from "../../../stores/settingsStore";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string) => defaultValue || _key,
  }),
}));

vi.mock("../../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

describe("SyncedCategoriesSettings", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        sync_retention_count: 15,
        backup_include_saved_variables: true,
        backup_include_addon_list: true,
        backup_include_profiles: true,
        backup_include_preferences: true,
        backup_include_social_identity: false,
      } as any,
      updateConfig: mockUpdateConfig,
    });
  });

  it("renders all 5 Cloud Sync category toggles and retention input", () => {
    render(<SyncedCategoriesSettings />);

    expect(
      screen.getByLabelText("Version History Retention (Revisions)"),
    ).toHaveValue(15);
    expect(
      screen.getByText("SavedVariables (.lua Addon Settings & Game Data)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Installed Addons Manifest")).toBeInTheDocument();
    expect(
      screen.getByText("Loadout Profiles & Character Assignments"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("App Preferences, Vendor Watchlist & Followed Authors"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Mundus Social Identity (@handle & login key — password protection recommended)",
      ),
    ).toBeInTheDocument();

    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(5);

    fireEvent.click(switches[4]);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      backup_include_social_identity: true,
    });

    fireEvent.click(switches[0]);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      backup_include_saved_variables: false,
    });
  });
});
