import React, { useEffect, useMemo, useState } from "react";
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
import { getCompanionPortraitUrl } from "./companionBusts";
import {
  COMPANION_QUALITY_LEGEND,
  NEUTRAL_GEAR_TAG_CLASS,
  getGearQualityStyle,
  getGearTypeWeightLabel,
  resolveGearTypeWeightKey,
  summarizeGearQualities,
  summarizeGearTypeWeights,
} from "./gearQuality";

export { resolveGearTypeWeightKey };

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
  const qualityStyle = item
    ? getGearQualityStyle(item.quality, item.quality_name)
    : null;
  const qualityLabel = item ? item.quality_name || qualityStyle?.label : "";
  const typeWeightLabel = item ? getGearTypeWeightLabel(item) : "";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-2 rounded-lg border transition-all flex items-center gap-2.5 cursor-pointer ${
        qualityStyle
          ? qualityStyle.cardClass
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
            className={`w-4 h-4 ${qualityStyle ? qualityStyle.textClass : "text-eso-stone/60"}`}
          />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-eso-stone font-semibold">
            {slotLabel}
          </span>
          {item && qualityStyle && (
            <div className="flex items-center gap-1 shrink-0">
              {qualityLabel && (
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium border ${qualityStyle.badgeClass}`}
                  title={`Quality: ${qualityLabel} (${qualityStyle.colorName})`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${qualityStyle.dotClass}`}
                  />
                  {qualityLabel}
                </span>
              )}
              {typeWeightLabel && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border shrink-0 ${NEUTRAL_GEAR_TAG_CLASS}`}
                  title={`Type / Weight: ${typeWeightLabel}`}
                >
                  {typeWeightLabel}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-medium truncate ${
              qualityStyle ? qualityStyle.textClass : "text-eso-stone italic"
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

  useEffect(() => {
    setAvatarErr(false);
  }, [companion.slug, companion.icon_url]);

  const bySlot = useMemo(() => {
    const map: Record<string, charModels.EquippedItem> = {};
    for (const item of equipment || []) {
      map[item.slot_key] = item;
    }
    return map;
  }, [equipment]);

  const inspectedItem = selectedSlotKey ? bySlot[selectedSlotKey] : undefined;
  const inspectedQualityStyle = inspectedItem
    ? getGearQualityStyle(inspectedItem.quality, inspectedItem.quality_name)
    : null;

  const qualityCounts = useMemo(
    () => summarizeGearQualities(equipment),
    [equipment],
  );

  const weightAndTypeCounts = useMemo(
    () => summarizeGearTypeWeights(equipment),
    [equipment],
  );

  const traitCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of equipment || []) {
      if (item.trait) {
        counts[item.trait] = (counts[item.trait] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [equipment]);

  const bundledPortraitUrl = getCompanionPortraitUrl(companion.slug);
  const resolvedAvatarUrl =
    bundledPortraitUrl ||
    (allowRemoteMedia && companion.icon_url && !avatarErr
      ? companion.icon_url
      : undefined);

  return (
    <div className="space-y-4">
      {/* Color Legend by Shared ESO Item Quality */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal text-[11px]">
        <span className="text-eso-stone font-semibold uppercase tracking-wider text-[10px]">
          Gear Color Key (Item Quality):
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {COMPANION_QUALITY_LEGEND.map((q) => (
            <span
              key={q.quality}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border ${q.badgeClass}`}
            >
              <span className={`w-2 h-2 rounded-full ${q.dotClass}`} />
              {q.label} ({q.colorName})
            </span>
          ))}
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
          <div className="w-24 h-24 rounded-xl bg-eso-charcoal/80 border-2 border-eso-gold/40 flex items-center justify-center overflow-hidden shadow-md">
            {resolvedAvatarUrl ? (
              <img
                src={resolvedAvatarUrl}
                alt={companion.name}
                onError={() => {
                  if (!bundledPortraitUrl) setAvatarErr(true);
                }}
                className={`w-full h-full object-cover ${
                  !companion.unlocked ? "grayscale opacity-65" : ""
                }`}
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
                  Active on {characterName}
                </span>
              ) : companion.unlocked ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Owned
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-eso-charcoal text-eso-stone border border-eso-charcoal">
                  <Lock className="w-3 h-3" />
                  Not Owned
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

          {qualityCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Quality Mix
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {qualityCounts.map((entry) => (
                  <span
                    key={entry.style.quality}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border font-medium ${entry.style.badgeClass}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${entry.style.dotClass}`}
                    />
                    {entry.style.label} ({entry.count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {weightAndTypeCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Type &amp; Weight Tags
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
              {!companion.unlocked
                ? `${companion.name} is not owned on ${characterName}. Complete their introduction quest on ${characterName} in ESO to unlock them.`
                : companion.is_active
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

      {inspectedItem && inspectedQualityStyle && (
        <div className="p-4 rounded-xl bg-eso-navy/80 border border-eso-gold/30 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-eso-stone">
                {inspectedItem.slot_name}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${inspectedQualityStyle.badgeClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${inspectedQualityStyle.dotClass}`}
                />
                {inspectedItem.quality_name || inspectedQualityStyle.label}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${NEUTRAL_GEAR_TAG_CLASS}`}
              >
                {getGearTypeWeightLabel(inspectedItem)}
              </span>
            </div>
            <h5 className={`text-base font-bold ${inspectedQualityStyle.textClass}`}>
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
