import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router";
import App, { AppShell } from "./App";
import { useSettingsStore } from "./stores/settingsStore";
import { useOnboardingStore } from "./onboarding/useOnboardingStore";
import { store } from "../wailsjs/go/models";
import {
  GetSettings,
  SaveSettings,
  GetActiveContext,
  GetVersion,
  GetAppChangelog,
  GetInitialURI,
  SetWindowTheme,
  QueueAppUpdateCheck,
} from "../wailsjs/go/main/App";
import "./i18n/config";

vi.mock("../wailsjs/go/main/App", () => ({
  GetSettings: vi.fn(),
  SaveSettings: vi.fn(),
  GetActiveContext: vi.fn(),
  SetActiveContext: vi.fn(),
  GetVersion: vi.fn(),
  GetAppChangelog: vi.fn(),
  GetInitialURI: vi.fn(),
  SetWindowTheme: vi.fn(),
  QueueAppUpdateCheck: vi.fn(),
  ApplyAppUpdate: vi.fn(),
  GetAddonDetails: vi.fn(),
  ParseShareLink: vi.fn(),
  PreviewSharedAddons: vi.fn(),
  SelectAddonDir: vi.fn(),
  SelectSavedVariablesDir: vi.fn(),
  SelectBackupDir: vi.fn(),
  AuthenticateGDrive: vi.fn(),
  AutoDetectContexts: vi.fn(),
  GetAvailableDrives: vi.fn(),
  ListInstalled: vi.fn().mockResolvedValue([]),
  CheckUpdates: vi.fn().mockResolvedValue([]),
  GetQueueStatus: vi.fn().mockResolvedValue([]),
  ListBackups: vi.fn().mockResolvedValue([]),
  ListProfiles: vi.fn().mockResolvedValue([]),
  GetSocialNotifications: vi.fn().mockResolvedValue([]),
  GetSocialFriends: vi.fn().mockResolvedValue([]),
  GetWeeklyVendors: vi.fn().mockResolvedValue(null),
  GetVendorHistory: vi.fn().mockResolvedValue([]),
  GetFeedbackDefaults: vi.fn().mockResolvedValue({}),
}));

vi.mock("../wailsjs/runtime/runtime", () => ({
  LogError: vi.fn(),
  EventsOn: vi.fn(),
  EventsOff: vi.fn(),
}));

vi.mock("./views/DashboardView", () => ({
  DashboardView: () => <div data-testid="dashboard-view">Dashboard</div>,
}));
vi.mock("./views/InstalledView", () => ({
  InstalledView: () => <div data-testid="installed-view">Installed</div>,
}));
vi.mock("./views/HelpView", () => ({
  HelpView: ({ subView }: { subView?: string }) => (
    <div data-testid="help-view">{subView || "root"}</div>
  ),
}));
vi.mock("./views/SettingsView", async () => {
  const { useLocation } = await import("react-router");
  return {
    SettingsView: () => {
      const { pathname } = useLocation();
      return <div data-testid="settings-view">{pathname}</div>;
    },
  };
});
vi.mock("./components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="app-layout">{children}</div>
  ),
}));
vi.mock("./components/AddonDetailsModal", () => ({
  AddonDetailsModal: () => null,
}));
vi.mock("./components/AuthorDetailsModal", () => ({
  AuthorDetailsModal: () => null,
}));
vi.mock("./components/DependencyConfirmModal", () => ({
  DependencyConfirmModal: () => null,
}));
vi.mock("./components/UninstallModal", () => ({
  UninstallModal: () => null,
}));
vi.mock("./components/ImportWizardModal", () => ({
  ImportWizardModal: () => null,
}));
vi.mock("./components/social/ShareWithUserModal", () => ({
  ShareWithUserModal: () => null,
}));
vi.mock("./components/social/SocialInboxDrawer", () => ({
  SocialInboxDrawer: () => null,
}));
vi.mock("./components/help/HelpDrawer", () => ({
  HelpDrawer: () => null,
}));

