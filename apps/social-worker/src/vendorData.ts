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

export function getBaselineVendorRotations(): VendorRotation[] {
  // Current active cycles (November 2026 / 2026-W46)
  const weekendStart = "2026-11-13T00:00:00Z";
  const weekendEnd = "2026-11-16T12:00:00Z";
  const tuesdayStart = "2026-11-10T10:00:00Z";
  const tuesdayEnd = "2026-11-17T10:00:00Z";
  const updatedAt = "2026-11-14T00:00:00Z";

  return [
    {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W46",
      start_time: weekendStart,
      end_time: weekendEnd,
      updated_at: updatedAt,
      source_url: "https://benevolentbowd.ca/",
      items: [
        {
          id: "deadly-strike-ring",
          name: "Ring of the Deadly Strike",
          category: "PvP Jewelry",
          set_name: "Deadly Strike",
          slot: "Ring",
          bind_type: "Bind on Equip",
          prices: [
            { amount: 250000, currency: "gold" },
            { amount: 375000, currency: "alliance_points" },
          ],
        },
        {
          id: "plaguebreak-ring",
          name: "Plaguebreak Ring",
          category: "PvP Jewelry",
          set_name: "Plaguebreak",
          slot: "Ring",
          bind_type: "Bind on Equip",
          prices: [
            { amount: 250000, currency: "gold" },
            { amount: 375000, currency: "alliance_points" },
          ],
        },
        {
          id: "rallying-cry-ring",
          name: "Rallying Cry Ring",
          category: "PvP Jewelry",
          set_name: "Rallying Cry",
          slot: "Ring",
          bind_type: "Bind on Equip",
          prices: [
            { amount: 250000, currency: "gold" },
            { amount: 375000, currency: "alliance_points" },
          ],
        },
        {
          id: "maras-balm-ring",
          name: "Mara's Balm Ring",
          category: "PvP Jewelry",
          set_name: "Mara's Balm",
          slot: "Ring",
          bind_type: "Bind on Equip",
          prices: [
            { amount: 250000, currency: "gold" },
            { amount: 375000, currency: "alliance_points" },
          ],
        },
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
  ];
}

export function getBaselineVendorHistory(vendorId: string): VendorRotation[] {
  const current = getBaselineVendorRotations().find((r) => r.vendor_id === vendorId);
  const previousWeekendStart = "2026-11-06T00:00:00Z";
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

  return pastRotations[vendorId] || (current ? [current] : []);
}
