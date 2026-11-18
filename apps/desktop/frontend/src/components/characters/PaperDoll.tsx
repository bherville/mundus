import React, { useState } from "react";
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
import { CharacterPortrait } from "./CharacterPortrait";

interface PaperDollProps {
  character: charModels.Character;
  onEditPortrait?: () => void;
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

function getQualityBorder(quality?: number): string {
  switch (quality) {
    case 5:
      return "border-amber-400/80 bg-amber-950/20";
    case 4:
      return "border-purple-400/80 bg-purple-950/20";
    case 3:
      return "border-sky-400/80 bg-sky-950/20";
    case 2:
      return "border-emerald-400/80 bg-emerald-950/20";
    case 0:
      return "border-stone-600 bg-stone-900/40";
    default:
      return "border-eso-charcoal bg-eso-navy/60";
  }
}

function getQualityText(quality?: number): string {
  switch (quality) {
    case 5:
      return "text-amber-300";
    case 4:
      return "text-purple-300";
    case 3:
      return "text-sky-300";
    case 2:
      return "text-emerald-300";
    case 0:
      return "text-stone-400";
    default:
      return "text-eso-light";
  }
}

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

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-2 rounded-lg border transition-all flex items-center gap-2.5 cursor-pointer ${
        item ? getQualityBorder(item.quality) : "border-eso-charcoal/70 bg-eso-navy/35 opacity-65"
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
            className={`w-4 h-4 ${item ? getQualityText(item.quality) : "text-eso-stone/60"}`}
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-eso-stone font-semibold">
            {slotLabel}
          </span>
          {item?.set_name && (
            <span className="text-[10px] text-eso-gold/90 truncate max-w-[110px]">
              {item.set_name}
            </span>
          )}
        </div>
        <div
          className={`text-xs font-medium truncate ${
            item ? getQualityText(item.quality) : "text-eso-stone italic"
          }`}
        >
          {item ? item.name : "Empty"}
        </div>
      </div>
    </button>
  );
};

export const PaperDoll: React.FC<PaperDollProps> = ({
  character,
  onEditPortrait,
}) => {
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);

  const bySlot = React.useMemo(() => {
    const map: Record<string, charModels.EquippedItem> = {};
    for (const item of character.equipment || []) {
      map[item.slot_key] = item;
    }
    return map;
  }, [character.equipment]);

  const activeExtras = EXTRA_SLOTS.filter((s) => Boolean(bySlot[s.key]));
  const inspectedItem = selectedSlotKey ? bySlot[selectedSlotKey] : undefined;

  // Summarize active item set counts
  const setCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of character.equipment || []) {
      if (item.set_name) {
        counts[item.set_name] = (counts[item.set_name] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [character.equipment]);

  return (
    <div className="space-y-4">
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

        <div className="lg:col-span-4 flex flex-col items-center justify-center py-3 px-2 bg-eso-navy/40 border border-eso-charcoal rounded-xl space-y-3">
          <CharacterPortrait
            character={character}
            size="hero"
            showSourceBadge
            onEditClick={onEditPortrait}
          />

          <div className="text-center space-y-1">
            {character.appearance?.outfit?.name && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-eso-charcoal/80 text-xs text-eso-gold border border-eso-gold/25">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{character.appearance.outfit.name}</span>
              </div>
            )}
            {setCounts.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                {setCounts.map(([setName, count]) => (
                  <span
                    key={setName}
                    className="px-2 py-0.5 text-[11px] rounded bg-eso-charcoal/70 text-eso-light border border-eso-charcoal"
                  >
                    {setName} ({count})
                  </span>
                ))}
              </div>
            )}
          </div>

          {activeExtras.length > 0 && (
            <div className="w-full space-y-1.5 pt-2 border-t border-eso-charcoal/60">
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

      {inspectedItem && (
        <div className="p-4 rounded-xl bg-eso-navy/80 border border-eso-gold/30 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-eso-stone">
                {inspectedItem.slot_name}
              </span>
              {inspectedItem.quality_name && (
                <span className={`text-xs font-semibold ${getQualityText(inspectedItem.quality)}`}>
                  {inspectedItem.quality_name}
                </span>
              )}
            </div>
            <h5 className={`text-base font-bold ${getQualityText(inspectedItem.quality)}`}>
              {inspectedItem.name}
            </h5>
            <div className="flex flex-wrap gap-3 text-xs text-eso-stone">
              {inspectedItem.set_name && (
                <span>
                  Set: <strong className="text-eso-light">{inspectedItem.set_name}</strong>
                </span>
              )}
              {inspectedItem.trait && (
                <span>
                  Trait: <strong className="text-eso-light">{inspectedItem.trait}</strong>
                </span>
              )}
              {inspectedItem.enchant && (
                <span>
                  Enchant: <strong className="text-eso-light">{inspectedItem.enchant}</strong>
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
