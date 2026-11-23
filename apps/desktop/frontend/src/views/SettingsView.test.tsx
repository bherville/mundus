import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { SettingsView } from "./SettingsView";
import { SETTINGS_NAV_STORAGE_KEY } from "./settings/settingsNavigationConfig";
import { useSettingsStore } from "../stores/settingsStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { useSocialStore } from "../stores/socialStore";
import { useAddonStore } from "../stores/addonStore";
import "../i18n/config";

vi.mock("../../wailsjs/runtime/runtime", () => ({
  Environment: vi.fn().mockResolvedValue({ platform: "linux" }),
  LogError: vi.fn(),
  EventsOn: vi.fn(),
  EventsOff: vi.fn(),
}));

vi.mock("../../wailsjs/go/main/App", () => ({
  ImportMinionConfig: vi.fn().mockResolvedValue(undefined),
  GetAccountPreferences: vi.fn().mockResolvedValue(null),
  UpdateAccountPreferences: vi.fn().mockResolvedValue(null),
  GetMCPStatus: vi.fn().mockResolvedValue({
    running: false,
    endpoint: "",
    port: 48321,
    allow_writes: false,
    cli_path: "mundus-cli",
    tool_count: 13,
    last_error: "",
  }),
  GetMCPClientConfig: vi.fn().mockResolvedValue("{}"),
  RegenerateMCPToken: vi.fn().mockResolvedValue("tok"),
  GetSettings: vi.fn().mockResolvedValue({}),
  SaveSettings: vi.fn().mockResolvedValue(undefined),
  GetActiveContext: vi.fn().mockResolvedValue("Live"),
}));

