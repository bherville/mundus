import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PrivacyFeatureModal } from "./PrivacyFeatureModal";
import { PRIVACY_SERVICES } from "../../privacy/registry";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAccountStore } from "../../stores/accountStore";
import { useBackupStore } from "../../stores/backupStore";
import { downloadRecoveryKey } from "../../utils/recoveryKey";
import { toast } from "react-hot-toast";
import "../../i18n/config";

vi.mock("../../stores/settingsStore");
vi.mock("../../utils/recoveryKey", () => ({
  downloadRecoveryKey: vi.fn().mockResolvedValue(true),
}));
vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("PrivacyFeatureModal", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const socialService = PRIVACY_SERVICES.find((s) => s.id === "social_sharing")!;
  const feedbackService = PRIVACY_SERVICES.find((s) => s.id === "feedback")!;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateConfig.mockResolvedValue(undefined);
    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
          addon_updates: true,
          remote_media: true,
        },
      },
      updateConfig: mockUpdateConfig,
    });
  });

  it("renders unacknowledged privacy services and saves preferences including plural subControls", async () => {
    const handleComplete = vi.fn();

    render(
      <PrivacyFeatureModal
        unacknowledgedServices={[socialService, feedbackService]}
        onComplete={handleComplete}
      />,
    );

    // Modal title & service titles
    expect(
      screen.getByText("New Connected Features & Privacy Review"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enable In-App Social Sharing"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("In-App Feedback & Bug Ticket Submission"),
    ).toBeInTheDocument();

    // Scroll body includes min-h-0 so small viewports scroll cleanly without clipping footer
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector(".min-h-0.overflow-y-auto")).not.toBeNull();

    // Update plural subControls on social_sharing and singular subControl on feedback
    const selects = screen.getAllByRole("combobox");
    expect(selects.length).toBe(3);
    fireEvent.change(selects[0], { target: { value: "version_only" } });
    fireEvent.change(selects[1], { target: { value: "friends_only" } });
    fireEvent.change(selects[2], { target: { value: "private" } });

    // Toggle social_sharing switch off
    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBe(2);
    fireEvent.click(switches[1]);

    // Click Save Privacy Preferences
    const saveButton = screen.getByRole("button", {
      name: /save privacy preferences/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          feedback_enabled: true,
          feedback_metadata_mode: "version_only",
          social_enabled: false,
          social_discoverability: "friends_only",
          social_sharing_privacy: "private",
          acknowledged_privacy_services: expect.objectContaining({
            social_sharing: true,
            feedback: true,
          }),
        }),
      );
      expect(toast.success).toHaveBeenCalled();
      expect(handleComplete).toHaveBeenCalled();
    });
  });

  it("displays an inline error, enables retry, and offers session-only defer when SaveSettings fails", async () => {
    const handleComplete = vi.fn();
    const handleDeferSession = vi.fn();
    mockUpdateConfig.mockRejectedValueOnce(new Error("permission denied"));

    render(
      <PrivacyFeatureModal
        unacknowledgedServices={[feedbackService]}
        onComplete={handleComplete}
        onDeferSession={handleDeferSession}
      />,
    );

    const saveButton = screen.getByRole("button", {
      name: /save privacy preferences/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("permission denied");
    });

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("permission denied");
    expect(handleComplete).not.toHaveBeenCalled();
    expect(saveButton).not.toBeDisabled();

    // Session escape hatch is now available
    const deferButton = screen.getByRole("button", {
      name: /continue for this session/i,
    });
    fireEvent.click(deferButton);
    await waitFor(() => {
      expect(handleDeferSession).toHaveBeenCalled();
    });

    // Retry save succeeds
    mockUpdateConfig.mockResolvedValueOnce(undefined);
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(handleComplete).toHaveBeenCalled();
    });
  });

  it("syncs privacy values when config loads asynchronously before user interaction", () => {
    (useSettingsStore as any).mockReturnValue({
      config: null,
      updateConfig: mockUpdateConfig,
    });

    const { rerender } = render(
      <PrivacyFeatureModal
        unacknowledgedServices={[feedbackService]}
        onComplete={vi.fn()}
      />,
    );

    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");

    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        feedback_enabled: false,
        feedback_metadata_mode: "none",
        acknowledged_privacy_services: {},
      },
      updateConfig: mockUpdateConfig,
    });

    rerender(
      <PrivacyFeatureModal
        unacknowledgedServices={[feedbackService]}
        onComplete={vi.fn()}
      />,
    );

    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("none");
  });

  it("renders Account & Cloud Sync setup controls on upgrade when cloud_backups/mundus_account are unacknowledged", async () => {
    const accountService = PRIVACY_SERVICES.find(
      (s) => s.id === "mundus_account",
    )!;
    const cloudBackupsService = PRIVACY_SERVICES.find(
      (s) => s.id === "cloud_backups",
    )!;
    const mockSignIn = vi.fn().mockResolvedValue(null);
    const mockSetupEncryption = vi
      .fn()
      .mockResolvedValue("mundus-key-v1:upgradekey");

    const mockUpsertDestination = vi.fn().mockResolvedValue([
      {
        id: "az-1",
        name: "Azure Storage Account",
        provider: "azure",
        enabled: true,
        sync_enabled: true,
      },
    ]);
    useAccountStore.setState({
      session: null,
      isSigningIn: false,
      signIn: mockSignIn,
      cancelAuth: vi.fn().mockResolvedValue(undefined),
    });
    useBackupStore.setState({
      destinations: [],
      setupEncryption: mockSetupEncryption,
      upsertDestination: mockUpsertDestination,
      removeDestination: vi.fn().mockResolvedValue([]),
      testDestination: vi.fn().mockResolvedValue(undefined),
      authenticateDestination: vi.fn().mockResolvedValue(undefined),
      disconnectDestination: vi.fn().mockResolvedValue(undefined),
    });
    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        cloud_backups_enabled: true,
        backup_include_saved_variables: true,
        backup_include_addon_list: true,
        backup_include_profiles: true,
        backup_include_preferences: true,
        backup_include_social_identity: false,
        acknowledged_privacy_services: {},
      },
      updateConfig: mockUpdateConfig,
      fetchConfig: vi.fn().mockResolvedValue(undefined),
    });

    const handleComplete = vi.fn();
    render(
      <PrivacyFeatureModal
        unacknowledgedServices={[accountService, cloudBackupsService]}
        onComplete={handleComplete}
      />,
    );

    expect(
      screen.getByText("Account & Cloud Sync Setup (Optional)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sign in with Google")).toBeInTheDocument();
    expect(screen.getByText("Sign in with GitLab")).toBeInTheDocument();
    expect(
      screen.getByText("What to Sync in Your Cloud Backup"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Password-Protect Cloud Sync Backups (Optional)"),
    ).toBeInTheDocument();

    // Per-item ? guide buttons are rendered across privacy toggles and sync options
    expect(
      screen.getAllByTitle("Open guide for this topic").length,
    ).toBeGreaterThanOrEqual(8);

    fireEvent.click(screen.getByText("Sign in with Google"));
    expect(mockSignIn).toHaveBeenCalledWith("google");

    // Set a backup password and verify Download button renders for recovery key
    fireEvent.change(
      screen.getByPlaceholderText("Backup password (min 8 chars)"),
      { target: { value: "strong-eso-password" } },
    );
    fireEvent.change(screen.getByPlaceholderText("Confirm password"), {
      target: { value: "strong-eso-password" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /enable password lock/i }),
    );
    await waitFor(() => {
      expect(mockSetupEncryption).toHaveBeenCalledWith("strong-eso-password");
      expect(screen.getByText("mundus-key-v1:upgradekey")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /download/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /download/i }));
    await waitFor(() => {
      expect(downloadRecoveryKey).toHaveBeenCalledWith(
        "mundus-key-v1:upgradekey",
        undefined,
      );
    });

    // Add a cloud destination using unified provider selector (e.g. Azure Storage Account)
    fireEvent.click(
      screen.getByRole("button", { name: /add cloud destination/i }),
    );
    fireEvent.change(screen.getByLabelText("Destination Storage Provider"), {
      target: { value: "azure" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add destination/i }));
    await waitFor(() => {
      expect(mockUpsertDestination).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "azure",
          enabled: true,
          sync_enabled: true,
        }),
      );
    });

    fireEvent.click(
      screen.getByLabelText(/mundus social identity/i),
    );

    fireEvent.click(
      screen.getByRole("button", { name: /save & open account settings/i }),
    );

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          backup_include_saved_variables: true,
          backup_include_addon_list: true,
          backup_include_profiles: true,
          backup_include_preferences: true,
          backup_include_social_identity: true,
          acknowledged_privacy_services: expect.objectContaining({
            mundus_account: true,
            cloud_backups: true,
          }),
        }),
      );
      expect(handleComplete).toHaveBeenCalled();
      expect(window.location.hash).toBe("#/settings/account");
    });
  });
});
