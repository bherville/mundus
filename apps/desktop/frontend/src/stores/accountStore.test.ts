import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAccountStore } from "./accountStore";
import { useSettingsStore } from "./settingsStore";
import * as AppAPI from "../../wailsjs/go/main/App";

vi.mock("../../wailsjs/go/main/App", () => ({
  StartAccountLogin: vi.fn(),
  StartProviderLink: vi.fn(),
  CancelAccountAuth: vi.fn(),
  SignOutAccount: vi.fn(),
  GetAccountStatus: vi.fn(),
  LinkLegacySocialHandle: vi.fn(),
  UnlinkAccountProvider: vi.fn(),
}));

vi.mock("../../wailsjs/runtime/runtime", () => ({
  EventsOn: vi.fn(),
  EventsOff: vi.fn(),
  LogError: vi.fn(),
}));

vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("accountStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAccountStore.getState().reset();
    useSettingsStore.setState({
      config: { mundus_account_enabled: true } as any,
      fetchConfig: vi.fn().mockResolvedValue(undefined),
    } as any);
  });

  it("resets session without calling backend when mundus_account privacy service is disabled", async () => {
    useSettingsStore.setState({
      config: { mundus_account_enabled: false } as any,
    } as any);

    const res = await useAccountStore.getState().fetchStatus();
    expect(res).toBeNull();
    expect(AppAPI.GetAccountStatus).not.toHaveBeenCalled();
    expect(useAccountStore.getState().session).toBeNull();
  });

  it("signs in, links secondary provider, links legacy handle, and signs out", async () => {
    const initialSession = {
      user_id: "u-1",
      auth_user_id: "ba-1",
      handle: "tamriel_mage",
      display_name: "Tamriel Mage",
      email: "mage@example.com",
      email_verified: true,
      image: "",
      auth_method: "better_auth",
      linked_providers: [{ provider: "google", account_id: "g-1", scopes: ["email"], linked_at: "" }],
    } as any;

    vi.mocked(AppAPI.StartAccountLogin).mockResolvedValueOnce(initialSession);
    const signedIn = await useAccountStore.getState().signIn("google");
    expect(signedIn?.handle).toBe("tamriel_mage");
    expect(useAccountStore.getState().session?.handle).toBe("tamriel_mage");

    const linkedSession = {
      ...initialSession,
      linked_providers: [
        ...initialSession.linked_providers,
        { provider: "gitlab", account_id: "gl-2", scopes: ["read_user"], linked_at: "" },
      ],
    };
    vi.mocked(AppAPI.StartProviderLink).mockResolvedValueOnce(linkedSession);
    await useAccountStore.getState().linkProvider("gitlab");
    expect(useAccountStore.getState().session?.linked_providers).toHaveLength(2);

    vi.mocked(AppAPI.LinkLegacySocialHandle).mockResolvedValueOnce({
      success: true,
      user_id: "u-legacy",
      handle: "legacy_mage",
      display_name: "Legacy Mage",
    } as any);
    vi.mocked(AppAPI.GetAccountStatus).mockResolvedValueOnce({
      ...linkedSession,
      handle: "legacy_mage",
    });
    await useAccountStore.getState().linkLegacyHandle();
    expect(useAccountStore.getState().session?.handle).toBe("legacy_mage");

    vi.mocked(AppAPI.SignOutAccount).mockResolvedValueOnce(undefined);
    await useAccountStore.getState().signOut();
    expect(useAccountStore.getState().session).toBeNull();
  });

  it("cancels an in-flight link or sign-in flow and suppresses cancellation error toast", async () => {
    const { toast } = await import("react-hot-toast");
    let rejectLink!: (err: Error) => void;
    vi.mocked(AppAPI.StartProviderLink).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectLink = reject;
        }),
    );
    vi.mocked(AppAPI.CancelAccountAuth).mockResolvedValueOnce(undefined);

    const linkPromise = useAccountStore.getState().linkProvider("google");
    expect(useAccountStore.getState().linkingProvider).toBe("google");

    await useAccountStore.getState().cancelAuth();
    expect(AppAPI.CancelAccountAuth).toHaveBeenCalledTimes(1);
    expect(useAccountStore.getState().linkingProvider).toBeNull();
    expect(useAccountStore.getState().isSigningIn).toBe(false);

    rejectLink(new Error("context canceled"));
    const res = await linkPromise;
    expect(res).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
    expect(useAccountStore.getState().error).toBeNull();
  });

  it("signs in and links Microsoft provider cleanly", async () => {
    const msSess = {
      user_id: "u-ms",
      auth_user_id: "ba-ms",
      handle: "onedrive_hero",
      display_name: "OneDrive Hero",
      email: "hero@outlook.com",
      email_verified: true,
      image: "",
      auth_method: "better_auth",
      linked_providers: [
        {
          provider: "microsoft",
          account_id: "ms-1",
          scopes: ["Files.ReadWrite"],
          has_onedrive_scope: true,
          linked_at: "",
        },
      ],
    } as any;

    vi.mocked(AppAPI.StartAccountLogin).mockResolvedValueOnce(msSess);
    const res = await useAccountStore.getState().signIn("microsoft");
    expect(AppAPI.StartAccountLogin).toHaveBeenCalledWith("microsoft");
    expect(res?.linked_providers[0]?.has_onedrive_scope).toBe(true);

    vi.mocked(AppAPI.StartProviderLink).mockResolvedValueOnce(msSess);
    await useAccountStore.getState().linkProvider("microsoft");
    expect(AppAPI.StartProviderLink).toHaveBeenCalledWith("microsoft");
  });
});
