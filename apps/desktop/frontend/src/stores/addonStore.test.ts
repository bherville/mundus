import { describe, it, expect, vi, beforeEach } from "vitest";
import { useAddonStore } from "./addonStore";
import { useSettingsStore } from "./settingsStore";
import {
  ListInstalledAddons,
  ListInstalledAddonsForScope,
  GetAddonScopes,
  SetAddonEnabledForScope,
  SaveAccountScopes,
  SetScopeHidden,
  ListProfiles,
  GetSettings,
  GetActiveContext,
  SetAddonTags,
  SetAddonsEnabledByTagForScope,
} from "../../wailsjs/go/main/App";
import { domain, manager, store } from "../../wailsjs/go/models";

vi.mock("../../wailsjs/go/main/App", () => ({
  ListInstalledAddons: vi
    .fn()
    .mockImplementation(async () => useAddonStore.getState().installed),
  ListInstalledAddonsForScope: vi
    .fn()
    .mockImplementation(async () => useAddonStore.getState().installed),
  GetAddonScopes: vi.fn().mockResolvedValue(null),
  SetAddonEnabledForScope: vi.fn().mockResolvedValue(undefined),
  SaveAccountScopes: vi.fn().mockResolvedValue(undefined),
  SetScopeHidden: vi.fn().mockResolvedValue(undefined),
  ListProfiles: vi.fn().mockResolvedValue([]),
  GetProfileLinks: vi.fn().mockResolvedValue({}),
  GetSettings: vi.fn().mockResolvedValue({}),
  GetActiveContext: vi.fn().mockResolvedValue("Live"),
  GetConfig: vi.fn().mockResolvedValue({}),
  GetAutoDetectedPath: vi.fn().mockResolvedValue(""),
  CheckUpdates: vi.fn().mockResolvedValue([]),
  GetFollowedAuthors: vi.fn().mockResolvedValue([]),
  SetAddonTags: vi.fn().mockResolvedValue({
    addon_folder: "LibAddonMenu-2.0",
    tags: [],
    source_tags: [],
    affected_profiles: [],
    synced_profiles: [],
  }),
  SetAddonsEnabledByTagForScope: vi.fn().mockResolvedValue([]),
}));

