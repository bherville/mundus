import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { AccountCloudSettings } from "./AccountCloudSettings";
import { useAccountStore } from "../../stores/accountStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useBackupStore } from "../../stores/backupStore";
import { useSocialStore } from "../../stores/socialStore";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: any) => {
      if (typeof defaultOrOpts === "string") return defaultOrOpts;
      if (defaultOrOpts && typeof defaultOrOpts === "object") {
        let out = defaultOrOpts.defaultValue || key;
        if (defaultOrOpts.handle)
          out = out.replace("{{handle}}", defaultOrOpts.handle);
        if (defaultOrOpts.provider)
          out = out.replace("{{provider}}", defaultOrOpts.provider);
        return out;
      }
      return key;
    },
  }),
}));

vi.mock("../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

const mockGetAccountPreferences = vi.fn().mockResolvedValue({
  timezone: "Europe/Berlin",
  time_format: "24h",
  preferences: { vendors: { timezone: "Europe/Berlin", timeFormat: "24h" } },
  updated_at: 1763900000000,
});
const mockUpdateAccountPreferences = vi
  .fn()
  .mockImplementation(async (tz: string, tf: string) => ({
    timezone: tz,
    time_format: tf,
    preferences: { vendors: { timezone: tz, timeFormat: tf } },
    updated_at: 1763900000123,
  }));

vi.mock("../../../wailsjs/go/main/App", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../wailsjs/go/main/App")>();
  return {
    ...actual,
    GetAccountPreferences: (...args: unknown[]) =>
      mockGetAccountPreferences(...args),
    UpdateAccountPreferences: (...args: unknown[]) =>
      mockUpdateAccountPreferences(...args),
  };
});

