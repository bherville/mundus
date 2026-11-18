export interface HistoricalAppearance {
  count: number;
  lastSeenAt: string;
}

/**
 * Historical appearance catalog of recurring ESO weekly vendor inventory.
 * Used to initialize appearance counters so that known returning items are correctly
 * recognized with their historical appearance counts, and only genuine vendor debuts
 * receive the debut badge.
 */
export const KNOWN_HISTORICAL_APPEARANCES: Record<
  string,
  Record<string, HistoricalAppearance>
> = {
  golden_vendor: {
    // Monster sets
    "zaan's helm": { count: 6, lastSeenAt: "2024-04-19T00:00:00Z" },
    "iceheart's epaulets": { count: 8, lastSeenAt: "2024-01-12T00:00:00Z" },
    "valkyn skoria's helm": { count: 9, lastSeenAt: "2023-11-03T00:00:00Z" },
    "bloodspawn's helm": { count: 10, lastSeenAt: "2023-10-20T00:00:00Z" },
    "engine guardian's helm": { count: 11, lastSeenAt: "2023-09-08T00:00:00Z" },
    "grothdarr's helm": { count: 9, lastSeenAt: "2023-08-11T00:00:00Z" },
    "maw of the infernal's helm": {
      count: 8,
      lastSeenAt: "2023-12-01T00:00:00Z",
    },
    "selene's helm": { count: 7, lastSeenAt: "2024-02-16T00:00:00Z" },
    "tremorscale's helm": { count: 9, lastSeenAt: "2023-06-16T00:00:00Z" },
    "earthgore's helm": { count: 5, lastSeenAt: "2023-05-19T00:00:00Z" },
    "chokethorn's helm": { count: 10, lastSeenAt: "2023-03-17T00:00:00Z" },
    "stormfist's helm": { count: 8, lastSeenAt: "2023-01-20T00:00:00Z" },
    "slimecraw's helm": { count: 9, lastSeenAt: "2022-11-18T00:00:00Z" },
    "illambris's helm": { count: 10, lastSeenAt: "2022-06-17T00:00:00Z" },

    // Overland Jewelry
    "briarheart necklace": { count: 7, lastSeenAt: "2023-09-15T00:00:00Z" },
    "mother's sorrow necklace": {
      count: 8,
      lastSeenAt: "2023-08-04T00:00:00Z",
    },
    "medusa necklace": { count: 5, lastSeenAt: "2023-07-07T00:00:00Z" },
    "plague doctor necklace": { count: 9, lastSeenAt: "2023-06-02T00:00:00Z" },
    "necropotence necklace": { count: 8, lastSeenAt: "2023-05-05T00:00:00Z" },
    "crafty alfiq necklace": { count: 6, lastSeenAt: "2023-04-07T00:00:00Z" },
    "war maiden necklace": { count: 8, lastSeenAt: "2023-03-03T00:00:00Z" },
    "spinners necklace": { count: 9, lastSeenAt: "2023-02-03T00:00:00Z" },
    "spriggans necklace": { count: 10, lastSeenAt: "2023-01-06T00:00:00Z" },

    // Cyrodiil & Battleground sets (Returning Mayhem rings matched by base set name or item title)
    affliction: { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    "affliction ring": { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    "alessian order": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "alessian order ring": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "almalexia's mercy": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "almalexia's mercy ring": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "arkay's charity": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "arkay's charity ring": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "baan dar's blessing": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "baan dar's blessing ring": {
      count: 7,
      lastSeenAt: "2023-07-28T00:00:00Z",
    },
    "bastion of the heartland": {
      count: 6,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "bastion of the heartland ring": {
      count: 6,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "battalion defender": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "battalion defender ring": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "battlefield acrobat": { count: 8, lastSeenAt: "2024-01-26T00:00:00Z" },
    "battlefield acrobat ring": {
      count: 8,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "beckoning steel": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "beckoning steel ring": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "blackfeather flight": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "blackfeather flight ring": {
      count: 4,
      lastSeenAt: "2023-07-28T00:00:00Z",
    },
    "blessing of the potentates": {
      count: 11,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "blessing of the potentates ring": {
      count: 11,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "blunted blades": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "blunted blades ring": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "buffer of the swift": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "buffer of the swift ring": {
      count: 9,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "crest of cyrodiil": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "crest of cyrodiil ring": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "curse eater": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "curse eater ring": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "dark convergence": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "dark convergence ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "deadly strike": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "deadly strike ring": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "desert rose": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "desert rose ring": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "eagle eye": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "eagle eye ring": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "elf bane": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "elf bane ring": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "enervating aura": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "enervating aura ring": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "fasalla's guile": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "fasalla's guile ring": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "grace of the ancients": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "grace of the ancients ring": {
      count: 10,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "hawk's eye": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "hawk's eye ring": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "hew and sunder": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "hew and sunder ring": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "hrothgar's chill": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "hrothgar's chill ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "indomitable fury": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "indomitable fury ring": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "judgment of akatosh": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "judgment of akatosh ring": {
      count: 5,
      lastSeenAt: "2023-07-28T00:00:00Z",
    },
    "kyne's kiss": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "kyne's kiss ring": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "languor of peryite": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "languor of peryite ring": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "leki's focus": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "leki's focus ring": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "light of cyrodiil": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "light of cyrodiil ring": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "mara's balm": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "mara's balm ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "marksman's crest": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "marksman's crest ring": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "meatbag catapult": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "meatbag catapult ring": { count: 4, lastSeenAt: "2023-07-28T00:00:00Z" },
    "morag tong": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "morag tong ring": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "the morag tong": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "the morag tong ring": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "nocturnal's ploy": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "nocturnal's ploy ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "oakfather's retribution": { count: 4, lastSeenAt: "2024-01-26T00:00:00Z" },
    "oakfather's retribution ring": {
      count: 4,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    plaguebreak: { count: 6, lastSeenAt: "2024-01-26T00:00:00Z" },
    "plaguebreak ring": { count: 6, lastSeenAt: "2024-01-26T00:00:00Z" },
    "rallying cry": { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    "rallying cry ring": { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    ravager: { count: 14, lastSeenAt: "2024-01-26T00:00:00Z" },
    "ravager ring": { count: 14, lastSeenAt: "2024-01-26T00:00:00Z" },
    "robes of alteration mastery": {
      count: 11,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "robes of alteration mastery ring": {
      count: 11,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "robes of transmutation": { count: 9, lastSeenAt: "2024-01-26T00:00:00Z" },
    "robes of transmutation ring": {
      count: 9,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    sentry: { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "sentry ring": { count: 10, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shadow walker": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shadow walker ring": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shared pain": { count: 4, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shared pain ring": { count: 4, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shell splitter": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shell splitter ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "shield of the valiant": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "shield of the valiant ring": {
      count: 8,
      lastSeenAt: "2023-07-28T00:00:00Z",
    },
    "siegemaster's focus": { count: 6, lastSeenAt: "2024-01-26T00:00:00Z" },
    "siegemaster's focus ring": {
      count: 6,
      lastSeenAt: "2024-01-26T00:00:00Z",
    },
    "smuggler's last stand": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "smuggler's ring": { count: 5, lastSeenAt: "2023-07-28T00:00:00Z" },
    "snake in the stars": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "snake in the stars ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "soldier of anguish": { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    "soldier of anguish ring": { count: 7, lastSeenAt: "2024-01-26T00:00:00Z" },
    "spell strategist": { count: 8, lastSeenAt: "2024-01-26T00:00:00Z" },
    "spell strategist ring": { count: 8, lastSeenAt: "2024-01-26T00:00:00Z" },
    "steadfast hero": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "steadfast hero ring": { count: 6, lastSeenAt: "2023-07-28T00:00:00Z" },
    "the arch-mage": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "the arch-mage ring": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "arch-mage": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "arch-mage ring": { count: 12, lastSeenAt: "2024-01-26T00:00:00Z" },
    "the juggernaut": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "the juggernaut ring": { count: 7, lastSeenAt: "2023-07-28T00:00:00Z" },
    "tracker's lash": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "tracker's lash ring": { count: 5, lastSeenAt: "2024-01-26T00:00:00Z" },
    "vengeance leech": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "vengeance leech ring": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "vicious death": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "vicious death ring": { count: 11, lastSeenAt: "2024-01-26T00:00:00Z" },
    "ward of cyrodiil": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "ward of cyrodiil ring": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "warrior's fury": { count: 13, lastSeenAt: "2024-01-26T00:00:00Z" },
    "warrior's fury ring": { count: 13, lastSeenAt: "2024-01-26T00:00:00Z" },
    "wrath of the imperium": { count: 8, lastSeenAt: "2023-07-28T00:00:00Z" },
    "wrath of the imperium ring": {
      count: 8,
      lastSeenAt: "2023-07-28T00:00:00Z",
    },
  },

  luxury_furnisher: {
    "azure plasm cage, hanging": {
      count: 4,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "breton monument, tall mossy": {
      count: 5,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "coldharbour column, skulls": {
      count: 4,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "column, ossuary": { count: 7, lastSeenAt: "2023-11-17T00:00:00Z" },
    "mad architect's medallion, diamond": {
      count: 3,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "coffin, granite": { count: 8, lastSeenAt: "2023-11-17T00:00:00Z" },
    "coffin lid, granite": { count: 8, lastSeenAt: "2023-11-17T00:00:00Z" },
    "necrom coffin": { count: 2, lastSeenAt: "2023-11-17T00:00:00Z" },
    "necromancer's brazier, cold-flame": {
      count: 5,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "necromancer's spire, compact": {
      count: 5,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "necromancer's spire, huge": {
      count: 5,
      lastSeenAt: "2023-11-17T00:00:00Z",
    },
    "skull candles, triple": { count: 7, lastSeenAt: "2023-11-17T00:00:00Z" },
    "tombstone, empty": { count: 6, lastSeenAt: "2023-11-17T00:00:00Z" },
    "gargoyle, spitting": { count: 5, lastSeenAt: "2023-11-17T00:00:00Z" },
    "vampire's cauldron, resplendent": {
      count: 4,
      lastSeenAt: "2023-11-10T00:00:00Z",
    },
    "candelabra, vampire": { count: 6, lastSeenAt: "2023-11-10T00:00:00Z" },
  },

  filer_ool: {
    "lead: thrassian stranglers": {
      count: 9,
      lastSeenAt: "2024-06-11T10:00:00Z",
    },
    "bound style page: malacath's band": {
      count: 4,
      lastSeenAt: "2024-02-20T10:00:00Z",
    },
    "mystery companion equipment": {
      count: 48,
      lastSeenAt: "2024-11-05T10:00:00Z",
    },
    "archive challenge vision voucher": {
      count: 48,
      lastSeenAt: "2024-11-05T10:00:00Z",
    },
    "lead: velothi ur-mage's amulet": {
      count: 5,
      lastSeenAt: "2024-04-09T10:00:00Z",
    },
    "bound style page: gaze of sithis": {
      count: 3,
      lastSeenAt: "2024-03-12T10:00:00Z",
    },
    "lead: death dealer's fete": {
      count: 6,
      lastSeenAt: "2024-05-14T10:00:00Z",
    },
    "lead: snow treaders": { count: 7, lastSeenAt: "2024-07-09T10:00:00Z" },
  },

  tel_var_merchant: {
    "powerful assault lockbox": {
      count: 52,
      lastSeenAt: "2024-11-05T10:00:00Z",
    },
    "shield breaker lockbox": { count: 52, lastSeenAt: "2024-11-05T10:00:00Z" },
    "black rose lockbox": { count: 52, lastSeenAt: "2024-11-05T10:00:00Z" },
    "meritorious service lockbox": {
      count: 52,
      lastSeenAt: "2024-11-05T10:00:00Z",
    },
  },

  script_vendor: {
    "focus script: magic damage": {
      count: 6,
      lastSeenAt: "2024-10-22T10:00:00Z",
    },
    "signature script: sage's remedy": {
      count: 5,
      lastSeenAt: "2024-10-15T10:00:00Z",
    },
    "affix script: minor vulnerability": {
      count: 7,
      lastSeenAt: "2024-10-29T10:00:00Z",
    },
    "grimoire: soul touch": { count: 8, lastSeenAt: "2024-10-08T10:00:00Z" },
  },

  golden_assistant: {
    "afflicted necklace": { count: 4, lastSeenAt: "2024-02-16T00:00:00Z" },
    "alessian necklace": { count: 3, lastSeenAt: "2024-02-16T00:00:00Z" },
    "amulet of akatosh's law": { count: 3, lastSeenAt: "2024-02-16T00:00:00Z" },
  },
};
