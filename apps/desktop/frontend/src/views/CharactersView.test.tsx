import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import React from "react";
import { CharactersView } from "./CharactersView";
import { useCharacterStore } from "../stores/characterStore";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useProfileStore } from "../stores/profileStore";
import { EventsOn } from "../../wailsjs/runtime/runtime";
import "../i18n/config";

vi.mock("../../wailsjs/runtime/runtime", () => ({
  EventsOn: vi.fn(),
  EventsOff: vi.fn(),
}));

const sampleCharacter = {
  key: "char:NA Megaserver-Valmorian",
  id: "99999999",
  name: "Valmorian",
  account_name: "@NullZero88",
  server: "NA Megaserver",
  zone: "Summerset",
  race: { id: 7, name: "High Elf", slug: "altmer" },
  gender: "male",
  alliance: { id: 3, name: "Aldmeri Dominion", slug: "aldmeri-dominion" },
  class: { id: 2, name: "Sorcerer", slug: "sorcerer" },
  level: 50,
  champion_points: 1650,
  attributes: { health: 0, magicka: 64, stamina: 0 },
  stats: {
    maxMagicka: 34200,
    spellPower: 5100,
    physicalResist: 14200,
  },
  equipment: [
    {
      slot: 0,
      slot_key: "head",
      slot_name: "Head",
      name: "Zaan's Visage",
      quality: 5,
      quality_name: "Legendary",
      trait: "Divines",
      set_name: "Zaan",
      cp: 160,
      enchant: "Maximum Magicka",
      icon_url: "https://eso-hub.com/storage/icons/gear_monster_zaan_head_a.png",
    },
  ],
  appearance: {
    outfit: { index: 1, name: "Arcane Battlemage" },
    active: {
      costume: {
        category: "costume",
        id: 555,
        name: "High Collared Coin Ball Gown",
      },
    },
  },
  active_mount: {
    category: "mount",
    id: 4101,
    name: "Potentate Halcyon Senche",
    icon_url: "https://eso-hub.com/storage/icons/mount_halcyon_senche.png",
  },
  active_non_combat_pet: {
    category: "non_combat_pet",
    id: 4102,
    name: "Mirrormoor Mudcrab",
    icon_url: "https://eso-hub.com/storage/icons/pet_mirrormoor_mudcrab.png",
  },
  companions: {
    active_id: 6,
    active_slug: "isobel-veloise",
    active_name: "Isobel Veloise",
    scanned: true,
    unlocked_count: 2,
    total_count: 3,
    roster: [
      {
        def_id: 6,
        collectible_id: 9912,
        slug: "isobel-veloise",
        name: "Isobel Veloise",
        title: "Breton Templar",
        class: "Templar",
        chapter: "High Isle",
        unlocked: true,
        is_active: true,
        level: 20,
        rapport: 5500,
        equipment: [
          {
            slot: 0,
            slot_key: "head",
            slot_name: "Head",
            name: "Companion's Helm",
            quality: 4,
            quality_name: "Epic",
            trait: "Quickened",
            weight: "Heavy",
            item_type: "Armor",
            sub_type: "Heavy Armor",
          },
          {
            slot: 2,
            slot_key: "chest",
            slot_name: "Chest",
            name: "Companion's Jack",
            quality: 3,
            quality_name: "Superior",
            trait: "Vigorous",
            weight: "Medium",
            item_type: "Armor",
            sub_type: "Medium Armor",
          },
          {
            slot: 9,
            slot_key: "feet",
            slot_name: "Feet",
            name: "Companion's Shoes",
            quality: 2,
            quality_name: "Fine",
            trait: "Soothing",
            weight: "Light",
            item_type: "Armor",
            sub_type: "Light Armor",
          },
          {
            slot: 1,
            slot_key: "neck",
            slot_name: "Neck",
            name: "Companion's Necklace",
            quality: 4,
            quality_name: "Epic",
            trait: "Quickened",
            item_type: "Jewelry",
            sub_type: "Necklace",
          },
          {
            slot: 4,
            slot_key: "main_hand",
            slot_name: "Main Hand",
            name: "Companion's Sword",
            quality: 4,
            quality_name: "Epic",
            trait: "Bolstered",
            item_type: "Weapon",
            sub_type: "Sword",
          },
        ],
      },
      {
        def_id: 1,
        collectible_id: 9245,
        slug: "bastian-hallix",
        name: "Bastian Hallix",
        title: "Imperial Dragonknight",
        class: "Dragonknight",
        chapter: "Blackwood",
        unlocked: true,
        is_active: false,
        level: 12,
      },
      {
        def_id: 5,
        collectible_id: 9911,
        slug: "ember",
        name: "Ember",
        title: "Khajiit Sorcerer",
        class: "Sorcerer",
        chapter: "High Isle",
        unlocked: false,
        is_active: false,
      },
    ],
    active_equipment: [],
  },
  portrait: {
    source: "generated",
    race_slug: "altmer",
    gender: "male",
  },
  data_level: "full",
};

