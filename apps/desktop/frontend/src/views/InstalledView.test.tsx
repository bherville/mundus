import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { InstalledView } from "./InstalledView";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useQueueStore } from "../stores/queueStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useSocialStore } from "../stores/socialStore";
import { domain } from "../../wailsjs/go/models";

vi.mock("../../wailsjs/runtime/runtime", () => ({
  LogInfo: vi.fn(),
  LogError: vi.fn(),
}));

vi.mock("../../wailsjs/go/main/App", () => ({
  QueueAutoLink: vi.fn(),
  GetInstalledShareLinks: vi.fn(),
  GetProfileAddonDetails: vi.fn().mockResolvedValue([]),
}));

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

vi.mock("../components/ScopeSelector", () => ({
  ScopeSelector: () => <div data-testid="scope-selector" />,
}));

vi.mock("../components/AddonCard", () => ({
  AddonCard: ({ addon, tags, sourceTags }: any) => (
    <div data-testid="addon-card">
      <span>{addon?.name}</span>
      <span>{[...(tags || []), ...(sourceTags || [])].join(",")}</span>
    </div>
  ),
}));

vi.mock("../components/DependencyResolver", () => ({
  DependencyResolver: () => null,
}));

vi.mock("../components/LinkingWizardModal", () => ({
  LinkingWizardModal: () => null,
}));

vi.mock("../components/LinkCharactersModal", () => ({
  LinkCharactersModal: () => null,
}));

vi.mock("../components/ProfileAddonRulesModal", () => ({
  ProfileAddonRulesModal: () => null,
}));

vi.mock("../components/AutocompleteSearch", () => ({
  AutocompleteSearch: () => <input data-testid="autocomplete-search" />,
}));

vi.mock("../components/help/HelpButton", () => ({
  HelpButton: () => <span data-testid="help-btn" />,
}));

