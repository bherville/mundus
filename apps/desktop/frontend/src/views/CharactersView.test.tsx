import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { CharactersView } from "./CharactersView";
import { useCharacterStore } from "../stores/characterStore";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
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
});
