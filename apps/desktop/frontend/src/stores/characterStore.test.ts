import { describe, it, expect, vi, beforeEach } from "vitest";
import { useCharacterStore } from "./characterStore";
import * as AppAPI from "../../wailsjs/go/main/App";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetCharacters: vi.fn(),
  GetCharacterShowcaseStatus: vi.fn(),
  ListCharacterScreenshots: vi.fn(),
  PickCharacterPortraitFile: vi.fn(),
  SetCharacterPortrait: vi.fn(),
  ClearCharacterPortrait: vi.fn(),
  MatchCharacterAutoCapture: vi.fn(),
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
});