describe("addonStore scoped functionality", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ListInstalledAddons).mockImplementation(
      async () => useAddonStore.getState().installed,
    );
    vi.mocked(ListInstalledAddonsForScope).mockImplementation(
      async () => useAddonStore.getState().installed,
    );
    vi.mocked(SetAddonEnabledForScope).mockResolvedValue(undefined);
    useAddonStore.setState({
      installed: [],
      scopes: null,
      activeScope: "default",
      syncCharacters: true,
      activeAddonDetails: null,
      error: null,
    });
  });

  it("fetchScopes loads discovered accounts and characters into state", async () => {
    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [
        {
          key: "@MyAccount",
          name: "@MyAccount",
          characters: [],
        },
      ],
      characters: [
        {
          key: "NA Megaserver-Hero",
          server: "NA Megaserver",
          name: "Hero",
          account_name: "@MyAccount",
        },
      ],
    });

    vi.mocked(GetAddonScopes).mockResolvedValueOnce(mockScopes);

    await useAddonStore.getState().fetchScopes();

    const state = useAddonStore.getState();
    expect(state.scopes).toEqual(mockScopes);
    expect(state.scopes?.accounts.length).toBe(1);
    expect(state.scopes?.accounts[0].key).toBe("@MyAccount");
    expect(state.scopes?.characters.length).toBe(1);
    expect(state.scopes?.characters[0].key).toBe("NA Megaserver-Hero");
  });

  it("setActiveScope updates activeScope and fetches installed addons for scope", async () => {
    const mockAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "addon-1",
        name: "Addon One",
      }),
      status: "installed",
      installed_path: "/addons/AddonOne",
      is_enabled: true,
    });

    vi.mocked(ListInstalledAddonsForScope).mockResolvedValueOnce([mockAddon]);

    await useAddonStore.getState().setActiveScope("@MyAccount");

    expect(useAddonStore.getState().activeScope).toBe("@MyAccount");
    expect(ListInstalledAddonsForScope).toHaveBeenCalledWith("@MyAccount");
    expect(useAddonStore.getState().installed).toEqual([mockAddon]);
  });

  it("setSyncCharacters toggles character synchronization flag", () => {
    useAddonStore.getState().setSyncCharacters(false);
    expect(useAddonStore.getState().syncCharacters).toBe(false);

    useAddonStore.getState().setSyncCharacters(true);
    expect(useAddonStore.getState().syncCharacters).toBe(true);
  });

  it("setAddonEnabled optimistically updates addon status and calls SetAddonEnabledForScope", async () => {
    const initialAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "101",
        name: "LibAddonMenu",
      }),
      status: "installed",
      installed_path: "/game/AddOns/LibAddonMenu-2.0",
      is_enabled: true,
    });

    useAddonStore.setState({
      installed: [initialAddon],
      activeScope: "@MyAccount",
      syncCharacters: true,
      activeAddonDetails: initialAddon,
    });

    vi.mocked(SetAddonEnabledForScope).mockResolvedValueOnce(undefined);

    await useAddonStore.getState().setAddonEnabled("LibAddonMenu-2.0", false);

    expect(SetAddonEnabledForScope).toHaveBeenCalledWith(
      "LibAddonMenu-2.0",
      false,
      "@MyAccount",
      true,
    );

    const state = useAddonStore.getState();
    expect(state.installed[0].is_enabled).toBe(false);
    expect((state.activeAddonDetails as domain.Addon)?.is_enabled).toBe(false);
  });

  it("setAddonEnabled throws and preserves error when backend call fails", async () => {
    const initialAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "102",
        name: "BugCatcher",
      }),
      status: "installed",
      installed_path: "/game/AddOns/BugCatcher",
      is_enabled: true,
    });

    useAddonStore.setState({
      installed: [initialAddon],
      activeScope: "default",
      syncCharacters: true,
    });

    vi.mocked(SetAddonEnabledForScope).mockRejectedValueOnce(
      new Error("Permission denied writing AddOnSettings.txt"),
    );

    await expect(
      useAddonStore.getState().setAddonEnabled("BugCatcher", false),
    ).rejects.toThrow("Permission denied writing AddOnSettings.txt");
  });

  it("saveAccountScopes refreshes scopes and synchronizes settingsStore config", async () => {
    const updatedConfig = store.Config.createFrom({
      hidden_scopes: ["char:NA Megaserver-OldChar"],
      custom_accounts: [],
    });
    vi.mocked(GetSettings).mockResolvedValueOnce(updatedConfig);
    vi.mocked(GetActiveContext).mockResolvedValueOnce("Live");
    vi.mocked(GetAddonScopes).mockResolvedValueOnce(
      domain.AddonScopes.createFrom({ accounts: [], characters: [] }),
    );

    await useAddonStore
      .getState()
      .saveAccountScopes([], ["char:NA Megaserver-OldChar"]);

    expect(SaveAccountScopes).toHaveBeenCalledWith(
      [],
      ["char:NA Megaserver-OldChar"],
    );
    expect(GetSettings).toHaveBeenCalled();
    expect(useSettingsStore.getState().config?.hidden_scopes).toEqual([
      "char:NA Megaserver-OldChar",
    ]);
  });

  it("setScopeHidden hides scope, resets activeScope if hidden, and refreshes scopes and profiles", async () => {
    useAddonStore.setState({
      activeScope: "char:NA Megaserver-OldChar",
    });

    await useAddonStore
      .getState()
      .setScopeHidden("char:NA Megaserver-OldChar", true);

    expect(SetScopeHidden).toHaveBeenCalledWith(
      "char:NA Megaserver-OldChar",
      true,
    );
    expect(useAddonStore.getState().activeScope).toBe("");
    expect(GetAddonScopes).toHaveBeenCalled();
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("setAddonTags persists tags, updates installed state and activeAddonDetails, and refreshes profiles when affected", async () => {
    const initialAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "101",
        name: "LibAddonMenu",
      }),
      status: "installed",
      installed_path: "/game/AddOns/LibAddonMenu-2.0",
      is_enabled: true,
      tags: [],
      source_tags: ["category:libraries", "type:library"],
    });

    useAddonStore.setState({
      installed: [initialAddon],
      activeAddonDetails: initialAddon,
    });

    vi.mocked(SetAddonTags).mockResolvedValueOnce(
      manager.AddonTagUpdateResult.createFrom({
        addon_folder: "LibAddonMenu-2.0",
        tags: ["essential"],
        source_tags: ["category:libraries", "type:library"],
        affected_profiles: ["Trials"],
        synced_profiles: ["Trials"],
      }),
    );
    vi.mocked(ListInstalledAddonsForScope).mockResolvedValueOnce([
      domain.Addon.createFrom({
        ...initialAddon,
        tags: ["essential"],
      }),
    ]);

    const res = await useAddonStore
      .getState()
      .setAddonTags("LibAddonMenu-2.0", ["essential"], true);

    expect(SetAddonTags).toHaveBeenCalledWith(
      "LibAddonMenu-2.0",
      ["essential"],
      true,
    );
    expect(res.synced_profiles).toEqual(["Trials"]);
    expect(useAddonStore.getState().installed[0].tags).toEqual(["essential"]);
    expect(
      (useAddonStore.getState().activeAddonDetails as domain.Addon)?.tags,
    ).toEqual(["essential"]);
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("setAddonsEnabledByTag bulk toggles addons by tag in active scope", async () => {
    useAddonStore.setState({
      activeScope: "@MyAccount",
      syncCharacters: false,
    });
    vi.mocked(SetAddonsEnabledByTagForScope).mockResolvedValueOnce([
      "BanditsUserInterface",
      "CombatMetrics",
    ]);

    const updated = await useAddonStore
      .getState()
      .setAddonsEnabledByTag("environment:pvp", false);

    expect(SetAddonsEnabledByTagForScope).toHaveBeenCalledWith(
      "environment:pvp",
      false,
      "@MyAccount",
      false,
    );
    expect(updated).toEqual(["BanditsUserInterface", "CombatMetrics"]);
    expect(ListInstalledAddonsForScope).toHaveBeenCalledWith("@MyAccount");
  });
});
