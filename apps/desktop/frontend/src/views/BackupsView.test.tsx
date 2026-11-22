import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { BackupsView } from "./BackupsView";
import { useSettingsStore } from "../stores/settingsStore";
import { useBackupStore } from "../stores/backupStore";
import { useOnboardingStore } from "../onboarding/useOnboardingStore";
import "../i18n/config";

vi.mock("driver.js", () => {
  return {
    driver: vi.fn().mockReturnValue({
      drive: vi.fn(),
      destroy: vi.fn(),
    }),
  };
});

describe("BackupsView", () => {
  const mockFetchBackups = vi.fn();
  const mockFetchSyncStatus = vi.fn().mockResolvedValue(null);
  const mockFetchDestinations = vi.fn().mockResolvedValue([]);
  const mockSyncNow = vi.fn().mockResolvedValue(undefined);
  const mockCreateBackup = vi.fn().mockResolvedValue(undefined);
  const mockCreateBackupToDestinations = vi.fn().mockResolvedValue(undefined);
  const mockUploadBackupToDestinations = vi.fn().mockResolvedValue(undefined);
  const mockDeleteBackupFromDestinations = vi.fn().mockResolvedValue(undefined);
  const mockOpenBackupFolder = vi.fn().mockResolvedValue(undefined);
  const mockOpenDestinationLocation = vi.fn().mockResolvedValue(undefined);
  const mockUnlockEncryption = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_backups_enabled: true,
        cloud_provider: "local",
        cloud_backup_prefix: "ESO_Backups",
        widget_layouts: {},
      } as any,
      updateConfig: vi.fn().mockResolvedValue(undefined),
    });

    useBackupStore.setState({
      backups: [
        {
          filename: "SavedVariables-2026-11-14.zip",
          created_at: 1731580800,
          size: 2048576,
          location: "both",
          encrypted: true,
        } as any,
      ],
      syncStatus: null,
      destinations: [],
      isLoading: false,
      isOperating: false,
      isSyncing: false,
      fetchBackups: mockFetchBackups,
      fetchSyncStatus: mockFetchSyncStatus,
      fetchDestinations: mockFetchDestinations,
      syncNow: mockSyncNow,
      createBackup: mockCreateBackup,
      createBackupToDestinations: mockCreateBackupToDestinations,
      uploadBackupToDestinations: mockUploadBackupToDestinations,
      deleteBackupFromDestinations: mockDeleteBackupFromDestinations,
      openBackupFolder: mockOpenBackupFolder,
      openDestinationLocation: mockOpenDestinationLocation,
      unlockEncryption: mockUnlockEncryption,
    });
  });

  it("renders Cloud Sync & Version History header and backup widgets", () => {
    render(<BackupsView />);

    expect(screen.getByText("Cloud Sync & Version History")).toBeInTheDocument();
    expect(screen.getByText("Cloud Sync Provider")).toBeInTheDocument();
    expect(screen.getByText(/Storage & Retention/)).toBeInTheDocument();
    expect(screen.getByText("Snapshot")).toBeInTheDocument();
    expect(screen.getByText("SavedVariables-2026-11-14.zip")).toBeInTheDocument();
    expect(screen.getByText("Encrypted")).toBeInTheDocument();
    expect(mockFetchSyncStatus).toHaveBeenCalled();
  });

  it("toggles widget customizer drawer when Customize button is clicked", () => {
    render(<BackupsView />);

    const customizeBtn = screen.getByText("Customize");
    fireEvent.click(customizeBtn);

    expect(screen.getByText("Customize Visible Widgets")).toBeInTheDocument();
  });

  it("triggers backups spotlight tour when Tour button is clicked", () => {
    const triggerSpy = vi.spyOn(useOnboardingStore.getState(), "triggerFlow");

    render(<BackupsView />);

    const tourBtn = screen.getByText("Tour");
    fireEvent.click(tourBtn);

    expect(triggerSpy).toHaveBeenCalledWith("backups_tour");
  });

  it("renders conflict resolution banner and triggers Pull or Push", async () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_backups_enabled: true,
        cloud_provider: "gdrive",
        widget_layouts: {},
      } as any,
    });
    useBackupStore.setState({
      syncStatus: {
        state: "conflict",
        local_revision: 3,
        remote_revision: 5,
        remote_device_name: "Gaming-Laptop",
        cloud_provider: "gdrive",
        encrypted: false,
        vault_unlocked: false,
        included_sections: ["saved_variables"],
      } as any,
    });

    render(<BackupsView />);

    expect(screen.getByText("Cloud Sync Conflict Detected")).toBeInTheDocument();
    expect(screen.getByText(/Gaming-Laptop/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /pull cloud version/i }));
    expect(mockSyncNow).toHaveBeenCalledWith("pull");

    fireEvent.click(screen.getByRole("button", { name: /push local version/i }));
    expect(mockSyncNow).toHaveBeenCalledWith("push");
  });

  it("renders vault unlock banner when sync state is encrypted_locked", async () => {
    useBackupStore.setState({
      syncStatus: {
        state: "encrypted_locked",
        local_revision: 0,
        remote_revision: 2,
        cloud_provider: "gdrive",
        encrypted: true,
        vault_unlocked: false,
        included_sections: [],
      } as any,
    });

    render(<BackupsView />);

    expect(
      screen.getByText("Zero-Knowledge Cloud Vault Locked"),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText("Passphrase or mundus-key-v1:..."),
      { target: { value: "my-secret-passphrase" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /unlock vault/i }));

    await waitFor(() => {
      expect(mockUnlockEncryption).toHaveBeenCalledWith("my-secret-passphrase");
    });
  });

  it("displays privacy opt-out notice when cloud_backups is disabled while keeping local checkpoints", () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_backups_enabled: false,
        cloud_provider: "gdrive",
        widget_layouts: {},
      } as any,
    });

    render(<BackupsView />);

    expect(
      screen.getByText("Remote Cloud Sync is Paused by Privacy Settings"),
    ).toBeInTheDocument();
    expect(screen.getByText("Create Checkpoint")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^sync now$/i }),
    ).not.toBeInTheDocument();
  });

  it("opens destination picker on Create Checkpoint when multiple destinations are configured", async () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-od",
          name: "Work OneDrive",
          provider: "onedrive",
          enabled: true,
          sync_enabled: true,
        },
        {
          id: "dest-az",
          name: "Azure Vault",
          provider: "azure",
          enabled: true,
          sync_enabled: false,
        },
      ] as any,
      syncStatus: {
        state: "synced",
        destinations: [
          {
            destination_id: "dest-od",
            destination_name: "Work OneDrive",
            provider: "onedrive",
            state: "synced",
          },
        ],
      } as any,
    });

    render(<BackupsView />);
    expect(screen.getByText("2 Cloud Destinations")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /create checkpoint/i }));

    expect(
      await screen.findByText("Create Backup Checkpoint"),
    ).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Work OneDrive")).toBeInTheDocument();
    expect(within(dialog).getByText("Azure Vault")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Local Only" }));
    fireEvent.submit(
      within(dialog)
        .getByPlaceholderText("Auto-generated timestamped filename")
        .closest("form")!,
    );

    await waitFor(() => {
      expect(mockCreateBackupToDestinations).toHaveBeenCalledWith("", ["local"]);
    });
  });
});