describe("CharactersView", () => {
  const mockRefreshAll = vi.fn().mockResolvedValue(undefined);
  const mockFetchScreenshots = vi.fn().mockResolvedValue(undefined);
  const mockInstallAddon = vi.fn().mockResolvedValue(undefined);
  const mockSetCharacterTags = vi.fn().mockResolvedValue(null);

  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        load_remote_media: true,
      } as any,
    });
    useAddonStore.setState({
      installAddon: mockInstallAddon,
    } as any);
    useProfileStore.setState({
      effectiveLinks: {},
      fetchProfileLinks: vi.fn().mockResolvedValue(undefined),
    } as any);
    useCharacterStore.setState({
      characters: [sampleCharacter as any],
      status: {
        advisor_installed: true,
        characters_module_detected: true,
        saved_variables_found: true,
        capture: {
          addon_capture_mode: "hotkey",
          auto_portrait_enabled: true,
          screenshots_dir: "/tmp/Screenshots",
        },
      } as any,
      screenshots: [
        {
          name: "Screenshot_20261115.png",
          path: "/tmp/Screenshots/Screenshot_20261115.png",
          mod_time: new Date().toISOString(),
          size_bytes: 2048,
        } as any,
      ],
      selectedKey: sampleCharacter.key,
      autoSwitchConfig: { enabled: false, mappings: {} },
      tagFilter: "all",
      loading: false,
      loadingScreenshots: false,
      error: null,
      refreshAll: mockRefreshAll,
      fetchScreenshots: mockFetchScreenshots,
      setCharacterTags: mockSetCharacterTags,
    });
  });

  it("renders roster, stats, gear paper-doll, and appearance tabs", async () => {
    render(<CharactersView />);

    expect(screen.getAllByText("Valmorian").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/34,200/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Open full paper-doll/i }),
    ).not.toBeInTheDocument();

    // Switch to Gear paper-doll
    fireEvent.click(screen.getByRole("button", { name: /Gear \(1\)/i }));
    expect(screen.getAllByText("Zaan's Visage").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Gear Summary")).toBeInTheDocument();
    expect(screen.getByText("1 / 14 slots equipped")).toBeInTheDocument();
    expect(screen.getByText("Active Sets")).toBeInTheDocument();
    expect(screen.getByText("Quality Mix")).toBeInTheDocument();
    expect(screen.getByText("Traits")).toBeInTheDocument();
    expect(screen.getByText("Divines (1)")).toBeInTheDocument();
    // Roster card + detail header portraits exist (2 total), with no duplicate portrait in Gear tab
    expect(screen.getAllByAltText(/High Elf portrait/i)).toHaveLength(2);
    expect(screen.getAllByTitle("Change character portrait")).toHaveLength(1);
    const img = screen.getByAltText("Zaan's Visage");
    expect(img).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/gear_monster_zaan_head_a.png",
    );

    // Inspect item detail panel on slot click
    fireEvent.click(screen.getByText("Zaan's Visage").closest("button")!);
    expect(screen.getAllByText("Divines").length).toBeGreaterThanOrEqual(1);

    // Switch to Appearance tab
    fireEvent.click(screen.getByRole("button", { name: /Appearance/i }));
    expect(screen.getByText("Arcane Battlemage")).toBeInTheDocument();
    expect(screen.getByText("High Collared Coin Ball Gown")).toBeInTheDocument();
  });

  it("hides remote gear icons when remote_media privacy service is disabled", () => {
    useSettingsStore.setState({
      config: { load_remote_media: false } as any,
    });

    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Gear \(1\)/i }));

    expect(screen.queryByAltText("Zaan's Visage")).not.toBeInTheDocument();
    expect(screen.getByText("Zaan's Visage")).toBeInTheDocument();
  });

  it("shows Advisor install prompt when Advisor is not installed", async () => {
    useCharacterStore.setState({
      status: {
        advisor_installed: false,
        characters_module_detected: false,
        saved_variables_found: false,
        capture: {
          addon_capture_mode: "unknown",
          auto_portrait_enabled: true,
        },
      } as any,
    });

    render(<CharactersView />);
    const btn = screen.getByRole("button", { name: /Install Mundus Advisor/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockInstallAddon).toHaveBeenCalledWith("mundus:mundus-advisor");
    });
  });

  it("opens PortraitPickerModal, lists ESO screenshots, and offers class emblem", () => {
    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Change Portrait/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Screenshot_20261115.png")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Use Class Emblem/i }),
    ).toBeInTheDocument();
  });

  it("renders the non-bust class emblem when portrait source is emblem", () => {
    useCharacterStore.setState({
      characters: [
        {
          ...sampleCharacter,
          portrait: {
            source: "emblem",
            race_slug: "breton",
            gender: "male",
          },
        } as any,
      ],
    });

    render(<CharactersView />);
    expect(screen.queryByAltText(/Breton portrait/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Change Portrait/i })).toBeInTheDocument();
  });

  it("displays active companion, owned vs not-owned roster, and companion gear paper-doll colored by shared ESO quality with neutral weight tags", () => {
    render(<CharactersView />);

    // Hero badge & overview summary show active companion
    expect(
      screen.getByRole("button", { name: /Active Companion: Isobel Veloise/i }),
    ).toBeInTheDocument();

    // Open Companions tab
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    // Ownership roster shows Owned vs Not Owned
    expect(screen.getByText("2/3 Owned")).toBeInTheDocument();
    expect(screen.getByText("1/3 Not Owned")).toBeInTheDocument();
    expect(screen.getAllByText("Isobel Veloise").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Bastian Hallix")).toBeInTheDocument();
    expect(screen.getByText("Ember")).toBeInTheDocument();

    // Filter to Not Owned
    fireEvent.click(screen.getByRole("button", { name: /Not Owned \(1\)/i }));
    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(screen.queryByText("Bastian Hallix")).not.toBeInTheDocument();

    // Reset filter to All
    fireEvent.click(screen.getByRole("button", { name: /^All \(3\)$/i }));

    // Companion Gear Paper-Doll uses shared ESO item quality colors with neutral weight tags
    const helmBtn = screen.getByText("Companion's Helm").closest("button")!;
    expect(helmBtn.className).toContain("border-purple-400"); // Epic (4)

    const jackBtn = screen.getByText("Companion's Jack").closest("button")!;
    expect(jackBtn.className).toContain("border-sky-400"); // Superior (3) even though Medium

    const shoesBtn = screen.getByText("Companion's Shoes").closest("button")!;
    expect(shoesBtn.className).toContain("border-emerald-400"); // Fine (2)

    const neckBtn = screen.getByText("Companion's Necklace").closest("button")!;
    expect(neckBtn.className).toContain("border-purple-400"); // Epic (4)

    const swordBtn = screen.getByText("Companion's Sword").closest("button")!;
    expect(swordBtn.className).toContain("border-purple-400"); // Epic (4)

    expect(screen.getByText("Quickened (2)")).toBeInTheDocument();
    expect(screen.getByText("Vigorous (1)")).toBeInTheDocument();
    expect(screen.getByText("Bolstered (1)")).toBeInTheDocument();

    // Click slot to inspect trait description
    fireEvent.click(helmBtn);
    expect(screen.getByText(/Reduces companion ability cooldowns/i)).toBeInTheDocument();
  });

  it("shows Mundus Advisor update guidance when full character scan lacks companion data", () => {
    useCharacterStore.setState({
      characters: [
        {
          ...sampleCharacter,
          data_level: "full",
          companions: {
            ...sampleCharacter.companions,
            scanned: false,
            unlocked_count: 0,
            active_id: 0,
            active_slug: "",
            active_name: "",
            roster: sampleCharacter.companions.roster.map((r) => ({
              ...r,
              unlocked: false,
              is_active: false,
              level: 0,
              equipment: [],
            })),
          },
        } as any,
      ],
    });

    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /^Companions$/i }));

    expect(screen.getByText(/Unscanned \(3 in catalog\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/did not include companion data\. Update/i),
    ).toBeInTheDocument();
  });

  it("displays companion levels (including Max Lv 20) and shared gear quality badges on the paper-doll", () => {
    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    // Roster cards and paper-doll show levels
    expect(screen.getAllByText(/Lv 20 \/ 20/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Level 20 \/ 20/i)).toBeInTheDocument();
    expect(screen.getByText("Lv 12")).toBeInTheDocument();
    expect(screen.getAllByText(/^Max$/i).length).toBeGreaterThanOrEqual(2);

    // Quality labels appear directly on equipped companion slot rows
    expect(screen.getAllByText("Epic").length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText("Superior").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Fine").length).toBeGreaterThanOrEqual(1);

    // Selecting Bastian shows Lv 12 / 20 on the paper-doll
    fireEvent.click(screen.getByText("Bastian Hallix").closest("button")!);
    expect(screen.getByText(/Level 12 \/ 20/i)).toBeInTheDocument();
  });

  it("reports 3/8 owned and 5/8 not owned per character even when all 8 are account_unlocked", () => {
    const eightCompanions = [
      { def_id: 1, slug: "bastian-hallix", name: "Bastian Hallix", unlocked: true, account_unlocked: true, is_active: false, level: 20 },
      { def_id: 2, slug: "mirri-elendis", name: "Mirri Elendis", unlocked: true, account_unlocked: true, is_active: false, level: 20 },
      { def_id: 6, slug: "isobel-veloise", name: "Isobel Veloise", unlocked: true, account_unlocked: true, is_active: true, level: 20, equipment: [
        { slot: 0, slot_key: "head", slot_name: "Head", name: "Isobel Gold Helm", quality: 5, quality_name: "Legendary", weight: "Heavy", item_type: "Armor", sub_type: "Heavy Armor" },
        { slot: 2, slot_key: "chest", slot_name: "Chest", name: "Isobel Blue Jack", quality: 3, quality_name: "Superior", weight: "Medium", item_type: "Armor", sub_type: "Medium Armor" },
      ] },
      { def_id: 5, slug: "ember", name: "Ember", unlocked: false, account_unlocked: true, is_active: false },
      { def_id: 8, slug: "sharp-as-night", name: "Sharp-as-Night", unlocked: false, account_unlocked: true, is_active: false },
      { def_id: 9, slug: "azandar-al-cybiades", name: "Azandar al-Cybiades", unlocked: false, account_unlocked: true, is_active: false },
      { def_id: 12, slug: "tanlorin", name: "Tanlorin", unlocked: false, account_unlocked: true, is_active: false },
      { def_id: 13, slug: "zerith-var", name: "Zerith-var", unlocked: false, account_unlocked: true, is_active: false },
    ];

    useCharacterStore.setState({
      characters: [
        {
          ...sampleCharacter,
          name: "Kylia Stomaire",
          equipment: [
            { slot: 0, slot_key: "head", slot_name: "Head", name: "Player Gold Helm", quality: 5, quality_name: "Legendary" },
            { slot: 2, slot_key: "chest", slot_name: "Chest", name: "Player Blue Jack", quality: 3, quality_name: "Superior" },
          ],
          companions: {
            active_id: 6,
            active_slug: "isobel-veloise",
            active_name: "Isobel Veloise",
            scanned: true,
            unlocked_count: 3,
            total_count: 8,
            roster: eightCompanions,
          },
        } as any,
      ],
    });

    render(<CharactersView />);

    // Verify player PaperDoll Gold & Blue classes
    fireEvent.click(screen.getByRole("button", { name: /Gear \(2\)/i }));
    const playerGoldClass = screen.getByText("Player Gold Helm").closest("button")!.className;
    const playerBlueClass = screen.getByText("Player Blue Jack").closest("button")!.className;
    expect(playerGoldClass).toContain("border-amber-400");
    expect(playerBlueClass).toContain("border-sky-400");

    // Verify Companions tab shows 3/8 owned and 5/8 not owned
    fireEvent.click(screen.getByRole("button", { name: /Companions \(3\/8\)/i }));
    expect(screen.getByText("3/8 Owned")).toBeInTheDocument();
    expect(screen.getByText("5/8 Not Owned")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Owned \(3\)$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Not Owned \(5\)$/i })).toBeInTheDocument();

    // Verify CompanionPaperDoll uses identical shared Gold & Blue classes
    const compGoldClass = screen.getByText("Isobel Gold Helm").closest("button")!.className;
    const compBlueClass = screen.getByText("Isobel Blue Jack").closest("button")!.className;
    expect(compGoldClass).toContain("border-amber-400");
    expect(compBlueClass).toContain("border-sky-400");
  });

  it("refreshes characters when characters-data-updated event is emitted", () => {
    render(<CharactersView />);
    expect(mockRefreshAll).toHaveBeenCalledTimes(1);

    const calls = vi.mocked(EventsOn).mock.calls;
    const dataUpdatedCall = calls.find(([ev]) => ev === "characters-data-updated");
    expect(dataUpdatedCall).toBeDefined();
    const handler = dataUpdatedCall![1] as () => void;
    handler();

    expect(mockRefreshAll).toHaveBeenCalledTimes(2);
  });

  it("displays tags as a tag cloud by default and reveals TagInput on Edit / Add tags", async () => {
    useCharacterStore.setState({
      characters: [
        {
          ...sampleCharacter,
          key: "char:NA-Valmorian",
          name: "Valmorian",
          tags: ["role:dps", "environment:pve"],
          role: "dps",
          environment: "pve",
        } as any,
        {
          ...sampleCharacter,
          key: "char:NA-Untagged",
          name: "UntaggedAlt",
          tags: [],
          role: "",
          environment: "",
        } as any,
      ],
      selectedKey: "char:NA-Valmorian",
    });

    render(<CharactersView />);

    // Default state shows tag cloud without the Add tag... combobox
    expect(screen.getByTestId("character-tag-cloud")).toBeInTheDocument();
    expect(screen.getAllByText("dps").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("pve").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByLabelText("Character Tags")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove tag role:dps" }),
    ).not.toBeInTheDocument();

    // Click Edit to reveal the TagInput editor
    fireEvent.click(
      screen.getByRole("button", { name: /Edit character tags/i }),
    );
    expect(screen.getByLabelText("Character Tags")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Remove tag role:dps" }),
    );
    expect(mockSetCharacterTags).toHaveBeenCalledWith("char:NA-Valmorian", [
      "environment:pve",
    ]);

    const tagInput = screen.getByLabelText("Character Tags");
    fireEvent.change(tagInput, { target: { value: "trial-ready" } });
    fireEvent.keyDown(tagInput, { key: "," });

    expect(mockSetCharacterTags).toHaveBeenCalledWith("char:NA-Valmorian", [
      "role:dps",
      "environment:pve",
      "trial-ready",
    ]);

    // Click Done to collapse back to the tag cloud
    fireEvent.click(screen.getByRole("button", { name: /^Done$/i }));
    expect(screen.queryByLabelText("Character Tags")).not.toBeInTheDocument();
    expect(screen.getByTestId("character-tag-cloud")).toBeInTheDocument();

    // Switch to untagged character -> shows Add tags link and opens TagInput on click
    fireEvent.click(screen.getByText("UntaggedAlt").closest("button")!);
    const addTagsBtn = await screen.findByRole("button", {
      name: /Add character tags/i,
    });
    expect(addTagsBtn).toHaveTextContent(/Add tags/i);
    fireEvent.click(addTagsBtn);
    expect(screen.getByLabelText("Character Tags")).toBeInTheDocument();
  });

  it("renders bundled companion portraits even when remote_media is disabled", () => {
    useSettingsStore.setState({
      config: { load_remote_media: false } as any,
    });

    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    const isobelPortraits = screen.getAllByAltText("Isobel Veloise");
    expect(isobelPortraits.length).toBeGreaterThanOrEqual(2);
    isobelPortraits.forEach((img) => {
      expect(img.getAttribute("src")).toBeTruthy();
    });
  });

  it("filters character roster by tag, untagged, and search query", () => {
    useCharacterStore.setState({
      characters: [
        {
          ...sampleCharacter,
          key: "char:NA-Valmorian",
          name: "Valmorian",
          tags: ["role:dps", "environment:pve"],
        } as any,
        {
          ...sampleCharacter,
          key: "char:NA-Lyra",
          name: "Lyra",
          tags: ["role:tank", "environment:pvp", "trial-lead"],
        } as any,
        {
          ...sampleCharacter,
          key: "char:NA-Alt",
          name: "UntaggedAlt",
          tags: [],
        } as any,
      ],
      selectedKey: "char:NA-Valmorian",
    });

    render(<CharactersView />);

    const tagFilterSelect = screen.getByLabelText("Filter by character tag");

    // Filter by role:tank
    fireEvent.change(tagFilterSelect, { target: { value: "role:tank" } });
    expect(screen.getAllByText("Lyra").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("UntaggedAlt")).not.toBeInTheDocument();

    // Filter by Untagged
    fireEvent.change(tagFilterSelect, { target: { value: "untagged" } });
    expect(screen.getAllByText("UntaggedAlt").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Lyra")).not.toBeInTheDocument();

    // Reset filter and search by custom tag
    fireEvent.change(tagFilterSelect, { target: { value: "all" } });
    const searchInput = screen.getByPlaceholderText(
      /Search characters, class, race, tags/i,
    );
    fireEvent.change(searchInput, { target: { value: "trial-lead" } });
    expect(screen.getAllByText("Lyra").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Valmorian")).not.toBeInTheDocument();
  });

  it("opens the Auto-Switch modal from the Characters header button", () => {
    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Auto-Switch/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Automatic Profile Switching/i }),
    ).toBeInTheDocument();
  });

  it("displays active mount and non-combat pet and persists per-character hide/show toggles", async () => {
    const mockUpdateConfig = vi.fn().mockImplementation(async (updates: any) => {
      const prev = useSettingsStore.getState().config || {};
      useSettingsStore.setState({
        config: { ...prev, ...updates } as any,
      });
    });

    useSettingsStore.setState({
      config: {
        load_remote_media: true,
        hidden_mount_pet_characters: [],
      } as any,
      updateConfig: mockUpdateConfig,
    });

    const charA = {
      ...sampleCharacter,
      key: "char:NA Megaserver-Valmorian",
      name: "Valmorian",
      active_mount: {
        category: "mount",
        id: 1234,
        name: "Senche-Raht",
        icon_url: "https://eso-hub.com/storage/icons/mount_senche_raht.png",
      },
      active_non_combat_pet: {
        category: "non_combat_pet",
        id: 5678,
        name: "Bantam Guar",
        icon_url: "https://eso-hub.com/storage/icons/pet_bantam_guar.png",
      },
    };
    const charB = {
      ...sampleCharacter,
      key: "char:NA Megaserver-Lyra",
      name: "Lyra",
      active_mount: {
        category: "mount",
        id: 2222,
        name: "White Mane Horse",
        icon_url: "https://eso-hub.com/storage/icons/mount_horse_white.png",
      },
      active_non_combat_pet: {
        category: "non_combat_pet",
        id: 3333,
        name: "Pocket Mammoth",
        icon_url: "https://eso-hub.com/storage/icons/pet_pocket_mammoth.png",
      },
    };

    useCharacterStore.setState({
      characters: [charA as any, charB as any],
      selectedKey: charA.key,
    });

    render(<CharactersView />);

    const heroBadges = screen.getByTestId("active-character-badges-hero");
    expect(within(heroBadges).getByText("Senche-Raht")).toBeInTheDocument();
    expect(within(heroBadges).getByText("Bantam Guar")).toBeInTheDocument();
    expect(screen.getAllByText("Senche-Raht")).toHaveLength(2);
    expect(screen.getAllByText("Bantam Guar")).toHaveLength(2);

    // Hide on Character A
    fireEvent.click(screen.getByRole("button", { name: /^Hide$/i }));
    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        hidden_mount_pet_characters: [charA.key],
      });
    });
    expect(screen.queryByText("Senche-Raht")).not.toBeInTheDocument();
    expect(screen.queryByText("Bantam Guar")).not.toBeInTheDocument();
    expect(within(heroBadges).getByText("Isobel Veloise")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Show Active Mount & Pet/i }),
    ).toBeInTheDocument();

    // Switch to Character B — remains expanded and visible in hero and roster card
    fireEvent.click(screen.getByText("Lyra").closest("button")!);
    act(() => {
      useCharacterStore.setState({ selectedKey: charB.key });
    });
    await waitFor(() => {
      const updatedHeroBadges = screen.getByTestId("active-character-badges-hero");
      expect(
        within(updatedHeroBadges).getByText("White Mane Horse"),
      ).toBeInTheDocument();
      expect(
        within(updatedHeroBadges).getByText("Pocket Mammoth"),
      ).toBeInTheDocument();
    });

    // Switch back to Character A and re-show
    act(() => {
      useCharacterStore.setState({ selectedKey: charA.key });
    });
    const showBtn = await screen.findByRole("button", {
      name: /Show Active Mount & Pet/i,
    });
    fireEvent.click(showBtn);
    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        hidden_mount_pet_characters: [],
      });
    });
    expect(
      within(screen.getByTestId("active-character-badges-hero")).getByText(
        "Senche-Raht",
      ),
    ).toBeInTheDocument();
  });

  it("displays unified active companion, mount, and pet badges across hero and roster card, gates remote media, and navigates on companion click", () => {
    render(<CharactersView />);

    const heroBadges = screen.getByTestId("active-character-badges-hero");
    expect(within(heroBadges).getByText("Active Companion")).toBeInTheDocument();
    expect(within(heroBadges).getByText("Isobel Veloise")).toBeInTheDocument();
    expect(within(heroBadges).getByText("Active Mount")).toBeInTheDocument();
    expect(
      within(heroBadges).getByText("Potentate Halcyon Senche"),
    ).toBeInTheDocument();
    expect(within(heroBadges).getByText("Non-Combat Pet")).toBeInTheDocument();
    expect(
      within(heroBadges).getByText("Mirrormoor Mudcrab"),
    ).toBeInTheDocument();

    // Roster card shows compact badges with descriptive tooltips
    expect(
      screen.getByTitle("Active companion: Isobel Veloise"),
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("Active mount: Potentate Halcyon Senche"),
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("Active non-combat pet: Mirrormoor Mudcrab"),
    ).toBeInTheDocument();

    // Remote mount/pet thumbnails render when remote_media is enabled
    expect(
      within(heroBadges).getByAltText("Potentate Halcyon Senche"),
    ).toBeInTheDocument();
    expect(
      within(heroBadges).getByAltText("Mirrormoor Mudcrab"),
    ).toBeInTheDocument();

    // Clicking the Active Companion hero badge opens the Companions tab
    fireEvent.click(
      within(heroBadges).getByRole("button", {
        name: /Active Companion: Isobel Veloise/i,
      }),
    );
    expect(screen.getByText("2/3 Owned")).toBeInTheDocument();

    // Disabling remote_media suppresses remote mount/pet images while keeping bundled companion portrait and names
    act(() => {
      useSettingsStore.setState({
        config: { load_remote_media: false } as any,
      });
    });
    expect(
      within(heroBadges).queryByAltText("Potentate Halcyon Senche"),
    ).not.toBeInTheDocument();
    expect(
      within(heroBadges).queryByAltText("Mirrormoor Mudcrab"),
    ).not.toBeInTheDocument();
    expect(
      within(heroBadges).getByAltText("Isobel Veloise"),
    ).toBeInTheDocument();
    expect(
      within(heroBadges).getByText("Potentate Halcyon Senche"),
    ).toBeInTheDocument();
  });
});
