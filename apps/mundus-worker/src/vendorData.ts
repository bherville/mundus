import { computeRotationAppearances } from "./scraper";

export interface VendorItemPrice {
  amount: number;
  currency: "gold" | "alliance_points" | "tel_var" | "archival_fortunes";
}

export interface VendorItem {
  id: string;
  name: string;
  category: string;
  set_name?: string;
  slot?: string;
  bind_type?: string;
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  notes?: string;
}

export interface VendorRotation {
  vendor_id: string;
  rotation_id: string;
  start_time: string;
  end_time: string;
  items: VendorItem[];
  source_url?: string;
  updated_at: string;
}

const PVP_RING_PRICE: VendorItemPrice[] = [
  { amount: 250000, currency: "gold" },
  { amount: 375000, currency: "alliance_points" },
];

function makePvPRing(
  id: string,
  name: string,
  setName: string,
  trait: string,
): VendorItem {
  return {
    id,
    name: `${name} (${trait})`,
    category: "PvP Jewelry",
    set_name: setName,
    slot: "Ring",
    bind_type: "Bind on Equip",
    prices: PVP_RING_PRICE,
  };
}

export function getBaselineVendorRotations(): VendorRotation[] {
  // Current active cycles (November 2026 / 2026-W46 - Whitestrake's Mayhem)
  const weekendStart = "2026-11-14T00:00:00Z";
  const weekendEnd = "2026-11-16T12:00:00Z";
  const tuesdayStart = "2026-11-10T10:00:00Z";
  const tuesdayEnd = "2026-11-17T10:00:00Z";
  const updatedAt = "2026-11-14T00:00:00Z";

  const goldenItems: VendorItem[] = [
    // Monster sets
    {
      id: "zaan-helm",
      name: "Zaan's Helm",
      category: "Monster Set",
      set_name: "Zaan",
      slot: "Head",
      bind_type: "Bind on Pickup",
      prices: [
        { amount: 100000, currency: "gold" },
        { amount: 200000, currency: "alliance_points" },
      ],
    },
    {
      id: "iceheart-shoulders",
      name: "Iceheart's Epaulets",
      category: "Monster Set",
      set_name: "Iceheart",
      slot: "Shoulders",
      bind_type: "Bind on Pickup",
      prices: [
        { amount: 100000, currency: "gold" },
        { amount: 200000, currency: "alliance_points" },
      ],
    },
    // Whitestrake's Mayhem Cyrodiil Gold Rings
    makePvPRing("affliction-ring", "Affliction Ring", "Affliction", "Healthy"),
    makePvPRing(
      "alessian-order-ring",
      "Alessian Order Ring",
      "Alessian Order",
      "Healthy",
    ),
    makePvPRing(
      "almalexias-mercy-ring",
      "Almalexia's Mercy Ring",
      "Almalexia's Mercy",
      "Arcane",
    ),
    makePvPRing(
      "arkays-charity-ring",
      "Arkay's Charity Ring",
      "Arkay's Charity",
      "Arcane",
    ),
    makePvPRing(
      "baan-dars-blessing-ring",
      "Baan Dar's Blessing Ring",
      "Baan Dar's Blessing",
      "Healthy",
    ),
    makePvPRing(
      "bastion-of-heartland-ring",
      "Bastion of the Heartland Ring",
      "Bastion of the Heartland",
      "Healthy",
    ),
    makePvPRing(
      "battalion-defender-ring",
      "Battalion Defender Ring",
      "Battalion Defender",
      "Healthy",
    ),
    makePvPRing(
      "battlefield-acrobat-ring",
      "Battlefield Acrobat Ring",
      "Battlefield Acrobat",
      "Robust",
    ),
    makePvPRing(
      "beckoning-steel-ring",
      "Beckoning Steel Ring",
      "Beckoning Steel",
      "Healthy",
    ),
    makePvPRing(
      "blackfeather-flight-ring",
      "Blackfeather Flight Ring",
      "Blackfeather Flight",
      "Healthy",
    ),
    makePvPRing(
      "blessing-potentates-ring",
      "Blessing of the Potentates Ring",
      "Blessing of the Potentates",
      "Healthy",
    ),
    makePvPRing(
      "blunted-blades-ring",
      "Blunted Blades Ring",
      "Blunted Blades",
      "Robust",
    ),
    makePvPRing(
      "buffer-swift-ring",
      "Buffer of the Swift Ring",
      "Buffer of the Swift",
      "Arcane",
    ),
    makePvPRing(
      "crest-of-cyrodiil-ring",
      "Crest of Cyrodiil Ring",
      "Crest of Cyrodiil",
      "Healthy",
    ),
    makePvPRing(
      "curse-eater-ring",
      "Curse Eater Ring",
      "Curse Eater",
      "Arcane",
    ),
    makePvPRing(
      "dark-convergence-ring",
      "Dark Convergence Ring",
      "Dark Convergence",
      "Arcane",
    ),
    makePvPRing(
      "deadly-strike-ring",
      "Deadly Strike Ring",
      "Deadly Strike",
      "Robust",
    ),
    makePvPRing(
      "desert-rose-ring",
      "Desert Rose Ring",
      "Desert Rose",
      "Arcane",
    ),
    makePvPRing("eagle-eye-ring", "Eagle Eye Ring", "Eagle Eye", "Robust"),
    makePvPRing("elf-bane-ring", "Elf Bane Ring", "Elf Bane", "Healthy"),
    makePvPRing(
      "enervating-aura-ring",
      "Enervating Aura Ring",
      "Enervating Aura",
      "Healthy",
    ),
    makePvPRing(
      "fasallas-guile-ring",
      "Fasalla's Guile Ring",
      "Fasalla's Guile",
      "Healthy",
    ),
    makePvPRing(
      "grace-ancients-ring",
      "Grace of the Ancients Ring",
      "Grace of the Ancients",
      "Arcane",
    ),
    makePvPRing("hawks-eye-ring", "Hawk's Eye Ring", "Hawk's Eye", "Robust"),
    makePvPRing(
      "hew-and-sunder-ring",
      "Hew and Sunder Ring",
      "Hew and Sunder",
      "Robust",
    ),
    makePvPRing(
      "hrothgars-chill-ring",
      "Hrothgar's Chill Ring",
      "Hrothgar's Chill",
      "Healthy",
    ),
    makePvPRing(
      "indomitable-fury-ring",
      "Indomitable Fury Ring",
      "Indomitable Fury",
      "Arcane",
    ),
    makePvPRing(
      "judgment-akatosh-ring",
      "Judgment of Akatosh Ring",
      "Judgment of Akatosh",
      "Healthy",
    ),
    makePvPRing("kynes-kiss-ring", "Kyne's Kiss Ring", "Kyne's Kiss", "Robust"),
    makePvPRing(
      "lamp-knights-art-ring",
      "Lamp Knight's Art Ring",
      "Lamp Knight's Art",
      "Robust",
    ),
    makePvPRing(
      "languor-peryite-ring",
      "Languor of Peryite Ring",
      "Languor of Peryite",
      "Arcane",
    ),
    makePvPRing(
      "lekis-focus-ring",
      "Leki's Focus Ring",
      "Leki's Focus",
      "Robust",
    ),
    makePvPRing(
      "light-of-cyrodiil-ring",
      "Light of Cyrodiil Ring",
      "Light of Cyrodiil",
      "Arcane",
    ),
    makePvPRing(
      "maras-balm-ring",
      "Mara's Balm Ring",
      "Mara's Balm",
      "Healthy",
    ),
    makePvPRing(
      "marksman-crest-ring",
      "Marksman's Crest Ring",
      "Marksman's Crest",
      "Robust",
    ),
    makePvPRing(
      "meatbag-catapult-ring",
      "Meatbag Catapult Ring",
      "Meatbag Catapult",
      "Healthy",
    ),
    makePvPRing("morag-tong-ring", "Morag Tong Ring", "Morag Tong", "Robust"),
    makePvPRing(
      "plaguebreak-ring",
      "Plaguebreak Ring",
      "Plaguebreak",
      "Robust",
    ),
    makePvPRing(
      "rallying-cry-ring",
      "Rallying Cry Ring",
      "Rallying Cry",
      "Arcane",
    ),
    makePvPRing(
      "robes-transmutation-ring",
      "Robes of Transmutation Ring",
      "Robes of Transmutation",
      "Arcane",
    ),
    makePvPRing(
      "shadowcheater-ring",
      "Shadowcheater Ring",
      "Shadowcheater",
      "Robust",
    ),
    makePvPRing(
      "shield-of-valiant-ring",
      "Shield of the Valiant Ring",
      "Shield of the Valiant",
      "Healthy",
    ),
    makePvPRing(
      "smugglers-ring",
      "Smuggler's Ring",
      "Smuggler's Last Stand",
      "Robust",
    ),
    makePvPRing(
      "spell-strategist-ring",
      "Spell Strategist Ring",
      "Spell Strategist",
      "Arcane",
    ),
    makePvPRing(
      "steadfast-hero-ring",
      "Steadfast Hero Ring",
      "Steadfast Hero",
      "Healthy",
    ),
    makePvPRing(
      "the-juggernaut-ring",
      "The Juggernaut Ring",
      "The Juggernaut",
      "Healthy",
    ),
    makePvPRing(
      "vicious-death-ring",
      "Vicious Death Ring",
      "Vicious Death",
      "Arcane",
    ),
    makePvPRing(
      "ward-of-cyrodiil-ring",
      "Ward of Cyrodiil Ring",
      "Ward of Cyrodiil",
      "Robust",
    ),
    makePvPRing(
      "wrath-of-imperium-ring",
      "Wrath of the Imperium Ring",
      "Wrath of the Imperium",
      "Arcane",
    ),
  ];

  return computeRotationAppearances([
    {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W46",
      start_time: weekendStart,
      end_time: weekendEnd,
      updated_at: updatedAt,
      source_url: "https://benevolentbowd.ca/",
      items: goldenItems,
    },
    {
      vendor_id: "golden_assistant",
      rotation_id: "2026-W46",
      start_time: weekendStart,
      end_time: weekendEnd,
      updated_at: updatedAt,
      source_url: "https://eso-hub.com/en/vendors/dalvin-lindres",
      items: [
        {
          id: "afflicted-necklace",
          name: "Afflicted Necklace",
          category: "Cyrodiil Jewelry",
          set_name: "Afflicted",
          slot: "Necklace",
          bind_type: "Bind on Equip",
          prices: [{ amount: 375000, currency: "alliance_points" }],
        },
        {
          id: "alessian-necklace",
          name: "Alessian Necklace",
          category: "Cyrodiil Jewelry",
          set_name: "Alessian",
          slot: "Necklace",
          bind_type: "Bind on Equip",
          prices: [{ amount: 375000, currency: "alliance_points" }],
        },
      ],
    },
    {
      vendor_id: "luxury_furnisher",
      rotation_id: "2026-W46",
      start_time: weekendStart,
      end_time: weekendEnd,
      updated_at: updatedAt,
      source_url: "https://benevolentbowd.ca/",
      items: [
        {
          id: "azure-plasm-cage",
          name: "Azure Plasm Cage, Hanging",
          category: "Furnishing",
          slot: "Lighting",
          prices: [{ amount: 100000, currency: "gold" }],
        },
        {
          id: "breton-monument-mossy",
          name: "Breton Monument, Tall Mossy",
          category: "Furnishing",
          slot: "Structures",
          prices: [{ amount: 5000, currency: "gold" }],
        },
        {
          id: "coldharbour-column-skulls",
          name: "Coldharbour Column, Skulls",
          category: "Furnishing",
          slot: "Structures",
          prices: [{ amount: 15000, currency: "gold" }],
        },
        {
          id: "column-ossuary",
          name: "Column, Ossuary",
          category: "Furnishing",
          slot: "Structures",
          prices: [{ amount: 20000, currency: "gold" }],
        },
        {
          id: "mad-architect-medallion",
          name: "Mad Architect's Medallion, Diamond",
          category: "Furnishing",
          slot: "Ornamental",
          prices: [{ amount: 2500, currency: "gold" }],
        },
        {
          id: "coffin-granite",
          name: "Coffin, Granite",
          category: "Furnishing",
          slot: "Crypt",
          prices: [{ amount: 300, currency: "gold" }],
        },
        {
          id: "ossuary-altar-sacrificial",
          name: "Ossuary Altar, Sacrificial",
          category: "Furnishing",
          slot: "Structures",
          prices: [{ amount: 15000, currency: "gold" }],
        },
      ],
    },
    {
      vendor_id: "filer_ool",
      rotation_id: "2026-W46",
      start_time: tuesdayStart,
      end_time: tuesdayEnd,
      updated_at: updatedAt,
      source_url: "https://eso-hub.com/",
      items: [
        {
          id: "lead-thrassian",
          name: "Lead: Thrassian Stranglers",
          category: "Antiquity Lead",
          prices: [{ amount: 5000, currency: "archival_fortunes" }],
        },
        {
          id: "style-moras-whispers",
          name: "Bound Style Page: Mora's Whispers Epaulets",
          category: "Style Page",
          prices: [{ amount: 15000, currency: "archival_fortunes" }],
        },
        {
          id: "style-malacath",
          name: "Bound Style Page: Malacath's Band",
          category: "Style Page",
          prices: [{ amount: 15000, currency: "archival_fortunes" }],
        },
        {
          id: "companion-gear-box",
          name: "Mystery Companion Equipment",
          category: "Equipment Box",
          prices: [{ amount: 2500, currency: "archival_fortunes" }],
        },
        {
          id: "vision-voucher",
          name: "Archive Challenge Vision Voucher",
          category: "Consumable",
          prices: [{ amount: 1000, currency: "archival_fortunes" }],
        },
      ],
    },
    {
      vendor_id: "tel_var_merchant",
      rotation_id: "2026-W46",
      start_time: tuesdayStart,
      end_time: tuesdayEnd,
      updated_at: updatedAt,
      source_url: "https://eso-hub.com/",
      items: [
        {
          id: "powerful-assault-box",
          name: "Powerful Assault Lockbox",
          category: "Set Lockbox",
          set_name: "Powerful Assault",
          prices: [{ amount: 10000, currency: "tel_var" }],
        },
        {
          id: "shield-breaker-box",
          name: "Shield Breaker Lockbox",
          category: "Set Lockbox",
          set_name: "Shield Breaker",
          prices: [{ amount: 8000, currency: "tel_var" }],
        },
        {
          id: "black-rose-box",
          name: "Black Rose Lockbox",
          category: "Set Lockbox",
          set_name: "Black Rose",
          prices: [{ amount: 8000, currency: "tel_var" }],
        },
        {
          id: "meritorious-service-box",
          name: "Meritorious Service Lockbox",
          category: "Set Lockbox",
          set_name: "Meritorious Service",
          prices: [{ amount: 10000, currency: "tel_var" }],
        },
      ],
    },
    {
      vendor_id: "script_vendor",
      rotation_id: "2026-W46",
      start_time: tuesdayStart,
      end_time: tuesdayEnd,
      updated_at: updatedAt,
      source_url: "https://eso-hub.com/",
      items: [
        {
          id: "script-magic-damage",
          name: "Focus Script: Magic Damage",
          category: "Focus Script",
          slot: "Focus",
          prices: [{ amount: 10000, currency: "gold" }],
        },
        {
          id: "script-sages-remedy",
          name: "Signature Script: Sage's Remedy",
          category: "Signature Script",
          slot: "Signature",
          prices: [{ amount: 10000, currency: "gold" }],
        },
        {
          id: "script-minor-vuln",
          name: "Affix Script: Minor Vulnerability",
          category: "Affix Script",
          slot: "Affix",
          prices: [{ amount: 10000, currency: "gold" }],
        },
        {
          id: "grimoire-soul-touch",
          name: "Grimoire: Soul Touch",
          category: "Grimoire",
          prices: [{ amount: 50000, currency: "gold" }],
        },
      ],
    },
  ]);
}

