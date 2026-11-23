import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { CreateBackupModal } from "./CreateBackupModal";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import "../../i18n/config";

describe("CreateBackupModal", () => {
  const mockCreateBackupToDestinations = vi.fn();
  const mockClose = vi.fn();
  const mockFetchDestinations = vi.fn().mockResolvedValue([]);
  const mockFetchSyncStatus = vi.fn().mockResolvedValue(null);

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateBackupToDestinations.mockResolvedValue(undefined);

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_backups_enabled: true,
        cloud_provider: "local",
      } as any,
    });

    useBackupStore.setState({
      isCreateModalOpen: true,
      createModalDefaultName: "",
      destinations: [],
      syncStatus: null,
      isOperating: false,
      closeCreateBackupModal: mockClose,
      fetchDestinations: mockFetchDestinations,
      fetchSyncStatus: mockFetchSyncStatus,
      createBackupToDestinations: mockCreateBackupToDestinations,
    });
  });

  it("renders local-only confirmation when no cloud destinations are configured", async () => {
    render(<CreateBackupModal />);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Local Storage")).toBeInTheDocument();
    expect(
      screen.getByText(/This backup will be saved to Local Storage/i),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText("Auto-generated timestamped filename"),
      { target: { value: "pre-raid" } },
    );
    fireEvent.submit(
      screen
        .getByPlaceholderText("Auto-generated timestamped filename")
        .closest("form")!,
    );

    await waitFor(() => {
      expect(mockCreateBackupToDestinations).toHaveBeenCalledWith("pre-raid", [
        "local",
      ]);
      expect(mockClose).toHaveBeenCalled();
    });
  });

  it("renders multi-remote checkboxes and supports Local Only toggle", async () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-gd",
          name: "Personal Drive",
          provider: "gdrive",
          enabled: true,
        },
        {
          id: "dest-od",
          name: "Work OneDrive",
          provider: "onedrive",
          enabled: true,
        },
      ] as any,
    });

    render(<CreateBackupModal />);
    expect(await screen.findByText("Personal Drive")).toBeInTheDocument();
    expect(screen.getByText("Work OneDrive")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Local Only" }));
    fireEvent.submit(
      screen
        .getByPlaceholderText("Auto-generated timestamped filename")
        .closest("form")!,
    );

    await waitFor(() => {
      expect(mockCreateBackupToDestinations).toHaveBeenCalledWith("", [
        "local",
      ]);
    });
  });

  it("disables remote checkboxes when cloud_backups privacy is disabled", async () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_backups_enabled: false,
      } as any,
    });
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-gd",
          name: "Personal Drive",
          provider: "gdrive",
          enabled: true,
        },
      ] as any,
    });

    render(<CreateBackupModal />);
    expect(
      await screen.findByText(/Remote uploads are disabled by Privacy Settings/i),
    ).toBeInTheDocument();

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[1]).toBeDisabled();
    expect(checkboxes[1]).not.toBeChecked();

    fireEvent.submit(
      screen
        .getByPlaceholderText("Auto-generated timestamped filename")
        .closest("form")!,
    );

    await waitFor(() => {
      expect(mockCreateBackupToDestinations).toHaveBeenCalledWith("", [
        "local",
      ]);
    });
  });

  it("disables remote checkboxes when encryption vault is locked", async () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-gd",
          name: "Personal Drive",
          provider: "gdrive",
          enabled: true,
        },
      ] as any,
      syncStatus: {
        state: "encrypted_locked",
      } as any,
    });

    render(<CreateBackupModal />);
    expect(
      await screen.findByText(/Zero-Knowledge Cloud Vault is locked/i),
    ).toBeInTheDocument();

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[1]).toBeDisabled();
    expect(checkboxes[1]).not.toBeChecked();
  });

  it("keeps modal open and shows inline error when queueing fails", async () => {
    mockCreateBackupToDestinations.mockRejectedValueOnce(
      new Error("privacy opt-out blocked"),
    );

    render(<CreateBackupModal />);
    fireEvent.submit(
      screen
        .getByPlaceholderText("Auto-generated timestamped filename")
        .closest("form")!,
    );

    expect(
      await screen.findByText("privacy opt-out blocked"),
    ).toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();
  });
});