describe("InstalledView action menu export consolidation", () => {
  const mockExportAddons = vi.fn().mockResolvedValue("/tmp/addons.json");
  const mockGetAddonsExport = vi.fn().mockResolvedValue("# Mundus Installed Addons — AI Summary\n");

  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    useAddonStore.setState({
      installed: [
        {
          dir_name: "TestAddon",
          is_library: false,
          metadata: {
            id: "123",
            name: "TestAddon",
            author: "Tester",
            category: "UI",
          },
          installed_version: "1.0.0",
          source: "esoui",
        } as any,
      ],
      isLoading: false,
      error: null,
      fetchInstalled: vi.fn().mockResolvedValue(undefined),
      fetchDependencyGraph: vi.fn().mockResolvedValue(undefined),
      dependencyGraph: {},
      removeAddon: vi.fn(),
      openUninstallModal: vi.fn(),
      isInstalling: false,
      upgradingAddons: new Set(),
      exportAddons: mockExportAddons,
      getAddonsExport: mockGetAddonsExport,
      previewImportAddons: vi.fn(),
      queueImportSelected: vi.fn(),
      relinkAllAddons: vi.fn(),
      updates: [],
      updateAll: vi.fn(),
      isScanningUpdates: false,
      queueAnalyzeUnmanaged: vi.fn(),
      resolveSingleConflict: vi.fn(),
      checkUpdates: vi.fn(),
      setActiveAddonDetails: vi.fn(),
      searchQuery: "",
      setSearchQuery: vi.fn(),
      openMissingDependenciesModal: vi.fn(),
      updateAllMetadata: vi.fn(),
      setImportWizardAddons: vi.fn(),
      openShareLink: vi.fn(),
      activeScope: "all",
      setActiveScope: vi.fn(),
      setAddonsEnabledByTag: vi.fn().mockResolvedValue([]),
      scopes: domain.AddonScopes.createFrom({ accounts: [], characters: [] }),
    } as any);

    useProfileStore.setState({
      profiles: [],
    } as any);

    useQueueStore.setState({
      tasks: [],
    } as any);

    useSettingsStore.setState({
      config: {
        social_enabled: true,
      } as any,
      updateConfig: vi.fn().mockResolvedValue(undefined),
    });

    useSocialStore.setState({
      openShareModal: vi.fn(),
    } as any);
  });

  const openActionMenu = () => {
    fireEvent.click(screen.getByRole("button", { name: "More Actions" }));
  };

  it("does not render Export options at the top level of the menu", () => {
    render(<InstalledView />);
    openActionMenu();

    expect(screen.getByText("Share Addon List")).toBeInTheDocument();
    expect(screen.queryByText("Copy AI Summary (Markdown)")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as AI Summary (Markdown)")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as JSON")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as CSV")).not.toBeInTheDocument();
    expect(screen.queryByText("Export")).not.toBeInTheDocument();
  });

  it("reveals Export inside Share Addon List and triggers AI Summary (copy & file), JSON, and CSV exports", async () => {
    render(<InstalledView />);
    openActionMenu();

    fireEvent.click(screen.getByText("Share Addon List"));

    expect(screen.getByText("Copy Share Link")).toBeInTheDocument();
    expect(screen.getByText("Share with User...")).toBeInTheDocument();
    expect(screen.getByText("Export")).toBeInTheDocument();
    expect(screen.queryByText("Copy AI Summary (Markdown)")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as AI Summary (Markdown)")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as JSON")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as CSV")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Export"));

    expect(screen.getByText("Copy AI Summary (Markdown)")).toBeInTheDocument();
    expect(screen.getByText("Export as AI Summary (Markdown)")).toBeInTheDocument();
    expect(screen.getByText("Export as JSON")).toBeInTheDocument();
    expect(screen.getByText("Export as CSV")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Copy AI Summary (Markdown)"));
    await waitFor(() => {
      expect(mockGetAddonsExport).toHaveBeenCalledWith("markdown");
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "# Mundus Installed Addons — AI Summary\n",
      );
    });

    // Reopen menu and test Export as AI Summary (Markdown)
    openActionMenu();
    fireEvent.click(screen.getByText("Share Addon List"));
    fireEvent.click(screen.getByText("Export"));
    fireEvent.click(screen.getByText("Export as AI Summary (Markdown)"));
    await waitFor(() => {
      expect(mockExportAddons).toHaveBeenCalledWith("markdown");
    });

    // Reopen menu and test Export as JSON
    openActionMenu();
    fireEvent.click(screen.getByText("Share Addon List"));
    fireEvent.click(screen.getByText("Export"));
    fireEvent.click(screen.getByText("Export as JSON"));
    await waitFor(() => {
      expect(mockExportAddons).toHaveBeenCalledWith("json");
    });

    // Reopen menu and test Export as CSV
    openActionMenu();
    expect(screen.queryByText("Export")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Share Addon List"));
    expect(screen.queryByText("Export as CSV")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Export"));
    fireEvent.click(screen.getByText("Export as CSV"));
    await waitFor(() => {
      expect(mockExportAddons).toHaveBeenCalledWith("csv");
    });
  });

  it("keeps Export accessible when social_sharing is disabled while hiding Share with User...", () => {
    useSettingsStore.setState({
      config: {
        social_enabled: false,
      } as any,
      updateConfig: vi.fn().mockResolvedValue(undefined),
    });

    render(<InstalledView />);
    openActionMenu();
    fireEvent.click(screen.getByText("Share Addon List"));

    expect(screen.getByText("Copy Share Link")).toBeInTheDocument();
    expect(screen.getByText("Export")).toBeInTheDocument();
    expect(screen.queryByText("Share with User...")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Export"));
    expect(screen.getByText("Copy AI Summary (Markdown)")).toBeInTheDocument();
    expect(screen.getByText("Export as AI Summary (Markdown)")).toBeInTheDocument();
    expect(screen.getByText("Export as JSON")).toBeInTheDocument();
    expect(screen.getByText("Export as CSV")).toBeInTheDocument();
  });

  it("resets both Share Addon List and Export submenus when the menu is closed", () => {
    render(<InstalledView />);
    openActionMenu();

    fireEvent.click(screen.getByText("Share Addon List"));
    fireEvent.click(screen.getByText("Export"));
    expect(screen.getByText("Export as JSON")).toBeInTheDocument();

    // Close menu via the toggle button
    openActionMenu();
    expect(screen.queryByText("Share Addon List")).not.toBeInTheDocument();

    // Reopen menu: submenus should be collapsed
    openActionMenu();
    expect(screen.getByText("Share Addon List")).toBeInTheDocument();
    expect(screen.queryByText("Export")).not.toBeInTheDocument();
    expect(screen.queryByText("Export as JSON")).not.toBeInTheDocument();
  });

  it("filters installed addons by user/source tag and triggers bulk tag enable/disable", async () => {
    const mockBulkToggle = vi.fn().mockResolvedValue(["RaidAddon"]);
    useAddonStore.setState({
      installed: [
        {
          installed_path: "/AddOns/RaidAddon",
          metadata: { id: "1", name: "Raid Addon", author: "A", category: "Combat" },
          status: "installed",
          tags: ["essential", "environment:pve"],
          source_tags: ["category:combat"],
        } as any,
        {
          installed_path: "/AddOns/MapAddon",
          metadata: { id: "2", name: "Map Addon", author: "B", category: "Map Pins" },
          status: "installed",
          tags: [],
          source_tags: ["category:map-pins"],
        } as any,
      ],
      setAddonsEnabledByTag: mockBulkToggle,
    } as any);

    render(<InstalledView />);
    const tagSelect = screen.getByLabelText("Filter by Tag");
    fireEvent.change(tagSelect, { target: { value: "environment:pve" } });

    expect(screen.getByText("Raid Addon")).toBeInTheDocument();
    expect(screen.queryByText("Map Addon")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Disable Tagged/i }));
    await waitFor(() => {
      expect(mockBulkToggle).toHaveBeenCalledWith("environment:pve", false);
    });

    fireEvent.change(tagSelect, { target: { value: "__untagged__" } });
    expect(screen.getByText("Map Addon")).toBeInTheDocument();
    expect(screen.queryByText("Raid Addon")).not.toBeInTheDocument();
  });
});
