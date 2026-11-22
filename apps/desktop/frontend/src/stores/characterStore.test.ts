import { describe, it, expect, vi, beforeEach } from "vitest";
import { useCharacterStore } from "./characterStore";
import * as AppAPI from "../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetCharacters: vi.fn(),
  GetCharacterShowcaseStatus: vi.fn(),
  ListCharacterScreenshots: vi.fn(),
  PickCharacterPortraitFile: vi.fn(),
  SetCharacterPortrait: vi.fn(),
  ClearCharacterPortrait: vi.fn(),
  SetCharacterEmblemPortrait: vi.fn(),
  MatchCharacterAutoCapture: vi.fn(),
  SetCharacterTags: vi.fn(),
  GetCharacterAutoSwitchConfig: vi.fn(),
  SetCharacterAutoSwitchConfig: vi.fn(),
  GetProfileLinks: vi.fn().mockResolvedValue({}),
  GetEffectiveProfileLinks: vi.fn().mockResolvedValue({}),
}));

vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("characterStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCharacterStore.setState({
      characters: [],
      status: null,
      screenshots: [],
      selectedKey: null,
      autoSwitchConfig: { enabled: false, mappings: {} },
      tagFilter: "all",
      loading: false,
      loadingScreenshots: false,
      error: null,
    });
  });

  it("loads characters and defaults selectedKey to first character", async () => {
    (AppAPI.GetCharacters as any).mockResolvedValue([
      { key: "char:NA-Hero", name: "Hero", level: 50, data_level: "full" },
      { key: "char:NA-Alt", name: "Alt", level: 12, data_level: "basic" },
    ]);

    await useCharacterStore.getState().fetchCharacters();

    const state = useCharacterStore.getState();
    expect(state.characters).toHaveLength(2);
    expect(state.selectedKey).toBe("char:NA-Hero");
    expect(state.error).toBeNull();
  });

  it("sets and clears portrait and refreshes characters", async () => {
    (AppAPI.SetCharacterPortrait as any).mockResolvedValue({ source: "manual" });
    (AppAPI.ClearCharacterPortrait as any).mockResolvedValue(undefined);
    (AppAPI.GetCharacters as any).mockResolvedValue([
      {
        key: "char:NA-Hero",
        name: "Hero",
        portrait: { source: "manual" },
      },
    ]);

    const ok = await useCharacterStore
      .getState()
      .setPortrait("char:NA-Hero", "/shots/pic.png");
    expect(ok).toBe(true);
    expect(AppAPI.SetCharacterPortrait).toHaveBeenCalledWith(
      "char:NA-Hero",
      "/shots/pic.png",
    );

    const cleared = await useCharacterStore
      .getState()
      .clearPortrait("char:NA-Hero");
    expect(cleared).toBe(true);
    expect(AppAPI.ClearCharacterPortrait).toHaveBeenCalledWith("char:NA-Hero");
  });

  it("updates character tags and emits auto-switch toast notifications", async () => {
    useCharacterStore.setState({
      characters: [
        { key: "char:NA-Hero", name: "Hero", level: 50, data_level: "full" } as any,
      ],
    });

    // Tag update without auto-switch
    (AppAPI.SetCharacterTags as any).mockResolvedValueOnce({
      character: {
        key: "char:NA-Hero",
        name: "Hero",
        tags: ["role:dps", "environment:pve", "main"],
        role: "dps",
        environment: "pve",
      },
    });
    const res1 = await useCharacterStore
      .getState()
      .setCharacterTags("char:NA-Hero", ["role:dps", "environment:pve", "main"]);
    expect(res1?.character.tags).toEqual([
      "role:dps",
      "environment:pve",
      "main",
    ]);
    expect(useCharacterStore.getState().characters[0].tags).toEqual([
      "role:dps",
      "environment:pve",
      "main",
    ]);
    expect(useCharacterStore.getState().characters[0].role).toBe("dps");
    expect(useCharacterStore.getState().characters[0].environment).toBe("pve");
    expect(toast.success).toHaveBeenCalledWith("Updated Hero tags");

    // Tag update with auto-switch applied
    (AppAPI.SetCharacterTags as any).mockResolvedValueOnce({
      character: {
        key: "char:NA-Hero",
        name: "Hero",
        tags: ["role:healer", "environment:pvp"],
        role: "healer",
        environment: "pvp",
      },
      switched_profile_id: "prof-1",
      switched_profile_name: "Trial Healer",
    });
    await useCharacterStore
      .getState()
      .setCharacterTags("char:NA-Hero", ["role:healer", "environment:pvp"]);
    expect(toast.success).toHaveBeenCalledWith(
      'Updated Hero and applied profile "Trial Healer"',
    );

    // Tag update with missing-profile auto-switch warning
    (AppAPI.SetCharacterTags as any).mockResolvedValueOnce({
      character: {
        key: "char:NA-Hero",
        name: "Hero",
        tags: ["role:tank", "environment:pve"],
        role: "tank",
        environment: "pve",
      },
      auto_switch_skipped: "missing_profile",
      auto_switch_error: 'mapped profile "prof-missing" no longer exists',
    });
    await useCharacterStore
      .getState()
      .setCharacterTags("char:NA-Hero", ["role:tank", "environment:pve"]);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("auto-switch skipped"),
    );
  });

  it("fetches, saves auto-switch config, and updates tag filter state", async () => {
    (AppAPI.GetCharacterAutoSwitchConfig as any).mockResolvedValue({
      enabled: false,
      mappings: {},
    });
    await useCharacterStore.getState().fetchAutoSwitchConfig();
    expect(useCharacterStore.getState().autoSwitchConfig).toEqual({
      enabled: false,
      mappings: {},
    });

    (AppAPI.SetCharacterAutoSwitchConfig as any).mockResolvedValue({
      enabled: true,
      mappings: {},
    });
    const saved = await useCharacterStore.getState().saveAutoSwitchConfig({
      enabled: true,
      mappings: {},
    });
    expect(saved.enabled).toBe(true);

    useCharacterStore.getState().setTagFilter("role:tank");
    expect(useCharacterStore.getState().tagFilter).toBe("role:tank");
  });
});
