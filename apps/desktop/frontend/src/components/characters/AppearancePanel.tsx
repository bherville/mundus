import React, { useState } from "react";
import { Sparkles, Palette } from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";

interface AppearancePanelProps {
  character: charModels.Character;
}

const COLLECTIBLE_LABELS: Record<string, string> = {
  costume: "Costume",
  hat: "Hat",
  hair: "Hair Style",
  facial_hair: "Facial Hair",
  head_marking: "Head Markings",
  body_marking: "Body Markings",
  skin: "Skin",
  polymorph: "Polymorph",
  personality: "Personality",
  major_adornment: "Major Adornment",
  minor_adornment: "Minor Adornment",
  mount: "Mount",
  pet: "Non-Combat Pet",
};

const CollectibleCard: React.FC<{
  entry: charModels.CollectibleEntry;
  allowRemoteMedia: boolean;
}> = ({ entry, allowRemoteMedia }) => {
  const [imgErr, setImgErr] = useState(false);
  const label = COLLECTIBLE_LABELS[entry.category] || entry.category;
  const showIcon = Boolean(allowRemoteMedia && entry.icon_url && !imgErr);

  return (
    <div className="p-3 rounded-xl bg-eso-navy/60 border border-eso-charcoal flex items-center gap-3">
      <div className="w-10 h-10 rounded-lg bg-eso-charcoal/70 border border-eso-charcoal flex items-center justify-center shrink-0 overflow-hidden">
        {showIcon ? (
          <img
            src={entry.icon_url}
            alt={entry.name}
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Palette className="w-4 h-4 text-eso-gold-dim" />
        )}
      </div>
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-eso-stone font-semibold">
          {label}
        </div>
        <div className="text-sm font-medium text-eso-light truncate">
          {entry.name}
        </div>
      </div>
    </div>
  );
};

export const AppearancePanel: React.FC<AppearancePanelProps> = ({
  character,
}) => {
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const activeEntries = Object.values(character.appearance?.active || {}).sort(
    (a, b) => a.category.localeCompare(b.category),
  );
  const outfit = character.appearance?.outfit;

  if (!outfit && activeEntries.length === 0) {
    return (
      <div className="p-6 rounded-xl border border-eso-charcoal bg-eso-navy/50 text-center text-sm text-eso-stone">
        No active outfit or cosmetic collectibles recorded yet for{" "}
        <strong className="text-eso-light">{character.name}</strong>.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {outfit && (
        <div className="p-4 rounded-xl bg-eso-navy/70 border border-eso-gold/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-eso-gold/15 text-eso-gold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-eso-stone font-semibold">
                Active Outfit
              </div>
              <div className="text-base font-bold text-eso-light">
                {outfit.name || `Outfit ${outfit.index}`}
              </div>
            </div>
          </div>
          {outfit.index > 0 && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-eso-charcoal text-eso-stone">
              Slot #{outfit.index}
            </span>
          )}
        </div>
      )}

      {activeEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeEntries.map((entry) => (
            <CollectibleCard
              key={`${entry.category}-${entry.id ?? entry.name}`}
              entry={entry}
              allowRemoteMedia={allowRemoteMedia}
            />
          ))}
        </div>
      )}
    </div>
  );
};
