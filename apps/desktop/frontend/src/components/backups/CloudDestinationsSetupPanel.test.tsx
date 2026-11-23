import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { CloudDestinationsSetupPanel } from "./CloudDestinationsSetupPanel";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAccountStore } from "../../stores/accountStore";
import { useBackupStore } from "../../stores/backupStore";
import { CLOUD_PROVIDERS } from "../../utils/cloudDestinations";
import "../../i18n/config";

describe("CloudDestinationsSetupPanel", () => {
  const mockUpsert = vi.fn().mockResolvedValue([]);
  const mockRemove = vi.fn().mockResolvedValue([]);
  const mockTest = vi.fn().mockResolvedValue(undefined);
  const mockAuthenticate = vi.fn().mockResolvedValue(undefined);
  const mockDisconnect = vi.fn().mockResolvedValue(undefined);
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: false,
        cloud_backups_enabled: true,
        mundus_account_enabled: true,
      } as any,
      fetchConfig: mockFetchConfig,
      updateConfig: vi.fn().mockResolvedValue(undefined),
    });

    useAccountStore.setState({
      session: null,
      isSigningIn: false,
      linkingProvider: null,
      signIn: vi.fn().mockResolvedValue(null),
      linkProvider: vi.fn().mockResolvedValue(null),
    });

    useBackupStore.setState({
      destinations: [],
      syncStatus: null,
      isSyncing: false,
      upsertDestination: mockUpsert,
      removeDestination: mockRemove,
      testDestination: mockTest,
      authenticateDestination: mockAuthenticate,
      disconnectDestination: mockDisconnect,
    });
  });

  it("exposes all 5 storage providers uniformly in the inline destination form and submits valid payloads", async () => {
    render(<CloudDestinationsSetupPanel isAccountEnabled={true} />);

    fireEvent.click(
      screen.getByRole("button", { name: /add cloud destination/i }),
    );

    const select = screen.getByLabelText("Destination Storage Provider");
    const optionValues = Array.from(select.querySelectorAll("option")).map(
      (opt) => (opt as HTMLOptionElement).value,
    );
    expect(optionValues).toEqual(CLOUD_PROVIDERS.map((p) => p.id));

    fireEvent.change(select, { target: { value: "dropbox" } });
    fireEvent.change(
      screen.getByPlaceholderText(
        /Optional custom Dropbox App Key for PKCE OAuth/i,
      ),
      { target: { value: "dbx-custom-key" } },
    );

    fireEvent.click(screen.getByRole("button", { name: /add destination/i }));

    await waitFor(() => {
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "dropbox",
          client_id: "dbx-custom-key",
          use_account: false,
          enabled: true,
          sync_enabled: true,
        }),
      );
    });
  });

  it("renders uniform Connect and Disconnect actions for configured OAuth destinations", async () => {
    useBackupStore.setState({
      destinations: [
        {
          id: "dbx-1",
          name: "Personal Dropbox",
          provider: "dropbox",
          enabled: true,
          sync_enabled: true,
          use_account: false,
          oauth_token: '{"access_token":"tok"}',
        } as any,
      ],
    });

    render(<CloudDestinationsSetupPanel isAccountEnabled={true} />);

    expect(screen.getByText("Personal Dropbox")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /re-authenticate dropbox/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^disconnect$/i }));
    await waitFor(() => {
      expect(mockDisconnect).toHaveBeenCalledWith("dbx-1");
    });
  });
});
