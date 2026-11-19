import React, { useMemo, useState } from "react";
import {
  Crown,
  Shirt,
  Shield,
  Hand,
  Footprints,
  Gem,
  Swords,
  CircleDot,
  Users,
  Sparkles,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";

interface CompanionPaperDollProps {
  companion: charModels.CompanionStatus;
  equipment: charModels.EquippedItem[];
  characterName: string;
}

const ARMOR_SLOTS = [
  { key: "head", label: "Head", Icon: Crown },
  { key: "shoulders", label: "Shoulders", Icon: Shield },
  { key: "chest", label: "Chest", Icon: Shirt },
  { key: "hands", label: "Hands", Icon: Hand },
  { key: "waist", label: "Waist", Icon: CircleDot },
  { key: "legs", label: "Legs", Icon: Shield },
  { key: "feet", label: "Feet", Icon: Footprints },
];

const JEWELRY_WEAPON_SLOTS = [
  { key: "neck", label: "Necklace", Icon: Gem },
  { key: "ring1", label: "Ring 1", Icon: CircleDot },
  { key: "ring2", label: "Ring 2", Icon: CircleDot },
  { key: "main_hand", label: "Main Hand", Icon: Swords },
  { key: "off_hand", label: "Off Hand", Icon: Shield },
];

const COMPANION_TRAIT_DESCRIPTIONS: Record<string, string> = {
  Quickened: "Reduces companion ability cooldowns",
  Prolific: "Increases companion Ultimate generation",
  Focused: "Increases companion Critical Strike rating",
  Shattering: "Increases companion Physical and Spell Penetration",
  Aggressive: "Increases companion Damage done",
  Soothing: "Increases companion Healing done",
  Augmented: "Increases companion Buff and Debuff duration",
  Bolstered: "Reduces companion Damage taken",
  Vigorous: "Increases companion Maximum Health",
};

interface GearStyle {
  categoryLabel: string;
  cardClass: string;
  badgeClass: string;
  accentTextClass: string;
  dotClass: string;
}

export function resolveGearTypeWeightKey(
  item?: charModels.EquippedItem,
): "light" | "medium" | "heavy" | "jewelry" | "weapon" | "shield" | "unknown" {
  if (!item) return "unknown";
  const w = (item.weight || "").toLowerCase();
  const t = (item.item_type || "").toLowerCase();
  const s = (item.sub_type || "").toLowerCase();
  const slot = (item.slot_key || "").toLowerCase();

  if (t === "jewelry" || slot === "neck" || slot === "ring1" || slot === "ring2") {
    return "jewelry";
  }
  if (t === "shield" || s.includes("shield")) {
    return "shield";
  }
  if (w === "light" || s.includes("light")) return "light";
  if (w === "medium" || s.includes("medium")) return "medium";
  if (w === "heavy" || s.includes("heavy")) return "heavy";
  if (
    t === "weapon" ||
    slot === "main_hand" ||
    slot === "off_hand"
  ) {
    return "weapon";
  }
  return "unknown";
}

function getGearTypeWeightStyle(item?: charModels.EquippedItem): GearStyle {
  const kind = resolveGearTypeWeightKey(item);
  switch (kind) {
    case "light":
      return {
        categoryLabel: "Light",
        cardClass: "border-sky-400/80 bg-sky-950/25",
        badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
        accentTextClass: "text-sky-300",
        dotClass: "bg-sky-400",
      };
    case "medium":
      return {
        categoryLabel: "Medium",
        cardClass: "border-emerald-400/80 bg-emerald-950/25",
        badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        accentTextClass: "text-emerald-300",
        dotClass: "bg-emerald-400",
      };
    case "heavy":
      return {
        categoryLabel: "Heavy",
        cardClass: "border-rose-400/80 bg-rose-950/25",
        badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
        accentTextClass: "text-rose-300",
        dotClass: "bg-rose-400",
      };
    case "jewelry":
      return {
        categoryLabel: item?.sub_type || "Jewelry",
        cardClass: "border-violet-400/80 bg-violet-950/25",
        badgeClass: "bg-violet-500/20 text-violet-300 border-violet-500/40",
        accentTextClass: "text-violet-300",
        dotClass: "bg-violet-400",
      };
    case "shield":
      return {
        categoryLabel: "Shield",
        cardClass: "border-amber-400/80 bg-amber-950/25",
        badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
        accentTextClass: "text-amber-300",
        dotClass: "bg-amber-400",
      };
    case "weapon":
      return {
        categoryLabel: item?.sub_type || "Weapon",
        cardClass: "border-amber-400/80 bg-amber-950/25",
        badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
        accentTextClass: "text-amber-300",
        dotClass: "bg-amber-400",
      };
    default:
      return {
        categoryLabel: item?.sub_type || item?.item_type || "Gear",
        cardClass: "border-eso-charcoal bg-eso-navy/60",
        badgeClass: "bg-eso-charcoal/80 text-eso-stone border-eso-charcoal",
        accentTextClass: "text-eso-light",
        dotClass: "bg-eso-stone",
      };
  }
}

function getQualityStyle(quality?: number): {
  label: string;
  textClass: string;
  dotClass: string;
  badgeClass: string;
} {
  switch (quality) {
    case 5:
      return {
        label: "Legendary",
        textClass: "text-amber-300",
        dotClass: "bg-amber-400",
        badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
      };
    case 4:
      return {
        label: "Epic",
        textClass: "text-purple-300",
        dotClass: "bg-purple-400",
        badgeClass: "bg-purple-500/15 text-purple-300 border-purple-500/35",
      };
    case 3:
      return {
        label: "Superior",
        textClass: "text-sky-300",
        dotClass: "bg-sky-400",
        badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/35",
      };
    case 2:
      return {
        label: "Fine",
        textClass: "text-emerald-300",
        dotClass: "bg-emerald-400",
        badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
      };
    default:
      return {
        label: "Normal",
        textClass: "text-eso-stone",
        dotClass: "bg-eso-stone",
        badgeClass: "bg-eso-charcoal/80 text-eso-stone border-eso-charcoal",
      };
  }
}

const CompanionSlotRow: React.FC<{
  slotLabel: string;
  FallbackIcon: React.ComponentType<{ className?: string }>;
  item?: charModels.EquippedItem;
  selected: boolean;
  onSelect: () => void;
  allowRemoteMedia: boolean;
}> = ({
  slotLabel,
  FallbackIcon,
  item,
  selected,
  onSelect,
  allowRemoteMedia,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const showIcon = Boolean(allowRemoteMedia && item?.icon_url && !imgErr);
  const style = getGearTypeWeightStyle(item);
  const qualityStyle = getQualityStyle(item?.quality);
  const qualityLabel = item?.quality_name || qualityStyle.label;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-2 rounded-lg border transition-all flex items-center gap-2.5 cursor-pointer ${
        item
          ? style.cardClass
          : "border-eso-charcoal/70 bg-eso-navy/35 opacity-65"
      } ${selected ? "ring-2 ring-eso-gold" : "hover:border-eso-gold/50"}`}
    >
      <div className="w-9 h-9 rounded-md bg-eso-navy/90 border border-eso-charcoal flex items-center justify-center shrink-0 overflow-hidden">
        {showIcon ? (
          <img
            src={item!.icon_url}
            alt={item!.name}
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <FallbackIcon
            className={`w-4 h-4 ${item ? style.accentTextClass : "text-eso-stone/60"}`}
          />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-eso-stone font-semibold">
            {slotLabel}
          </span>
          {item && (
            <div className="flex items-center gap-1 shrink-0">
              {qualityLabel && (
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium border ${qualityStyle.badgeClass}`}
                  title={`Quality: ${qualityLabel}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${qualityStyle.dotClass}`}
                  />
                  {qualityLabel}
                </span>
              )}
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border shrink-0 ${style.badgeClass}`}
              >
                {style.categoryLabel}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-medium truncate ${
              item ? style.accentTextClass : "text-eso-stone italic"
            }`}
          >
            {item ? item.name : "Empty"}
          </span>
          {item?.trait && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-eso-navy/85 text-eso-gold border border-eso-gold/30 shrink-0">
              {item.trait}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export const CompanionPaperDoll: React.FC<CompanionPaperDollProps> = ({
  companion,
  equipment,
  characterName,
}) => {
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);
  const [avatarErr, setAvatarErr] = useState(false);

  const bySlot = useMemo(() => {
    const map: Record<string, charModels.EquippedItem> = {};
    for (const item of equipment || []) {
      map[item.slot_key] = item;
    }
    return map;
  }, [equipment]);

  const inspectedItem = selectedSlotKey ? bySlot[selectedSlotKey] : undefined;

  const weightAndTypeCounts = useMemo(() => {
    const counts: Record<
      string,
      { label: string; count: number; badgeClass: string }
    > = {};
    for (const item of equipment || []) {
      const style = getGearTypeWeightStyle(item);
      const key = style.categoryLabel;
      if (!counts[key]) {
        counts[key] = {
          label: style.categoryLabel,
          count: 0,
          badgeClass: style.badgeClass,
        };
      }
      counts[key].count += 1;
    }
    return Object.values(counts).sort((a, b) => b.count - a.count);
  }, [equipment]);

  const traitCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of equipment || []) {
      if (item.trait) {
        counts[item.trait] = (counts[item.trait] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [equipment]);

  const showCompanionAvatar = Boolean(
    allowRemoteMedia && companion.icon_url && !avatarErr,
  );

  return (
    <div className="space-y-4">
      {/* Color Legend by Type & Weight */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal text-[11px]">
        <span className="text-eso-stone font-semibold uppercase tracking-wider text-[10px]">
          Gear Color Key (Type &amp; Weight):
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border bg-sky-500/20 text-sky-300 border-sky-500/40">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            Light Armor
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Medium Armor
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border bg-rose-500/20 text-rose-300 border-rose-500/40">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Heavy Armor
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border bg-violet-500/20 text-violet-300 border-violet-500/40">
            <span className="w-2 h-2 rounded-full bg-violet-400" />
            Jewelry
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border bg-amber-500/20 text-amber-300 border-amber-500/40">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Weapons &amp; Shield
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone px-1">
            Companion Armor
          </h4>
          {ARMOR_SLOTS.map((slot) => (
            <CompanionSlotRow
              key={slot.key}
              slotLabel={slot.label}
              FallbackIcon={slot.Icon}
              item={bySlot[slot.key]}
              selected={selectedSlotKey === slot.key}
              onSelect={() => setSelectedSlotKey(slot.key)}
              allowRemoteMedia={allowRemoteMedia}
            />
          ))}
        </div>

        <div className="lg:col-span-4 flex flex-col items-center justify-center py-4 px-3 bg-eso-navy/40 border border-eso-charcoal rounded-xl space-y-3 text-center">
          <div className="w-20 h-20 rounded-xl bg-eso-charcoal/80 border-2 border-eso-gold/40 flex items-center justify-center overflow-hidden shadow-inner">
            {showCompanionAvatar ? (
              <img
                src={companion.icon_url}
                alt={companion.name}
                onError={() => setAvatarErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Users className="w-9 h-9 text-eso-gold" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <h4 className="text-lg font-display text-eso-gold">
                {companion.name}
              </h4>
              {companion.is_active ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-eso-gold/20 text-eso-gold border border-eso-gold/40">
                  <Sparkles className="w-3 h-3" />
                  Active
                </span>
              ) : companion.unlocked ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Unlocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-eso-charcoal text-eso-stone border border-eso-charcoal">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              )}
            </div>

            <p className="text-xs text-eso-stone">
              {[companion.title, companion.chapter].filter(Boolean).join(" · ")}
            </p>

            <div className="pt-2 space-y-1.5 w-full">
              <div className="flex items-center justify-center gap-2 text-[11px]">
                {companion.level && companion.level > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-eso-charcoal/80 border border-eso-gold/30 text-eso-light font-semibold">
                    <span>Level {companion.level} / 20</span>
                    {companion.level >= 20 && (
                      <span className="px-1 py-0.2 rounded text-[9px] font-bold uppercase bg-eso-gold/25 text-eso-gold border border-eso-gold/40">
                        Max
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded bg-eso-charcoal/50 border border-eso-charcoal text-eso-stone">
                    Level — / 20
                  </span>
                )}
                {companion.rapport ? (
                  <span className="px-2 py-0.5 rounded bg-eso-charcoal/70 border border-eso-charcoal text-eso-light">
                    Rapport {companion.rapport.toLocaleString()}
                  </span>
                ) : null}
              </div>

              {companion.level && companion.level > 0 ? (
                <div className="w-40 mx-auto h-1.5 rounded-full bg-eso-charcoal overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      companion.level >= 20 ? "bg-eso-gold" : "bg-emerald-400"
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((companion.level / 20) * 100))}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {weightAndTypeCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Type &amp; Weight Mix
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {weightAndTypeCounts.map((entry) => (
                  <span
                    key={entry.label}
                    className={`px-2 py-0.5 text-[11px] rounded border font-medium ${entry.badgeClass}`}
                  >
                    {entry.label} ({entry.count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {traitCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Companion Traits
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {traitCounts.map(([trait, count]) => (
                  <span
                    key={trait}
                    className="px-2 py-0.5 text-[11px] rounded bg-eso-charcoal/80 text-eso-gold border border-eso-gold/30 font-medium"
                  >
                    {trait} ({count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {equipment.length === 0 && (
            <p className="text-xs text-eso-stone pt-2 border-t border-eso-charcoal/60">
              {companion.is_active
                ? `No worn companion gear recorded yet for ${companion.name} on ${characterName}. Run /reloadui in ESO (or click Scan & Save to Disk in Mundus Advisor settings).`
                : `Summon ${companion.name} on ${characterName} and run /reloadui (or Scan & Save to Disk in Mundus Advisor) so ESO saves their gear and level.`}
            </p>
          )}
        </div>

        <div className="lg:col-span-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone px-1">
            Jewelry &amp; Weapons
          </h4>
          {JEWELRY_WEAPON_SLOTS.map((slot) => (
            <CompanionSlotRow
              key={slot.key}
              slotLabel={slot.label}
              FallbackIcon={slot.Icon}
              item={bySlot[slot.key]}
              selected={selectedSlotKey === slot.key}
              onSelect={() => setSelectedSlotKey(slot.key)}
              allowRemoteMedia={allowRemoteMedia}
            />
          ))}
        </div>
      </div>

      {inspectedItem && (
        <div className="p-4 rounded-xl bg-eso-navy/80 border border-eso-gold/30 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-eso-stone">
                {inspectedItem.slot_name}
              </span>
              {inspectedItem.quality_name && (
                <span
                  className={`text-xs font-semibold ${getQualityStyle(inspectedItem.quality).textClass}`}
                >
                  {inspectedItem.quality_name}
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                  getGearTypeWeightStyle(inspectedItem).badgeClass
                }`}
              >
                {inspectedItem.sub_type ||
                  inspectedItem.weight ||
                  inspectedItem.item_type ||
                  "Companion Gear"}
              </span>
            </div>
            <h5
              className={`text-base font-bold ${
                getGearTypeWeightStyle(inspectedItem).accentTextClass
              }`}
            >
              {inspectedItem.name}
            </h5>
            <div className="flex flex-wrap gap-3 text-xs text-eso-stone">
              {inspectedItem.trait && (
                <span>
                  Trait:{" "}
                  <strong className="text-eso-gold">
                    {inspectedItem.trait}
                  </strong>
                  {COMPANION_TRAIT_DESCRIPTIONS[inspectedItem.trait] && (
                    <span className="text-eso-stone/90">
                      {" "}
                      — {COMPANION_TRAIT_DESCRIPTIONS[inspectedItem.trait]}
                    </span>
                  )}
                </span>
              )}
              {inspectedItem.weight && (
                <span>
                  Weight:{" "}
                  <strong className="text-eso-light">
                    {inspectedItem.weight}
                  </strong>
                </span>
              )}
              {inspectedItem.item_type && (
                <span>
                  Type:{" "}
                  <strong className="text-eso-light">
                    {inspectedItem.sub_type || inspectedItem.item_type}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
