import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { CloudDestinationsSettings } from "./CloudDestinationsSettings";
import { useAccountStore } from "../../../stores/accountStore";
import { useSettingsStore } from "../../../stores/settingsStore";
import { useBackupStore } from "../../../stores/backupStore";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: any) => {
      if (typeof defaultOrOpts === "string") return defaultOrOpts;
      if (defaultOrOpts && typeof defaultOrOpts === "object") {
        return defaultOrOpts.defaultValue || key;
      }
      return key;
    },
  }),
}));

vi.mock("../../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

describe("CloudDestinationsSettings", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);
  const mockFetchDestinations = vi.fn().mockResolvedValue([]);
  const mockUpsertDestination = vi.fn().mockResolvedValue([]);
  const mockRemoveDestination = vi.fn().mockResolvedValue([]);
  const mockTestDestination = vi.fn().mockResolvedValue(undefined);
  const mockAuthenticateDestination = vi.fn().mockResolvedValue(undefined);
  const mockDisconnectDestination = vi.fn().mockResolvedValue(undefined);
  const mockOpenDestinationLocation = vi.fn().mockResolvedValue(undefined);
  const mockSyncDestination = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        mundus_account_enabled: true,
        cloud_backups_enabled: true,
        auto_sync_enabled: true,
        backup_path: "",
      } as any,
      updateConfig: mockUpdateConfig,
      fetchConfig: mockFetchConfig,
      selectBackupDirectory: vi.fn().mockResolvedValue(undefined),
    });

    useAccountStore.setState({
      session: null,
      isLoading: false,
      isSigningIn: false,
      linkingProvider: null,
      fetchStatus: vi.fn().mockResolvedValue(null),
      signIn: vi.fn().mockResolvedValue(null),
      linkProvider: vi.fn().mockResolvedValue(null),
    });

    useBackupStore.setState({
      syncStatus: null,
      destinations: [],
      isSyncing: false,
      fetchSyncStatus: vi.fn().mockResolvedValue(null),
      fetchDestinations: mockFetchDestinations,
      upsertDestination: mockUpsertDestination,
      removeDestination: mockRemoveDestination,
      testDestination: mockTestDestination,
      authenticateDestination: mockAuthenticateDestination,
      disconnectDestination: mockDisconnectDestination,
      openDestinationLocation: mockOpenDestinationLocation,
      syncNow: vi.fn().mockResolvedValue(undefined),
      syncDestination: mockSyncDestination,
    });
  });

  it("renders uniform Disconnect button for both Google Drive and OneDrive whether account-linked or standalone", async () => {
    useAccountStore.setState({
      session: {
        user_id: "u-1",
        email: "hero@example.com",
        linked_providers: [
          {
            provider: "google",
            account_id: "g-1",
            has_drive_scope: true,
            scopes: ["https://www.googleapis.com/auth/drive.file"],
          },
          {
            provider: "microsoft",
            account_id: "ms-1",
            has_onedrive_scope: true,
            scopes: ["Files.ReadWrite"],
          },
        ],
      } as any,
    });

    useBackupStore.setState({
      destinations: [
        {
          id: "dest-gd-acct",
          name: "Account Google Drive",
          provider: "gdrive",
          enabled: true,
          sync_enabled: true,
          use_account: true,
        },
        {
          id: "dest-od-acct",
          name: "Account OneDrive",
          provider: "onedrive",
          enabled: true,
          sync_enabled: true,
          use_account: true,
        },
        {
          id: "dest-dbx-oauth",
          name: "Standalone Dropbox",
          provider: "dropbox",
          enabled: true,
          sync_enabled: false,
          oauth_token: '{"access_token":"dbx"}',
        },
      ] as any,
    });

    render(<CloudDestinationsSettings />);

    const gdCard = screen.getByTestId("cloud-dest-card-dest-gd-acct");
    const odCard = screen.getByTestId("cloud-dest-card-dest-od-acct");
    const dbxCard = screen.getByTestId("cloud-dest-card-dest-dbx-oauth");

    expect(
      within(gdCard).getByText("Connected via Mundus Account (hero@example.com)"),
    ).toBeInTheDocument();
    expect(
      within(odCard).getByText("Connected via Mundus Account (hero@example.com)"),
    ).toBeInTheDocument();

    const gdDisconnect = within(gdCard).getByRole("button", {
      name: /^disconnect$/i,
    });
    const odDisconnect = within(odCard).getByRole("button", {
      name: /^disconnect$/i,
    });
    const dbxDisconnect = within(dbxCard).getByRole("button", {
      name: /^disconnect$/i,
    });

    fireEvent.click(gdDisconnect);
    await waitFor(() => {
      expect(mockDisconnectDestination).toHaveBeenCalledWith("dest-gd-acct");
    });

    fireEvent.click(odDisconnect);
    await waitFor(() => {
      expect(mockDisconnectDestination).toHaveBeenCalledWith("dest-od-acct");
    });

    fireEvent.click(dbxDisconnect);
    await waitFor(() => {
      expect(mockDisconnectDestination).toHaveBeenCalledWith("dest-dbx-oauth");
    });
  });

  it("does not show Disconnect on credential-only providers (S3/Azure) or unauthenticated OAuth destinations", () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-od-unauth",
          name: "Unauth OneDrive",
          provider: "onedrive",
          enabled: true,
          sync_enabled: true,
          use_account: false,
        },
        {
          id: "dest-s3",
          name: "Backblaze B2",
          provider: "s3",
          enabled: true,
          sync_enabled: true,
          s3_config: { bucket: "eso-backups" },
        },
      ] as any,
    });

    render(<CloudDestinationsSettings />);

    const odCard = screen.getByTestId("cloud-dest-card-dest-od-unauth");
    expect(
      within(odCard).queryByRole("button", { name: /disconnect/i }),
    ).not.toBeInTheDocument();
    expect(
      within(odCard).getByRole("button", { name: /connect onedrive/i }),
    ).toBeInTheDocument();

    const s3Card = screen.getByTestId("cloud-dest-card-dest-s3");
    expect(
      within(s3Card).queryByRole("button", { name: /disconnect/i }),
    ).not.toBeInTheDocument();
    expect(within(s3Card).getByText("eso-backups")).toBeInTheDocument();
  });

  it("supports configuring Azure Storage via Add Destination modal", async () => {
    render(<CloudDestinationsSettings />);

    fireEvent.click(screen.getByRole("button", { name: /add destination/i }));
    const providerSelect = await screen.findByLabelText(
      "Destination Storage Provider",
    );
    fireEvent.change(providerSelect, { target: { value: "azure" } });

    fireEvent.change(screen.getByPlaceholderText("Azure Storage"), {
      target: { value: "My Azure Vault" },
    });
    const authModeSelect = screen.getByLabelText("Azure Authentication Mode");
    fireEvent.change(authModeSelect, { target: { value: "sas_token" } });
    fireEvent.change(screen.getByPlaceholderText("myesobackups"), {
      target: { value: "esoacct" },
    });
    fireEvent.change(screen.getByPlaceholderText(/sv=2023-01-03/), {
      target: { value: "sv=2024&sig=abc" },
    });

    fireEvent.click(screen.getByRole("button", { name: /^test connection$/i }));
    await waitFor(() => {
      expect(mockTestDestination).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "azure",
          name: "My Azure Vault",
          azure_config: expect.objectContaining({
            account_name: "esoacct",
            auth_mode: "sas_token",
            sas_token: "sv=2024&sig=abc",
          }),
        }),
      );
    });

    fireEvent.submit(
      screen
        .getByRole("button", { name: /^add destination$/i })
        .closest("form")!,
    );
    await waitFor(() => {
      expect(mockUpsertDestination).toHaveBeenCalled();
    });
  });

  it("supports per-destination Sync Now and Remove actions", async () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dest-od",
          name: "Work OneDrive",
          provider: "onedrive",
          enabled: true,
          sync_enabled: true,
          prefix: "MundusBackups",
          use_account: true,
        },
        {
          id: "dest-dbx",
          name: "Dropbox Vault",
          provider: "dropbox",
          enabled: true,
          sync_enabled: false,
          prefix: "MundusBackups",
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
            remote_revision: 4,
          },
        ],
      } as any,
    });

    render(<CloudDestinationsSettings />);

    const odCard = screen.getByTestId("cloud-dest-card-dest-od");
    fireEvent.click(within(odCard).getByText("Sync Now"));
    expect(mockSyncDestination).toHaveBeenCalledWith("dest-od", "auto");

    const dbxCard = screen.getByTestId("cloud-dest-card-dest-dbx");
    fireEvent.click(within(dbxCard).getByText("Remove"));
    await waitFor(() => {
      expect(mockRemoveDestination).toHaveBeenCalledWith("dest-dbx");
    });
  });
});
