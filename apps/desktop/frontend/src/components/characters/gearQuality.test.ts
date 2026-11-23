import { describe, it, expect } from "vitest";
import {
  COMPANION_QUALITY_LEGEND,
  GEAR_QUALITY_LEGEND,
  NEUTRAL_GEAR_TAG_CLASS,
  compareGearQuality,
  getGearQualityStyle,
  getGearTypeWeightLabel,
  resolveGearTypeWeightKey,
  summarizeGearQualities,
  summarizeGearTypeWeights,
} from "./gearQuality";

describe("gearQuality shared ESO styling", () => {
  it("maps Green (2), Blue (3), Purple (4), and Gold (5) to canonical ESO quality colors", () => {
    const fine = getGearQualityStyle(2);
    expect(fine.label).toBe("Fine");
    expect(fine.colorName).toBe("Green");
    expect(fine.cardClass).toContain("border-emerald-400");
    expect(fine.textClass).toContain("text-emerald-300");

    const superior = getGearQualityStyle(3);
    expect(superior.label).toBe("Superior");
    expect(superior.colorName).toBe("Blue");
    expect(superior.cardClass).toContain("border-sky-400");
    expect(superior.textClass).toContain("text-sky-300");

    const epic = getGearQualityStyle(4);
    expect(epic.label).toBe("Epic");
    expect(epic.colorName).toBe("Purple");
    expect(epic.cardClass).toContain("border-purple-400");
    expect(epic.textClass).toContain("text-purple-300");

    const legendary = getGearQualityStyle(5);
    expect(legendary.label).toBe("Legendary");
    expect(legendary.colorName).toBe("Gold");
    expect(legendary.cardClass).toContain("border-amber-400");
    expect(legendary.textClass).toContain("text-amber-300");
  });

  it("includes all 4 companion quality tiers in COMPANION_QUALITY_LEGEND", () => {
    expect(COMPANION_QUALITY_LEGEND.map((q) => q.quality)).toEqual([2, 3, 4, 5]);
    expect(COMPANION_QUALITY_LEGEND.map((q) => q.colorName)).toEqual([
      "Green",
      "Blue",
      "Purple",
      "Gold",
    ]);
  });

  it("includes Normal through Legendary in GEAR_QUALITY_LEGEND and recognizes backup weapons", () => {
    expect(GEAR_QUALITY_LEGEND.map((q) => q.quality)).toEqual([1, 2, 3, 4, 5]);
    expect(
      resolveGearTypeWeightKey({ slot_key: "backup_main", name: "Inferno Staff" } as any),
    ).toBe("weapon");
    expect(
      resolveGearTypeWeightKey({ slot_key: "backup_off", name: "Dagger" } as any),
    ).toBe("weapon");
  });

  it("falls back to qualityName when numeric quality is omitted", () => {
    expect(getGearQualityStyle(undefined, "Legendary").quality).toBe(5);
    expect(getGearQualityStyle(undefined, "Epic").quality).toBe(4);
    expect(getGearQualityStyle(undefined, "Superior").quality).toBe(3);
    expect(getGearQualityStyle(undefined, "Fine").quality).toBe(2);
    expect(getGearQualityStyle(0).label).toBe("Trash");
    expect(getGearQualityStyle(1).label).toBe("Normal");
  });

  it("keeps armor weight as an independent neutral tag that never alters quality color", () => {
    const blueMedium = {
      slot: 2,
      slot_key: "chest",
      slot_name: "Chest",
      name: "Companion's Jack",
      quality: 3,
      quality_name: "Superior",
      weight: "Medium",
      item_type: "Armor",
      sub_type: "Medium Armor",
    } as any;

    const purpleHeavy = {
      slot: 0,
      slot_key: "head",
      slot_name: "Head",
      name: "Companion's Helm",
      quality: 4,
      quality_name: "Epic",
      weight: "Heavy",
      item_type: "Armor",
      sub_type: "Heavy Armor",
    } as any;

    expect(getGearQualityStyle(blueMedium.quality).cardClass).toContain(
      "border-sky-400",
    );
    expect(resolveGearTypeWeightKey(blueMedium)).toBe("medium");
    expect(getGearTypeWeightLabel(blueMedium)).toBe("Medium");

    expect(getGearQualityStyle(purpleHeavy.quality).cardClass).toContain(
      "border-purple-400",
    );
    expect(resolveGearTypeWeightKey(purpleHeavy)).toBe("heavy");
    expect(getGearTypeWeightLabel(purpleHeavy)).toBe("Heavy");

    const weightSummary = summarizeGearTypeWeights([blueMedium, purpleHeavy]);
    expect(weightSummary.every((w) => w.badgeClass === NEUTRAL_GEAR_TAG_CLASS)).toBe(
      true,
    );

    expect(compareGearQuality(blueMedium, purpleHeavy)).toBeGreaterThan(0);
    const qualitySummary = summarizeGearQualities([blueMedium, purpleHeavy]);
    expect(qualitySummary.map((q) => q.style.label)).toEqual([
      "Epic",
      "Superior",
    ]);
  });
});