export function getBaselineVendorHistory(vendorId: string): VendorRotation[] {
  const current = getBaselineVendorRotations().find(
    (r) => r.vendor_id === vendorId,
  );
  const previousWeekendStart = "2026-11-07T00:00:00Z";
  const previousWeekendEnd = "2026-11-09T12:00:00Z";
  const previousTuesdayStart = "2026-11-03T10:00:00Z";
  const previousTuesdayEnd = "2026-11-10T10:00:00Z";

  const pastRotations: Record<string, VendorRotation[]> = {
    golden_vendor: [
      ...(current ? [current] : []),
      {
        vendor_id: "golden_vendor",
        rotation_id: "2026-W45",
        start_time: previousWeekendStart,
        end_time: previousWeekendEnd,
        updated_at: "2026-11-07T00:00:00Z",
        source_url: "https://benevolentbowd.ca/",
        items: [
          {
            id: "valkyn-skoria-helm",
            name: "Valkyn Skoria's Helm",
            category: "Monster Set",
            set_name: "Valkyn Skoria",
            slot: "Head",
            prices: [
              { amount: 100000, currency: "gold" },
              { amount: 200000, currency: "alliance_points" },
            ],
          },
          {
            id: "briarheart-necklace",
            name: "Briarheart Necklace",
            category: "Overland Jewelry",
            set_name: "Briarheart",
            slot: "Necklace",
            prices: [
              { amount: 150000, currency: "gold" },
              { amount: 250000, currency: "alliance_points" },
            ],
          },
        ],
      },
    ],
    luxury_furnisher: [
      ...(current ? [current] : []),
      {
        vendor_id: "luxury_furnisher",
        rotation_id: "2026-W45",
        start_time: previousWeekendStart,
        end_time: previousWeekendEnd,
        updated_at: "2026-11-07T00:00:00Z",
        source_url: "https://benevolentbowd.ca/",
        items: [
          {
            id: "vampiric-container-liquid",
            name: "Vampiric Container, Yellow Liquid",
            category: "Furnishing",
            slot: "Lighting",
            prices: [{ amount: 40000, currency: "gold" }],
          },
        ],
      },
    ],
    filer_ool: [
      ...(current ? [current] : []),
      {
        vendor_id: "filer_ool",
        rotation_id: "2026-W45",
        start_time: previousTuesdayStart,
        end_time: previousTuesdayEnd,
        updated_at: "2026-11-04T00:00:00Z",
        source_url: "https://eso-hub.com/",
        items: [
          {
            id: "lead-ring-of-wild-hunt",
            name: "Lead: Band of Water",
            category: "Antiquity Lead",
            prices: [{ amount: 5000, currency: "archival_fortunes" }],
          },
        ],
      },
    ],
    tel_var_merchant: [
      ...(current ? [current] : []),
      {
        vendor_id: "tel_var_merchant",
        rotation_id: "2026-W45",
        start_time: previousTuesdayStart,
        end_time: previousTuesdayEnd,
        updated_at: "2026-11-04T00:00:00Z",
        source_url: "https://eso-hub.com/",
        items: [
          {
            id: "galenwe-box",
            name: "Aegis Galenwe Lockbox",
            category: "Set Lockbox",
            prices: [{ amount: 10000, currency: "tel_var" }],
          },
        ],
      },
    ],
    script_vendor: [
      ...(current ? [current] : []),
      {
        vendor_id: "script_vendor",
        rotation_id: "2026-W45",
        start_time: previousTuesdayStart,
        end_time: previousTuesdayEnd,
        updated_at: "2026-11-04T00:00:00Z",
        source_url: "https://eso-hub.com/",
        items: [
          {
            id: "script-physical-damage",
            name: "Focus Script: Physical Damage",
            category: "Focus Script",
            slot: "Focus",
            prices: [{ amount: 10000, currency: "gold" }],
          },
        ],
      },
    ],
  };

  const list = pastRotations[vendorId] || (current ? [current] : []);
  return computeRotationAppearances(list.slice().reverse()).reverse();
}

