export type CurrencyType =
  | "gold"
  | "alliance_points"
  | "tel_var"
  | "archival_fortunes";

export interface VendorItemPrice {
  amount: number;
  currency: CurrencyType;
}

export interface VendorItem {
  id: string;
  name: string;
  category: string;
  set_name?: string;
  slot?: string;
  bind_type?: string;
  quality?: string;
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  notes?: string;
  description?: string;
  bonuses?: string[];
  dimensions?: string;
  source_info?: string;
  armor_type?: string;
  is_new_to_vendor?: boolean;
  total_appearances?: number;
  last_seen_at?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;
}

export interface VendorRotation {
  vendor_id: string;
  rotation_id: string;
  start_time: string;
  end_time: string;
  items: VendorItem[];
  source_url?: string;
  updated_at?: string;
}

export interface VendorItemDetails {
  item_url: string;
  name: string;
  quality?: string;
  bind_type?: string;
  category?: string;
  set_name?: string;
  slot?: string;
  armor_type?: string;
  description?: string;
  bonuses?: string[];
  dimensions?: string;
  source_info?: string;
  icon_url?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;
  updated_at: string;
}

export interface VendorMetadata {
  id: string;
  name: string;
  title: string;
  location: string;
  zone: string;
  schedule: "weekend" | "tuesday";
  currencies: CurrencyType[];
  description: string;
}

export const CANONICAL_VENDORS: VendorMetadata[] = [
  {
    id: "golden_vendor",
    name: "Adhazabi Aba-daro",
    title: "The Golden",
    location: "Alliance Border Gates",
    zone: "Cyrodiil",
    schedule: "weekend",
    currencies: ["gold", "alliance_points"],
    description:
      "Appears on weekends in Cyrodiil selling gold Monster Helms/Shoulders and CP160 PvP/Overland jewelry.",
  },
  {
    id: "golden_assistant",
    name: "Dalvin Lindres",
    title: "The Golden's Assistant",
    location: "Alliance Border Gates",
    zone: "Cyrodiil",
    schedule: "weekend",
    currencies: ["gold", "alliance_points"],
    description:
      "Accompanies The Golden during Cyrodiil overflow rotations, selling additional CP160 gold PvP jewelry.",
  },
  {
    id: "luxury_furnisher",
    name: "Zanil Theran",
    title: "Luxury Furnisher",
    location:
      "Cicero's Food & General Goods (Hollow City) / Belkarth Festival Grounds (Craglorn)",
    zone: "Coldharbour / Craglorn",
    schedule: "weekend",
    currencies: ["gold"],
    description:
      "Appears on weekends selling exclusive luxury home furnishings, flora, and statues.",
  },
  {
    id: "filer_ool",
    name: "Filer Ool",
    title: "Archival Fortune Merchant",
    location: "Infinite Archive Index",
    zone: "Apocrypha",
    schedule: "tuesday",
    currencies: ["archival_fortunes"],
    description:
      "Rotates weekly on Tuesday offering antiquity leads, class scripts, style pages, and companion gear.",
  },
  {
    id: "tel_var_merchant",
    name: "Tel Var Equipment Merchant",
    title: "Tel Var Merchant",
    location: "Alliance Sewer Bases",
    zone: "Imperial City Sewers",
    schedule: "tuesday",
    currencies: ["tel_var"],
    description:
      "Rotates weekly on Tuesday selling Imperial City set lockboxes, leads, and rare wares.",
  },
  {
    id: "script_vendor",
    name: "Chronicler Firandil",
    title: "Scholarium Script Merchant",
    location: "The Scholarium",
    zone: "Eyevea",
    schedule: "tuesday",
    currencies: ["gold"],
    description:
      "Rotates weekly on Tuesday selling Grimoires and Scribing scripts (Focus, Signature, Affix).",
  },
];

export interface ScheduleStatus {
  isActive: boolean;
  formattedDuration: string;
  nextResetIso: string;
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return "0m";
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return `${days}d ${hours.toString().padStart(2, "0")}h ${minutes
      .toString()
      .padStart(2, "0")}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  }
  return `${minutes}m`;
}

export function getScheduleStatus(
  schedule: "weekend" | "tuesday",
  now: Date = new Date(),
): ScheduleStatus {
  if (schedule === "weekend") {
    const daysSinceSaturday = (now.getUTCDay() - 6 + 7) % 7;
    const saturdayMidnight = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceSaturday,
      0,
      0,
      0,
    );
    const mondayNoon = saturdayMidnight + 2 * 86_400_000 + 12 * 3_600_000;
    const nowMs = now.getTime();
    if (nowMs >= saturdayMidnight && nowMs < mondayNoon) {
      return {
        isActive: true,
        formattedDuration: formatDuration(mondayNoon - nowMs),
        nextResetIso: new Date(mondayNoon).toISOString(),
      };
    }
    const nextSaturday = saturdayMidnight + 7 * 86_400_000;
    const target = nowMs < saturdayMidnight ? saturdayMidnight : nextSaturday;
    return {
      isActive: false,
      formattedDuration: formatDuration(target - nowMs),
      nextResetIso: new Date(target).toISOString(),
    };
  }

  // Tuesday 10:00 UTC weekly reset
  const daysSinceTuesday = (now.getUTCDay() - 2 + 7) % 7;
  let lastReset = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - daysSinceTuesday,
    10,
    0,
    0,
  );
  if (now.getTime() < lastReset) {
    lastReset -= 7 * 86_400_000;
  }
  const nextReset = lastReset + 7 * 86_400_000;
  return {
    isActive: true,
    formattedDuration: formatDuration(nextReset - now.getTime()),
    nextResetIso: new Date(nextReset).toISOString(),
  };
}
