import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { DashboardView, ALL_DASHBOARD_CARDS } from "./DashboardView";
import { useSettingsStore } from "../stores/settingsStore";
import { useAddonStore } from "../stores/addonStore";
import { useBackupStore } from "../stores/backupStore";
import { useVendorStore } from "../stores/vendorStore";
import "../i18n/config";

vi.mock("../privacy/usePrivacyService", () => ({
  usePrivacyService: vi.fn(),
}));

import { usePrivacyService } from "../privacy/usePrivacyService";

describe("DashboardView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        default_context: "Live",
        default_start_page: "dashboard",
        dashboard_cards: ["addons", "context", "backups", "vendors"],
        weekly_vendors_enabled: true,
        cloud_provider: "local",
        suppressed_prompts: {},
      } as any,
      updateConfig: vi.fn(),
    });

    useAddonStore.setState({
      installed: [{ id: "addon-1", name: "Alpha", version: "1.0.0" }] as any,
      updates: [] as any,
      checkUpdates: vi.fn(),
      isLoading: false,
    });

    useBackupStore.setState({
      backups: [{ id: "bk-1", name: "Backup 1", timestamp: Date.now() }] as any,
      createBackup: vi.fn(),
      isOperating: false,
    });

    useVendorStore.setState({
      vendors: [
        {
          metadata: {
            id: "golden_vendor",
            name: "Adhazabi Aba-daro",
            title: "The Golden",
            location: "Alliance Border Gates",
            zone: "Cyrodiil",
            schedule: "weekend",
            currencies: ["gold", "alliance_points"],
            description: "Cyrodiil Golden Vendor",
          },
          status: {
            vendor_id: "golden_vendor",
            is_active: true,
            current_cycle_start: new Date().toISOString(),
            current_cycle_end: new Date().toISOString(),
            next_reset_time: new Date().toISOString(),
            remaining: 3600000,
            formatted_duration: "1h 00m",
          },
          rotation: {
            vendor_id: "golden_vendor",
            rotation_id: "2026-W46",
            start_time: new Date().toISOString(),
            end_time: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items: [
              {
                id: "zaan-helm",
                name: "Zaan's Helm",
                category: "Monster Set",
                prices: [{ amount: 100000, currency: "gold" }],
                is_watched: false,
              },
            ],
          },
        },
      ],
      watchlist: [],
      watchlistMatchCount: 0,
      isLoading: false,
      isRefreshing: false,
      error: null,
      cachedAt: null,
      historyByVendor: {},
      isLoadingHistory: false,
      fetchVendors: vi.fn(),
      fetchVendorHistory: vi.fn(),
      addWatchItem: vi.fn(),
      removeWatchItem: vi.fn(),
    });
  });

  it("renders overview cards and weekly vendors when privacy service is enabled", () => {
    (usePrivacyService as any).mockReturnValue({ isEnabled: true });

    render(<DashboardView />);

    expect(screen.getByText("Command Center")).toBeInTheDocument();
    expect(screen.getByText("Addon Inventory")).toBeInTheDocument();
    expect(screen.getByText("Active Environment")).toBeInTheDocument();
    expect(screen.getByText("Data Protection")).toBeInTheDocument();

    expect(screen.getByText("Weekly Reset Tracker")).toBeInTheDocument();
    expect(screen.getByText("Adhazabi Aba-daro")).toBeInTheDocument();
    expect(screen.getByText("Zaan's Helm")).toBeInTheDocument();
  });

  it("allows customizing visible dashboard cards and hides deselected cards", async () => {
    (usePrivacyService as any).mockReturnValue({ isEnabled: true });
    const updateConfigMock = vi.fn();
    useSettingsStore.setState({ updateConfig: updateConfigMock });

    render(<DashboardView />);

    const customizeBtn = screen.getByText("Customize Dashboard");
    fireEvent.click(customizeBtn);

    expect(screen.getByText("Customize Visible Widgets")).toBeInTheDocument();

    // Toggle off Addon Inventory
    const addonCardBtn = screen.getByTitle("Hide Addon Inventory & Updates");
    fireEvent.click(addonCardBtn);

    expect(updateConfigMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dashboard_cards: ["context", "backups", "vendors"],
      }),
    );
  });

  it("renders privacy opt-out card when weekly_vendors is disabled", () => {
    (usePrivacyService as any).mockReturnValue({ isEnabled: false });

    render(<DashboardView />);

    expect(screen.getByText("Weekly Reset Tracker is Disabled")).toBeInTheDocument();
    expect(screen.queryByText("Zaan's Helm")).not.toBeInTheDocument();
  });
});
