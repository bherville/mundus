import { describe, it, expect, vi, beforeEach } from "vitest";
import { useSettingsStore } from "./settingsStore";
import { SaveSettings, GetSettings, GetActiveContext } from "../../wailsjs/go/main/App";
import { domain, store } from "../../wailsjs/go/models";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetSettings: vi.fn(),
  SaveSettings: vi.fn().mockResolvedValue(undefined),
  SelectAddonDir: vi.fn().mockResolvedValue(""),
  SelectSavedVariablesDir: vi.fn().mockResolvedValue(""),
  SelectBackupDir: vi.fn().mockResolvedValue(""),
  AuthenticateGDrive: vi.fn().mockResolvedValue(undefined),
  GetActiveContext: vi.fn().mockResolvedValue("Live"),
  SetActiveContext: vi.fn().mockResolvedValue(undefined),
  AutoDetectContexts: vi.fn().mockResolvedValue({}),
  GetAvailableDrives: vi.fn().mockResolvedValue([]),
}));

describe("settingsStore persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const initialConfig = store.Config.createFrom({
      theme: "dark",
      last_seen_app_version: "0.60.0",
      hidden_scopes: [
        "char:NA Megaserver-OldChar1",
        "char:NA Megaserver-OldChar2",
      ],
      custom_accounts: [
        domain.AccountScope.createFrom({
          key: "account:@Custom",
          name: "@Custom",
          is_custom: true,
          is_hidden: false,
          characters: [],
        }),
      ],
      profile_links: {
        "char:NA Megaserver-Main": "profile-1",
      },
      suppressed_prompts: { whats_new: false },
      acknowledged_privacy_services: {},
      api_keys: {},
    });

    vi.mocked(GetSettings).mockResolvedValue(initialConfig);
    vi.mocked(GetActiveContext).mockResolvedValue("Live");

    useSettingsStore.setState({
      config: initialConfig,
      activeContextName: "Live",
      isLoading: false,
      error: null,
      sessionSuppressedPrompts: {},
    });
  });

  it("preserves hidden_scopes, custom_accounts, and profile_links when setLastSeenAppVersion runs after an app update", async () => {
    await useSettingsStore.getState().setLastSeenAppVersion("0.60.1");

    expect(SaveSettings).toHaveBeenCalledTimes(1);
    const savedArg = vi.mocked(SaveSettings).mock.calls[0][0];
    expect(savedArg.last_seen_app_version).toBe("0.60.1");
    expect(savedArg.hidden_scopes).toEqual([
      "char:NA Megaserver-OldChar1",
      "char:NA Megaserver-OldChar2",
    ]);
    expect(savedArg.custom_accounts).toHaveLength(1);
    expect(savedArg.custom_accounts?.[0].key).toBe("account:@Custom");
    expect(savedArg.profile_links).toEqual({
      "char:NA Megaserver-Main": "profile-1",
    });
  });

  it("preserves hidden_scopes when resetAllSuppressedPrompts runs", async () => {
    await useSettingsStore.getState().resetAllSuppressedPrompts();

    expect(SaveSettings).toHaveBeenCalledTimes(1);
    const savedArg = vi.mocked(SaveSettings).mock.calls[0][0];
    expect(savedArg.suppressed_prompts).toEqual({});
    expect(savedArg.hidden_scopes).toEqual([
      "char:NA Megaserver-OldChar1",
      "char:NA Megaserver-OldChar2",
    ]);
  });
});