/**
 * Returns the complete set of baseline current and historical rotations
 * across all canonical vendors for admin baseline re-seeding.
 */
export function getAllBaselineHistoryRotations(): VendorRotation[] {
  const vendorIds = [
    "golden_vendor",
    "golden_assistant",
    "luxury_furnisher",
    "filer_ool",
    "tel_var_merchant",
    "script_vendor",
  ];

  const seen = new Set<string>();
  const all: VendorRotation[] = [];

  for (const vId of vendorIds) {
    for (const rot of getBaselineVendorHistory(vId)) {
      const key = `${rot.vendor_id}:${rot.rotation_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        all.push(rot);
      }
    }
  }

  // Include extra historical seed cycles from migration 0007
  const extraHistorical: VendorRotation[] = [
    {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W40",
      start_time: "2026-10-02T00:00:00Z",
      end_time: "2026-10-05T12:00:00Z",
      updated_at: "2026-10-03T00:00:00Z",
      source_url: "https://benevolentbowd.ca/",
      items: [
        {
          id: "zaan-helm",
          name: "Zaan's Helm",
          category: "Monster Set",
          set_name: "Zaan",
          slot: "Head",
          prices: [
            { amount: 100000, currency: "gold" },
            { amount: 200000, currency: "alliance_points" },
          ],
        },
        {
          id: "iceheart-shoulders",
          name: "Iceheart's Epaulets",
          category: "Monster Set",
          set_name: "Iceheart",
          slot: "Shoulders",
          prices: [
            { amount: 100000, currency: "gold" },
            { amount: 200000, currency: "alliance_points" },
          ],
        },
      ],
    },
    {
      vendor_id: "luxury_furnisher",
      rotation_id: "2025-W46",
      start_time: "2025-11-14T00:00:00Z",
      end_time: "2025-11-17T12:00:00Z",
      updated_at: "2025-11-15T00:00:00Z",
      source_url: "https://benevolentbowd.ca/",
      items: [
        {
          id: "azure-plasm-cage",
          name: "Azure Plasm Cage, Hanging",
          category: "Furnishing",
          slot: "Lighting",
          prices: [{ amount: 100000, currency: "gold" }],
        },
        {
          id: "breton-monument-mossy",
          name: "Breton Monument, Tall Mossy",
          category: "Furnishing",
          slot: "Structures",
          prices: [{ amount: 5000, currency: "gold" }],
        },
      ],
    },
    {
      vendor_id: "filer_ool",
      rotation_id: "2026-W44",
      start_time: "2026-10-27T10:00:00Z",
      end_time: "2026-11-03T10:00:00Z",
      updated_at: "2026-10-28T00:00:00Z",
      source_url: "https://eso-hub.com/",
      items: [
        {
          id: "lead-thrassian",
          name: "Lead: Thrassian Stranglers",
          category: "Antiquity Lead",
          prices: [{ amount: 5000, currency: "archival_fortunes" }],
        },
        {
          id: "style-malacath",
          name: "Bound Style Page: Malacath's Band",
          category: "Style Page",
          prices: [{ amount: 15000, currency: "archival_fortunes" }],
        },
      ],
    },
  ];

  for (const rot of extraHistorical) {
    const key = `${rot.vendor_id}:${rot.rotation_id}`;
    if (!seen.has(key)) {
      seen.add(key);
      all.push(rot);
    }
  }

  return all;
}
