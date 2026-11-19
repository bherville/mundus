import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { CharactersView } from "./CharactersView";
import { useCharacterStore } from "../stores/characterStore";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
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
      loading: false,
      loadingScreenshots: false,
      error: null,
      refreshAll: mockRefreshAll,
      fetchScreenshots: mockFetchScreenshots,
    });
  });

  it("renders roster, stats, gear paper-doll, and appearance tabs", async () => {
    render(<CharactersView />);

    expect(screen.getAllByText("Valmorian").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/34,200/)).toBeInTheDocument();

    // Switch to Gear paper-doll
    fireEvent.click(screen.getByRole("button", { name: /Gear \(1\)/i }));
    expect(screen.getAllByText("Zaan's Visage").length).toBeGreaterThanOrEqual(1);
    const img = screen.getByAltText("Zaan's Visage");
    expect(img).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/gear_monster_zaan_head_a.png",
    );

    // Inspect item detail panel on slot click
    fireEvent.click(screen.getByText("Zaan's Visage").closest("button")!);
    expect(screen.getByText("Divines")).toBeInTheDocument();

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

  it("displays active companion, unlocked vs locked roster, and companion gear paper-doll colored by type and weight", () => {
    render(<CharactersView />);

    // Hero badge & overview summary show active companion
    expect(
      screen.getByRole("button", { name: /Active Companion: Isobel Veloise/i }),
    ).toBeInTheDocument();

    // Open Companions tab
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    // Ownership roster shows Has vs Does Not Have
    expect(screen.getAllByText("Isobel Veloise").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Bastian Hallix")).toBeInTheDocument();
    expect(screen.getByText("Ember")).toBeInTheDocument();

    // Filter to Does Not Have (locked)
    fireEvent.click(screen.getByRole("button", { name: /Does Not Have \(1\)/i }));
    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(screen.queryByText("Bastian Hallix")).not.toBeInTheDocument();

    // Reset filter to All
    fireEvent.click(screen.getByRole("button", { name: /^All \(3\)$/i }));

    // Companion Gear Paper-Doll displays traits and color classes by type and weight
    const helmBtn = screen.getByText("Companion's Helm").closest("button")!;
    expect(helmBtn.className).toContain("border-rose-400"); // Heavy Armor

    const jackBtn = screen.getByText("Companion's Jack").closest("button")!;
    expect(jackBtn.className).toContain("border-emerald-400"); // Medium Armor

    const shoesBtn = screen.getByText("Companion's Shoes").closest("button")!;
    expect(shoesBtn.className).toContain("border-sky-400"); // Light Armor

    const neckBtn = screen.getByText("Companion's Necklace").closest("button")!;
    expect(neckBtn.className).toContain("border-violet-400"); // Jewelry

    const swordBtn = screen.getByText("Companion's Sword").closest("button")!;
    expect(swordBtn.className).toContain("border-amber-400"); // Weapon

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
          },
        } as any,
      ],
    });

    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    expect(
      screen.getByText(/did not include companion data\. Update/i),
    ).toBeInTheDocument();
  });

  it("displays companion levels (including Max Lv 20) and gear quality badges on the paper-doll", () => {
    render(<CharactersView />);
    fireEvent.click(screen.getByRole("button", { name: /Companions \(2\/3\)/i }));

    // Roster cards and paper-doll show levels
    expect(screen.getAllByText(/Lv 20 \/ 20/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Level 20 \/ 20/i)).toBeInTheDocument();
    expect(screen.getByText("Lv 12")).toBeInTheDocument();
    expect(screen.getAllByText(/^Max$/i).length).toBeGreaterThanOrEqual(2);

    // Quality labels appear directly on equipped companion slot rows
    expect(screen.getAllByText("Epic").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("Superior")).toBeInTheDocument();
    expect(screen.getByText("Fine")).toBeInTheDocument();

    // Selecting Bastian shows Lv 12 / 20 on the paper-doll
    fireEvent.click(screen.getByText("Bastian Hallix").closest("button")!);
    expect(screen.getByText(/Level 12 \/ 20/i)).toBeInTheDocument();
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
});