describe("App upgrade modal coordination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as any;

    useSettingsStore.setState({
      config: null,
      activeContextName: null,
      isLoading: false,
      error: null,
      sessionSuppressedPrompts: {},
    });
    useOnboardingStore.setState({
      activeFlowId: null,
      activeStepIndex: 0,
      queuedFlowIds: [],
      activeTourDriver: null,
    });
  });

  it("sequences WhatsNewModal before PrivacyFeatureModal on version upgrade", async () => {
    let persistedConfig = new store.Config({
      setup_complete: true,
      has_seen_dashboard: true,
      last_seen_app_version: "0.65.3",
      theme: "dark",
      locale: "en",
      auto_check_updates: true,
      auto_check_addon_updates: true,
      social_handle: "dragonborn",
      social_token: "tok",
      acknowledged_privacy_services: {
        share_shortener: true,
        app_updates: true,
        addon_updates: true,
        remote_media: true,
        social_sharing: true,
        weekly_vendors: true,
      },
      api_keys: {},
      suppressed_prompts: {},
      completed_onboarding: {},
    });

    (GetSettings as any).mockImplementation(async () => persistedConfig);
    (SaveSettings as any).mockImplementation(async (cfg: store.Config) => {
      persistedConfig = cfg;
    });
    (GetActiveContext as any).mockResolvedValue("Live");
    (GetVersion as any).mockResolvedValue("0.66.0");
    (GetInitialURI as any).mockResolvedValue("");
    (QueueAppUpdateCheck as any).mockResolvedValue(undefined);
    (GetAppChangelog as any).mockResolvedValue(
      "## 0.66.0\n\n### Features\n\n- **Feedback**: In-app feedback support.\n",
    );

    render(<App />);

    // WhatsNewModal opens first on upgrade
    await waitFor(() => {
      expect(screen.getByText("What's New in Mundus")).toBeInTheDocument();
    });

    // PrivacyFeatureModal must NOT open concurrently while WhatsNewModal is active
    expect(
      screen.queryByText("New Connected Features & Privacy Review"),
    ).not.toBeInTheDocument();

    // Dismiss What's New
    fireEvent.click(screen.getByRole("button", { name: /got it!/i }));

    // PrivacyFeatureModal opens sequentially afterward
    await waitFor(() => {
      expect(
        screen.queryByText("What's New in Mundus"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("New Connected Features & Privacy Review"),
      ).toBeInTheDocument();
    });

    // Save Privacy Preferences
    fireEvent.click(
      screen.getByRole("button", { name: /save privacy preferences/i }),
    );

    await waitFor(() => {
      expect(
        screen.queryByText("New Connected Features & Privacy Review"),
      ).not.toBeInTheDocument();
    });

    expect(persistedConfig.acknowledged_privacy_services?.feedback).toBe(true);
    expect(persistedConfig.last_seen_app_version).toBe("0.66.0");
  });

  it("preserves help article subView and anchor hash as well as nested settings routes", async () => {
    const cfg = new store.Config({
      setup_complete: true,
      has_seen_dashboard: true,
      last_seen_app_version: "0.77.0",
      theme: "dark",
      locale: "en",
      auto_check_updates: true,
      auto_check_addon_updates: true,
      acknowledged_privacy_services: {
        share_shortener: true,
        app_updates: true,
        addon_updates: true,
        remote_media: true,
        social_sharing: true,
        weekly_vendors: true,
        feedback: true,
        mundus_account: true,
      },
      api_keys: {},
      suppressed_prompts: {},
      completed_onboarding: {},
    });
    (GetSettings as any).mockResolvedValue(cfg);
    (GetActiveContext as any).mockResolvedValue("Live");
    (GetVersion as any).mockResolvedValue("0.77.0");
    (GetInitialURI as any).mockResolvedValue("");

    const { unmount } = render(
      <MemoryRouter initialEntries={["/help/getting-started#sidebar-navigation"]}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("help-view")).toHaveTextContent(
        "getting-started#sidebar-navigation",
      );
    });

    unmount();

    render(
      <MemoryRouter initialEntries={["/settings/account"]}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("settings-view")).toHaveTextContent("account");
    });
  });
});
