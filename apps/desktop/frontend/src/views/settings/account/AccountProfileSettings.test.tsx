import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { AccountProfileSettings } from "./AccountProfileSettings";
import { useAccountStore } from "../../../stores/accountStore";
import { useSettingsStore } from "../../../stores/settingsStore";
import { useSocialStore } from "../../../stores/socialStore";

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

vi.mock("../../../components/help/HelpButton", () => ({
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

vi.mock("../../../../wailsjs/go/main/App", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../../wailsjs/go/main/App")>();
  return {
    ...actual,
    GetAccountPreferences: (...args: unknown[]) =>
      mockGetAccountPreferences(...args),
    UpdateAccountPreferences: (...args: unknown[]) =>
      mockUpdateAccountPreferences(...args),
  };
});

describe("AccountProfileSettings", () => {
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);
  const mockExportKey = vi.fn().mockResolvedValue("mundus-key-v1:testexport");
  const mockRotateKey = vi.fn().mockResolvedValue("mundus-key-v1:rotated99");
  const mockLogoutProfile = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        mundus_account_enabled: true,
        gdrive_token: "",
      } as any,
      fetchConfig: mockFetchConfig,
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

    useSocialStore.setState({
      updateProfile: vi.fn().mockResolvedValue({}),
      requestEmailVerification: vi.fn().mockResolvedValue(undefined),
      confirmEmailVerification: vi.fn().mockResolvedValue(undefined),
      exportRecoveryKey: mockExportKey,
      rotateRecoveryKey: mockRotateKey,
      logoutProfile: mockLogoutProfile,
    });
  });

  it("renders sign-in buttons and handles PrivacyGate fallback", () => {
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config,
        mundus_account_enabled: false,
      } as any,
    });

    const { rerender } = render(<AccountProfileSettings />);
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
    rerender(<AccountProfileSettings />);

    fireEvent.click(screen.getByText("Sign in with Google"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("google");
    fireEvent.click(screen.getByText("Sign in with GitLab"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("gitlab");
    fireEvent.click(screen.getByText("Sign in with Microsoft"));
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("microsoft");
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

    render(<AccountProfileSettings />);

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

    const { rerender } = render(<AccountProfileSettings />);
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

    useAccountStore.setState({ linkingProvider: "google" });
    rerender(<AccountProfileSettings />);
    fireEvent.click(screen.getByTestId("cancel-link-google-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(1);

    useAccountStore.setState({
      session: null,
      linkingProvider: null,
      isSigningIn: true,
    });
    rerender(<AccountProfileSettings />);
    fireEvent.click(screen.getByTestId("cancel-account-signin-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(2);
  });

  it("shows Drive scope prompt when Google lacks drive.file", () => {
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

    render(<AccountProfileSettings />);
    expect(screen.getByText("Drive Sync: Permission Needed")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Grant Drive Access"));
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith(
      "google",
    );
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

    render(<AccountProfileSettings />);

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
});
