import { describe, it, expect, vi, beforeEach } from "vitest";
import { useBackupStore } from "./backupStore";
import * as AppRPC from "../../wailsjs/go/main/App";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetBackups: vi.fn(),
  GetSyncStatus: vi.fn(),
  GetCloudDestinations: vi.fn(),
  UpsertCloudDestination: vi.fn(),
  RemoveCloudDestination: vi.fn(),
  TestCloudDestination: vi.fn(),
  AuthenticateCloudDestination: vi.fn(),
  DisconnectCloudDestination: vi.fn(),
  OpenDestinationLocation: vi.fn(),
  QueueCreateBackup: vi.fn(),
  QueueCreateBackupToDestinations: vi.fn(),
  QueueUploadBackupToDestinations: vi.fn(),
  QueueRestoreBackup: vi.fn(),
  QueueDeleteBackup: vi.fn(),
  QueueDeleteBackupFromDestinations: vi.fn(),
  QueueSyncNow: vi.fn(),
  QueueSyncDestination: vi.fn(),
  OpenBackupFolder: vi.fn(),
  DisconnectGDrive: vi.fn(),
  SetupBackupEncryption: vi.fn(),
  DisableBackupEncryption: vi.fn(),
  UnlockBackupEncryption: vi.fn(),
}));

describe("useBackupStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBackupStore.setState({
      isCreateModalOpen: false,
      createModalDefaultName: "",
      isOperating: false,
      error: null,
    });
  });

  it("opens and closes CreateBackupModal state", () => {
    useBackupStore.getState().openCreateBackupModal("custom-name");
    expect(useBackupStore.getState().isCreateModalOpen).toBe(true);
    expect(useBackupStore.getState().createModalDefaultName).toBe("custom-name");

    useBackupStore.getState().closeCreateBackupModal();
    expect(useBackupStore.getState().isCreateModalOpen).toBe(false);
    expect(useBackupStore.getState().createModalDefaultName).toBe("");
  });

  it("calls QueueCreateBackupToDestinations and re-throws on failure", async () => {
    vi.mocked(AppRPC.QueueCreateBackupToDestinations).mockResolvedValueOnce(
      undefined,
    );

    await useBackupStore
      .getState()
      .createBackupToDestinations("my-backup", ["local", "dest-1"]);
    expect(AppRPC.QueueCreateBackupToDestinations).toHaveBeenCalledWith(
      "my-backup",
      ["local", "dest-1"],
    );

    vi.mocked(AppRPC.QueueCreateBackupToDestinations).mockRejectedValueOnce(
      new Error("service opted out"),
    );

    await expect(
      useBackupStore
        .getState()
        .createBackupToDestinations("fail-backup", ["local", "dest-1"]),
    ).rejects.toThrow("service opted out");
    expect(useBackupStore.getState().error).toBe("service opted out");
    expect(useBackupStore.getState().isOperating).toBe(false);
  });
});