describe("AccountCloudSettings", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);
  const mockExportKey = vi.fn().mockResolvedValue("mundus-key-v1:testexport");
  const mockRotateKey = vi.fn().mockResolvedValue("mundus-key-v1:rotated99");
  const mockLogoutProfile = vi.fn().mockResolvedValue(undefined);
  const mockSetupEncryption = vi
    .fn()
    .mockResolvedValue("mundus-key-v1:vaultkey");
  const mockDisableEncryption = vi.fn().mockResolvedValue(undefined);
  const mockUnlockEncryption = vi.fn().mockResolvedValue(undefined);
  const mockDisconnectGDrive = vi.fn().mockResolvedValue(undefined);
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
        cloud_provider: "gdrive",
        auto_sync_enabled: true,
        sync_retention_count: 15,
        backup_include_saved_variables: true,
        backup_include_addon_list: true,
        backup_include_profiles: true,
        backup_include_preferences: true,
        backup_include_social_identity: false,
        backup_encryption_enabled: false,
        gdrive_token: "",
        s3_config: {} as any,
      } as any,
      updateConfig: mockUpdateConfig,
      fetchConfig: mockFetchConfig,
      selectBackupDirectory: vi.fn().mockResolvedValue(undefined),
      authenticateGoogleDrive: vi.fn().mockResolvedValue(undefined),
    });

    useAccountStore.setState({
      session: null,
      isLoading: false,
      isSigningIn: false,
      linkingProvider: null,
      unlinkingProvider: null,
      isLinkingLegacy: false,
      error: null,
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
      fetchDestinations: mockFetchDestinations,
      upsertDestination: mockUpsertDestination,
      removeDestination: mockRemoveDestination,
      testDestination: mockTestDestination,
      authenticateDestination: mockAuthenticateDestination,
      disconnectDestination: mockDisconnectDestination,
      openDestinationLocation: mockOpenDestinationLocation,
      syncNow: vi.fn().mockResolvedValue(undefined),
      syncDestination: mockSyncDestination,
      disconnectGDrive: mockDisconnectGDrive,
      setupEncryption: mockSetupEncryption,
      disableEncryption: mockDisableEncryption,
      unlockEncryption: mockUnlockEncryption,
    });

    useSocialStore.setState({
      updateProfile: vi.fn().mockResolvedValue({}),
      requestEmailVerification: vi.fn().mockResolvedValue(undefined),
      confirmEmailVerification: vi.fn().mockResolvedValue(undefined),
      exportRecoveryKey: mockExportKey,
      rotateRecoveryKey: mockRotateKey,
      logoutProfile: mockLogoutProfile,
    });
  });

  it("renders unified Account, Data Sync Toggles, and Encryption sections", () => {
    render(<AccountCloudSettings />);

    expect(screen.getByText("Account & Cloud Sync")).toBeInTheDocument();
    expect(screen.getByText("Sign in with Google")).toBeInTheDocument();
    expect(screen.getByText("Sign in with GitLab")).toBeInTheDocument();
    expect(screen.getByText("Sign in with Microsoft")).toBeInTheDocument();
    expect(
      screen.getByText("SavedVariables (.lua Addon Settings & Game Data)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Installed Addons Manifest")).toBeInTheDocument();
    expect(
      screen.getByText("Loadout Profiles & Character Assignments"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("App Preferences, Vendor Watchlist & Followed Authors"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Mundus Social Identity (@handle & login key — password protection recommended)",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Password-Protect Cloud Sync Backups (Zero-Knowledge AES-256)",
      ),
    ).toBeInTheDocument();
  });

  it("toggles Cloud Sync categories via updateConfig", () => {
    render(<AccountCloudSettings />);

    // Social identity toggle defaults false; find all switches: autoSync (0), SV (1), addons (2), profiles (3), prefs (4), identity (5)
    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBeGreaterThanOrEqual(6);

    fireEvent.click(switches[5]);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      backup_include_social_identity: true,
    });

    fireEvent.click(switches[1]);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      backup_include_saved_variables: false,
    });
  });

  it("handles @handle key export, master key rotation, and device unlink", async () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        social_handle: "dragonborn",
        social_display_name: "The Dragonborn",
        social_email: "db@tamriel.org",
        social_email_verified: true,
      } as any,
    });

    render(<AccountCloudSettings />);

    fireEvent.click(
      screen.getByRole("button", { name: /export recovery key/i }),
    );
    await waitFor(() => {
      expect(mockExportKey).toHaveBeenCalled();
      expect(screen.getByText("mundus-key-v1:testexport")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /download/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /rotate key/i }));
    await waitFor(() => {
      expect(mockRotateKey).toHaveBeenCalled();
      expect(screen.getByText("mundus-key-v1:rotated99")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /unlink device/i }));
    await waitFor(() => {
      expect(mockLogoutProfile).toHaveBeenCalled();
    });
  });

  it("enables Zero-Knowledge Encryption and handles locked vault unlock", async () => {
    const { rerender } = render(<AccountCloudSettings />);

    fireEvent.change(
      screen.getByPlaceholderText("Enter strong sync passphrase..."),
      { target: { value: "super-strong-passphrase" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /enable zero-knowledge encryption/i }),
    );

    await waitFor(() => {
      expect(mockSetupEncryption).toHaveBeenCalledWith(
        "super-strong-passphrase",
      );
    });

    useBackupStore.setState({
      syncStatus: {
        state: "encrypted_locked",
      } as any,
    });

    rerender(<AccountCloudSettings />);
    fireEvent.change(
      screen.getByPlaceholderText("Enter Sync Passphrase or mundus-key-v1:..."),
      { target: { value: "mundus-key-v1:unlocksecret" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /unlock vault/i }));

    await waitFor(() => {
      expect(mockUnlockEncryption).toHaveBeenCalledWith(
        "mundus-key-v1:unlocksecret",
      );
    });
  });

  it("allows disconnecting standalone Google Drive", async () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        cloud_provider: "gdrive",
        gdrive_token: '{"access_token":"tok"}',
      } as any,
    });

    render(<AccountCloudSettings />);
    fireEvent.click(
      screen.getByRole("button", { name: /disconnect google drive/i }),
    );

    await waitFor(() => {
      expect(mockDisconnectGDrive).toHaveBeenCalled();
    });
  });

  it("renders PrivacyGate fallback when mundus_account is disabled and supports sign-in CTAs", () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        mundus_account_enabled: false,
      } as any,
    });

    const { rerender } = render(<AccountCloudSettings />);
    expect(
      screen.getByText("Mundus Account is disabled in Privacy Settings"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sign in with Google")).not.toBeInTheDocument();

    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        mundus_account_enabled: true,
      } as any,
    });
    rerender(<AccountCloudSettings />);

    fireEvent.click(screen.getByText("Sign in with Google"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("google");
    fireEvent.click(screen.getByText("Sign in with GitLab"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("gitlab");
  });

  it("renders legacy handle/gdrive link cards, enforces last-provider unlink guard, and supports auth cancellation", () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        mundus_account_enabled: true,
        cloud_provider: "gdrive",
        social_token: "legacy-tok",
        social_handle: "old_hero",
        gdrive_token: '{"access_token":"legacy"}',
      } as any,
    });

    useAccountStore.setState({
      session: {
        user_id: "u-1",
        auth_user_id: "ba-1",
        handle: "new_hero",
        display_name: "New Hero",
        email: "hero@example.com",
        email_verified: true,
        image: "",
        auth_method: "better_auth",
        linked_providers: [
          {
            provider: "gitlab",
            account_id: "gl-1",
            scopes: ["read_user"],
            linked_at: "",
          },
        ],
      } as any,
    });

    const { rerender } = render(<AccountCloudSettings />);
    expect(screen.getByText("@new_hero")).toBeInTheDocument();
    expect(screen.getByTestId("legacy-handle-link-card")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Link @old_hero"));
    expect(useAccountStore.getState().linkLegacyHandle).toHaveBeenCalled();

    const unlinkBtn = screen.getByText("Unlink").closest("button")!;
    expect(unlinkBtn).toBeDisabled();

    const gdriveBanner = screen.getByTestId("legacy-gdrive-link-card");
    fireEvent.click(within(gdriveBanner).getByText("Link Google"));
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith(
      "google",
    );

    // Cancel during linking & during sign-in
    useAccountStore.setState({ linkingProvider: "google" });
    rerender(<AccountCloudSettings />);
    fireEvent.click(screen.getByTestId("cancel-link-google-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(1);

    useAccountStore.setState({
      session: null,
      linkingProvider: null,
      isSigningIn: true,
    });
    rerender(<AccountCloudSettings />);
    fireEvent.click(screen.getByTestId("cancel-account-signin-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(2);
  });

  it("shows Drive scope prompt when Google lacks drive.file and Connected via Mundus Account when granted", () => {
    useAccountStore.setState({
      session: {
        user_id: "u-2",
        email: "hero@gmail.com",
        linked_providers: [
          {
            provider: "google",
            account_id: "g-1",
            scopes: ["email"],
            has_drive_scope: false,
            linked_at: "",
          },
        ],
      } as any,
    });

    const { rerender } = render(<AccountCloudSettings />);
    expect(
      screen.getByText("Drive Sync: Permission Needed"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText("Grant Drive Access"));
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith(
      "google",
    );

    useAccountStore.setState({
      session: {
        user_id: "u-2",
        email: "hero@gmail.com",
        linked_providers: [
          {
            provider: "google",
            account_id: "g-1",
            scopes: [
              "openid",
              "email",
              "https://www.googleapis.com/auth/drive.file",
            ],
            has_drive_scope: true,
            linked_at: "",
          },
        ],
      } as any,
    });

    rerender(<AccountCloudSettings />);
    expect(
      screen.getByText("Connected via Mundus Account (hero@gmail.com)"),
    ).toBeInTheDocument();
  });

  it("loads and updates synced web timezone and clock format when signed in", async () => {
    useAccountStore.setState({
      session: {
        user_id: "u-prefs",
        handle: "vestige",
        email: "vestige@example.com",
        linked_providers: [{ provider: "google", account_id: "g-1" }],
      } as any,
    });

    render(<AccountCloudSettings />);

    const tzSelect = (await screen.findByLabelText(
      "Display Timezone",
    )) as HTMLSelectElement;
    await waitFor(() => {
      expect(tzSelect.value).toBe("Europe/Berlin");
    });

    fireEvent.change(tzSelect, { target: { value: "America/Chicago" } });
    await waitFor(() => {
      expect(mockUpdateAccountPreferences).toHaveBeenCalledWith(
        "America/Chicago",
        "24h",
      );
    });

    mockUpdateAccountPreferences.mockRejectedValueOnce(
      new Error("network timeout"),
    );
    fireEvent.change(tzSelect, { target: { value: "Asia/Tokyo" } });
    await waitFor(() => {
      expect(tzSelect.value).toBe("America/Chicago");
    });
  });

  it("supports Microsoft sign-in and configuring multiple cloud destinations (OneDrive, Dropbox, Azure)", async () => {
    render(<AccountCloudSettings />);

    fireEvent.click(screen.getByText("Sign in with Microsoft"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("microsoft");

    // Open Add Destination modal and add an Azure Storage Account destination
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

  it("renders multiple destination cards and supports per-destination Test, Sync, and Remove", async () => {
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

    render(<AccountCloudSettings />);

    expect(screen.getByText("Work OneDrive")).toBeInTheDocument();
    expect(screen.getByText("Dropbox Vault")).toBeInTheDocument();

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