vi.mock("../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

function LocationDisplay() {
  const { pathname } = useLocation();
  return <div data-testid="current-pathname">{pathname}</div>;
}

function renderSettingsAt(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationDisplay />
      <Routes>
        <Route path="/settings/*" element={<SettingsView />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SettingsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        theme: "system",
        locale: "en",
        default_start_page: "dashboard",
        auto_check_updates: true,
        enable_notifications: false,
        weekly_vendors_enabled: true,
        advisor_data_export: true,
        mundus_account_enabled: true,
        cloud_backups_enabled: true,
        auto_sync_enabled: true,
        sync_retention_count: 15,
        contexts: {},
        suppressed_prompts: {},
        mcp_http_enabled: false,
        mcp_http_port: 48321,
        mcp_allow_writes: false,
        queue_concurrent_downloads: 3,
        queue_concurrent_update_checks: 3,
        queue_concurrent_auto_links: 3,
        queue_update_check_delay_ms: 1000,
      } as any,
      activeContextName: "Live",
      updateConfig: vi.fn().mockResolvedValue(undefined),
      fetchConfig: vi.fn().mockResolvedValue(undefined),
      resetAllSuppressedPrompts: vi.fn().mockResolvedValue(undefined),
      selectBackupDirectory: vi.fn().mockResolvedValue(undefined),
    });

    useAccountStore.setState({
      session: null,
      isLoading: false,
      isSigningIn: false,
      linkingProvider: null,
      unlinkingProvider: null,
      isLinkingLegacy: false,
      fetchStatus: vi.fn().mockResolvedValue(null),
      signIn: vi.fn().mockResolvedValue(null),
      linkProvider: vi.fn().mockResolvedValue(null),
      cancelAuth: vi.fn().mockResolvedValue(undefined),
      unlinkProvider: vi.fn().mockResolvedValue(null),
      linkLegacyHandle: vi.fn().mockResolvedValue(undefined),
      signOut: vi.fn().mockResolvedValue(undefined),
    });

    useBackupStore.setState({
      syncStatus: null,
      destinations: [],
      isSyncing: false,
      fetchSyncStatus: vi.fn().mockResolvedValue(null),
      fetchDestinations: vi.fn().mockResolvedValue([]),
      upsertDestination: vi.fn().mockResolvedValue([]),
      removeDestination: vi.fn().mockResolvedValue([]),
      testDestination: vi.fn().mockResolvedValue(undefined),
      authenticateDestination: vi.fn().mockResolvedValue(undefined),
      disconnectDestination: vi.fn().mockResolvedValue(undefined),
      openDestinationLocation: vi.fn().mockResolvedValue(undefined),
      syncNow: vi.fn().mockResolvedValue(undefined),
      syncDestination: vi.fn().mockResolvedValue(undefined),
      setupEncryption: vi.fn().mockResolvedValue("mundus-key-v1:test"),
      disableEncryption: vi.fn().mockResolvedValue(undefined),
      unlockEncryption: vi.fn().mockResolvedValue(undefined),
    });

    useSocialStore.setState({
      updateProfile: vi.fn().mockResolvedValue({}),
      requestEmailVerification: vi.fn().mockResolvedValue(undefined),
      confirmEmailVerification: vi.fn().mockResolvedValue(undefined),
      exportRecoveryKey: vi.fn().mockResolvedValue("mundus-key-v1:test"),
      rotateRecoveryKey: vi.fn().mockResolvedValue("mundus-key-v1:rot"),
      logoutProfile: vi.fn().mockResolvedValue(undefined),
    });

    useAddonStore.setState({
      dependencyGraph: { nodes: {}, orphans: [] } as any,
      isLoading: false,
      fetchDependencyGraph: vi.fn(),
      removeAddons: vi.fn(),
      relinkAllAddons: vi.fn(),
    });
  });

  it("renders every nested Settings subpage directly", () => {
    const cases: Array<{ path: string; expectedHeading: RegExp }> = [
      { path: "/settings/general/startup", expectedHeading: /Default Starting Page/i },
      { path: "/settings/general/automation", expectedHeading: /Import from Minion/i },
      { path: "/settings/general/prompts", expectedHeading: /Show What's New After Updates/i },
      { path: "/settings/appearance", expectedHeading: /Customize the look and feel/i },
      { path: "/settings/directories", expectedHeading: /Game Directories & Contexts/i },
      { path: "/settings/account/profile", expectedHeading: /Sign in to Mundus/i },
      { path: "/settings/account/destinations", expectedHeading: /Active Remote Destinations/i },
      { path: "/settings/account/categories", expectedHeading: /What to Save in Cloud Sync/i },
      { path: "/settings/account/encryption", expectedHeading: /Password-Protect Cloud Sync Backups/i },
      { path: "/settings/privacy", expectedHeading: /Manage external network access/i },
      { path: "/settings/advanced/queue", expectedHeading: /Queue Management & Rate Limiting/i },
      { path: "/settings/advanced/mcp", expectedHeading: /Client Quick Setup/i },
      { path: "/settings/advanced/troubleshooting", expectedHeading: /Reset All Addon Links/i },
    ];

    for (const c of cases) {
      const { unmount } = renderSettingsAt(c.path);
      expect(screen.getByTestId("current-pathname")).toHaveTextContent(c.path);
      const content = document.getElementById("settings-scroll-container")!;
      expect(within(content).getByText(c.expectedHeading)).toBeInTheDocument();
      unmount();
    }
  });

  it("preserves backward-compatible redirects for legacy Settings routes", () => {
    const redirects: Array<[string, string]> = [
      ["/settings", "/settings/general/startup"],
      ["/settings/general", "/settings/general/startup"],
      ["/settings/account", "/settings/account/profile"],
      ["/settings/backups", "/settings/account/destinations"],
      ["/settings/sync", "/settings/account/destinations"],
      ["/settings/advanced", "/settings/advanced/queue"],
      ["/settings/nonexistent-subpage", "/settings/general/startup"],
    ];

    for (const [from, to] of redirects) {
      const { unmount } = renderSettingsAt(from);
      expect(screen.getByTestId("current-pathname")).toHaveTextContent(to);
      unmount();
    }
  });

  it("auto-expands matching collapsed groups during search without overwriting persisted state", () => {
    renderSettingsAt("/settings/general/startup");

    // Advanced is collapsed by default
    expect(screen.queryByTestId("nav-item-advanced-mcp")).not.toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("Search settings...");
    fireEvent.change(searchInput, { target: { value: "mcp" } });

    // Matching collapsed Advanced group auto-expands and shows AI / MCP Server
    expect(screen.getByTestId("nav-item-advanced-mcp")).toBeInTheDocument();
    expect(screen.queryByTestId("nav-item-appearance")).not.toBeInTheDocument();

    // Clearing search restores prior collapsed state for Advanced
    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.queryByTestId("nav-item-advanced-mcp")).not.toBeInTheDocument();
    expect(screen.getByTestId("nav-item-appearance")).toBeInTheDocument();
    expect(window.localStorage.getItem(SETTINGS_NAV_STORAGE_KEY)).toBeNull();
  });

  it("shows empty state when search query matches no settings", () => {
    renderSettingsAt("/settings/general/startup");

    const searchInput = screen.getByPlaceholderText("Search settings...");
    fireEvent.change(searchInput, { target: { value: "zzzzzz-no-match" } });

    expect(screen.getByText("No settings found.")).toBeInTheDocument();
  });
});
