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
  Sparkles,
  FlaskConical,
} from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import {
  GEAR_QUALITY_LEGEND,
  NEUTRAL_GEAR_TAG_CLASS,
  getGearQualityStyle,
  getGearTypeWeightLabel,
  summarizeGearQualities,
  summarizeGearTypeWeights,
} from "./gearQuality";

interface PaperDollProps {
  character: charModels.Character;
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
  { key: "backup_main", label: "Backup Main", Icon: Swords },
  { key: "backup_off", label: "Backup Off", Icon: Shield },
];

const EXTRA_SLOTS = [
  { key: "costume", label: "Costume / Disguise", Icon: Sparkles },
  { key: "poison", label: "Poison", Icon: FlaskConical },
  { key: "backup_poison", label: "Backup Poison", Icon: FlaskConical },
];

const EquipmentSlotRow: React.FC<{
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
          {item?.set_name ? (
            <span className="text-[10px] text-eso-gold/90 truncate max-w-[115px] shrink-0">
              {item.set_name}
            </span>
          ) : item?.trait ? (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-eso-navy/85 text-eso-gold border border-eso-gold/30 shrink-0">
              {item.trait}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
};

export const PaperDoll: React.FC<PaperDollProps> = ({ character }) => {
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);

  const equipment = useMemo(
    () => character.equipment || [],
    [character.equipment],
  );

  const bySlot = useMemo(() => {
    const map: Record<string, charModels.EquippedItem> = {};
    for (const item of equipment) {
      map[item.slot_key] = item;
    }
    return map;
  }, [equipment]);

  const activeExtras = EXTRA_SLOTS.filter((s) => Boolean(bySlot[s.key]));
  const inspectedItem = selectedSlotKey ? bySlot[selectedSlotKey] : undefined;
  const inspectedQualityStyle = inspectedItem
    ? getGearQualityStyle(inspectedItem.quality, inspectedItem.quality_name)
    : null;

  const equippedSlotCount = useMemo(() => {
    const mainSlotKeys = new Set([
      ...ARMOR_SLOTS.map((s) => s.key),
      ...JEWELRY_WEAPON_SLOTS.map((s) => s.key),
    ]);
    return equipment.filter((item) => mainSlotKeys.has(item.slot_key)).length;
  }, [equipment]);

  const setCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of equipment) {
      if (item.set_name) {
        counts[item.set_name] = (counts[item.set_name] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [equipment]);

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
    for (const item of equipment) {
      if (item.trait) {
        counts[item.trait] = (counts[item.trait] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [equipment]);

  return (
    <div className="space-y-4">
      {/* Color Legend by Shared ESO Item Quality */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal text-[11px]">
        <span className="text-eso-stone font-semibold uppercase tracking-wider text-[10px]">
          Gear Color Key (Item Quality):
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {GEAR_QUALITY_LEGEND.map((q) => (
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
            Armor
          </h4>
          {ARMOR_SLOTS.map((slot) => (
            <EquipmentSlotRow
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
          <div className="space-y-1.5 w-full">
            <div className="flex items-center justify-between gap-2 text-xs">
              <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                Gear Summary
              </h4>
              <span className="text-xs text-eso-stone">
                {equippedSlotCount} / 14 slots equipped
              </span>
            </div>

            {character.appearance?.outfit?.name && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-eso-charcoal/80 text-xs text-eso-gold border border-eso-gold/25">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{character.appearance.outfit.name}</span>
              </div>
            )}
          </div>

          {setCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Active Sets
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {setCounts.map(([setName, count]) => (
                  <span
                    key={setName}
                    className="px-2 py-0.5 text-[11px] rounded bg-eso-charcoal/80 text-eso-gold border border-eso-gold/30 font-medium"
                  >
                    {setName} ({count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {qualityCounts.length > 0 && (
            <div className="w-full pt-2 border-t border-eso-charcoal/60 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                Quality Mix
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {qualityCounts.map(({ style, count }) => (
                  <span
                    key={style.quality}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border font-medium ${style.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dotClass}`} />
                    {style.label} ({count})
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
                Traits
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {traitCounts.map(([trait, count]) => (
                  <span
                    key={trait}
                    className="px-2 py-0.5 text-[11px] rounded bg-eso-charcoal/70 text-eso-light border border-eso-charcoal font-medium"
                  >
                    {trait} ({count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {activeExtras.length > 0 && (
            <div className="w-full space-y-1.5 pt-2 border-t border-eso-charcoal/60 text-left">
              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone text-center">
                Extras
              </div>
              {activeExtras.map((slot) => (
                <EquipmentSlotRow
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
          )}

          {equipment.length === 0 && (
            <p className="text-xs text-eso-stone pt-2 border-t border-eso-charcoal/60">
              No worn gear recorded yet for {character.name}. Log into{" "}
              {character.name} in ESO with Mundus Advisor enabled to capture
              equipped items.
            </p>
          )}
        </div>

        <div className="lg:col-span-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone px-1">
            Jewelry &amp; Weapons
          </h4>
          {JEWELRY_WEAPON_SLOTS.map((slot) => (
            <EquipmentSlotRow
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
              {inspectedItem.set_name && (
                <span>
                  Set:{" "}
                  <strong className="text-eso-light">
                    {inspectedItem.set_name}
                  </strong>
                </span>
              )}
              {inspectedItem.trait && (
                <span>
                  Trait:{" "}
                  <strong className="text-eso-light">
                    {inspectedItem.trait}
                  </strong>
                </span>
              )}
              {inspectedItem.enchant && (
                <span>
                  Enchant:{" "}
                  <strong className="text-eso-light">
                    {inspectedItem.enchant}
                  </strong>
                </span>
              )}
              {(inspectedItem.level || inspectedItem.cp) && (
                <span>
                  {inspectedItem.cp
                    ? `CP ${inspectedItem.cp}`
                    : `Level ${inspectedItem.level}`}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
