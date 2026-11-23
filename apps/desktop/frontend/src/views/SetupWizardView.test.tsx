import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SetupWizardView } from "./SetupWizardView";
import { useSettingsStore } from "../stores/settingsStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { useSocialStore } from "../stores/socialStore";
import { PRIVACY_SERVICES } from "../privacy/registry";
import "../i18n/config";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetVersion: vi.fn().mockResolvedValue("0.73.0"),
}));

vi.mock("../components/AutoDetectModal", () => ({
  AutoDetectModal: () => null,
}));

vi.mock("../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

describe("SetupWizardView (3-step wizard)", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const mockAddContext = vi.fn().mockResolvedValue(undefined);
  const mockSwitchContext = vi.fn().mockResolvedValue(undefined);
  const mockSelectDirectory = vi.fn().mockResolvedValue("C:\\ESO\\AddOns");
  const mockFetchSyncStatus = vi.fn().mockResolvedValue(null);
  const mockSyncNow = vi.fn().mockResolvedValue(undefined);
  const mockUnlockEncryption = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: false,
        cloud_backups_enabled: true,
        backup_include_saved_variables: true,
        backup_include_addon_list: true,
        backup_include_profiles: true,
        backup_include_preferences: true,
        backup_include_social_identity: false,
      } as any,
      updateConfig: mockUpdateConfig,
      fetchConfig: vi.fn().mockResolvedValue(undefined),
      addContext: mockAddContext,
      switchContext: mockSwitchContext,
      selectDirectory: mockSelectDirectory,
    });

    useAccountStore.setState({
      session: null,
      isSigningIn: false,
      signIn: vi.fn().mockResolvedValue(null),
      cancelAuth: vi.fn().mockResolvedValue(undefined),
    });

    useBackupStore.setState({
      syncStatus: null,
      destinations: [],
      isSyncing: false,
      fetchSyncStatus: mockFetchSyncStatus,
      upsertDestination: vi.fn().mockResolvedValue([]),
      removeDestination: vi.fn().mockResolvedValue([]),
      testDestination: vi.fn().mockResolvedValue(undefined),
      authenticateDestination: vi.fn().mockResolvedValue(undefined),
      disconnectDestination: vi.fn().mockResolvedValue(undefined),
      syncNow: mockSyncNow,
      setupEncryption: vi.fn().mockResolvedValue("mundus-key-v1:key"),
      unlockEncryption: mockUnlockEncryption,
    });

    useSocialStore.setState({
      registerProfile: vi.fn().mockResolvedValue({ handle: "db" }),
      importRecoveryKey: vi.fn().mockResolvedValue({ handle: "db" }),
      requestRecovery: vi.fn().mockResolvedValue(undefined),
      verifyRecovery: vi.fn().mockResolvedValue({ handle: "db" }),
    });
  });

  it("progresses through all 3 steps and persists config + all acknowledged privacy services", async () => {
    const onCompleted = vi.fn();
    render(<SetupWizardView onCompleted={onCompleted} />);

    // Step 1: Game Folders
    expect(screen.getByText("Configure Contexts")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /browse/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue("C:\\ESO\\AddOns")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /next: account & cloud sync/i }),
    );

    // Step 2: Account & Cloud Sync
    expect(
      screen.getByText("Account & Cloud Sync (Optional)"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /next: privacy preferences/i }),
    );

    // Step 3: Privacy & Network
    expect(
      screen.getByText("Privacy & Network Preferences"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /finish setup/i }));

    await waitFor(() => {
      expect(mockAddContext).toHaveBeenCalledWith("Live", "C:\\ESO\\AddOns");
      expect(mockSwitchContext).toHaveBeenCalledWith("Live");
      expect(mockUpdateConfig).toHaveBeenCalledTimes(1);
      expect(onCompleted).toHaveBeenCalledTimes(1);
    });

    const savedPatch = mockUpdateConfig.mock.calls[0][0];
    expect(savedPatch.setup_complete).toBe(true);
    expect(savedPatch.last_seen_app_version).toBe("0.73.0");
    for (const svc of PRIVACY_SERVICES) {
      expect(savedPatch.acknowledged_privacy_services[svc.id]).toBe(true);
    }
  });

  it("allows existing user to check cloud sync, unlock vault, and pull setup in Step 2", async () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        cloud_destinations: [
          {
            id: "od-1",
            name: "Work OneDrive",
            provider: "onedrive",
            enabled: true,
            sync_enabled: true,
          },
        ],
      } as any,
    });
    useBackupStore.setState({
      destinations: [
        {
          id: "od-1",
          name: "Work OneDrive",
          provider: "onedrive",
          enabled: true,
          sync_enabled: true,
        } as any,
      ],
      syncStatus: {
        state: "encrypted_locked",
        local_revision: 0,
        remote_revision: 4,
        remote_device_name: "Desktop-Main",
        cloud_provider: "onedrive",
        encrypted: true,
        vault_unlocked: false,
        included_sections: ["saved_variables", "profiles"],
      } as any,
    });

    render(<SetupWizardView />);

    fireEvent.click(screen.getByRole("button", { name: /browse/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue("C:\\ESO\\AddOns")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /next: account & cloud sync/i }),
    );

    // Switch to existing user restore mode
    fireEvent.click(
      screen.getByRole("button", {
        name: /i'm an existing user — restore setup/i,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /check cloud sync/i }));
    await waitFor(() => {
      expect(mockFetchSyncStatus).toHaveBeenCalled();
    });

    // Vault unlock form appears because state is encrypted_locked
    fireEvent.change(
      screen.getByPlaceholderText("Passphrase or mundus-key-v1:..."),
      { target: { value: "secret-pass" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /unlock vault/i }));

    await waitFor(() => {
      expect(mockUnlockEncryption).toHaveBeenCalledWith("secret-pass");
    });
  });

  it("shows non-trapping error banner and retry button if saving config fails", async () => {
    mockUpdateConfig.mockRejectedValueOnce(new Error("Disk read-only"));
    const onCompleted = vi.fn();

    render(<SetupWizardView onCompleted={onCompleted} />);

    fireEvent.click(screen.getByRole("button", { name: /browse/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue("C:\\ESO\\AddOns")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /next: account & cloud sync/i }));
    fireEvent.click(screen.getByRole("button", { name: /next: privacy preferences/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish setup/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Disk read-only");
    });
    expect(onCompleted).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /retry finish setup/i }),
    ).toBeInTheDocument();
  });
});
