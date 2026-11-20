import React from "react";
import { useTranslation } from "react-i18next";
import { characters as charModels } from "../../../wailsjs/go/models";
import { CharacterPortrait } from "./CharacterPortrait";
import { Shield, Swords, Sparkles, Users } from "lucide-react";
import {
  ENVIRONMENT_BADGE_STYLES,
  ROLE_BADGE_STYLES,
  getEnvironmentLabel,
  getRoleLabel,
} from "./characterTags";

interface CharacterCardProps {
  character: charModels.Character;
  selected: boolean;
  onSelect: () => void;
}

const DATA_LEVEL_BADGE: Record<
  string,
  { label: string; className: string }
> = {
  full: {
    label: "Full",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  basic: {
    label: "Basic",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  names_only: {
    label: "Scope Only",
    className: "bg-eso-charcoal text-eso-stone border-eso-charcoal",
  },
};

export const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  selected,
  onSelect,
}) => {
  const { t } = useTranslation();
  const badge =
    DATA_LEVEL_BADGE[character.data_level] || DATA_LEVEL_BADGE.names_only;
  const roleLabel = getRoleLabel(character.role, t);
  const envLabel = getEnvironmentLabel(character.environment, t);
  const roleStyle =
    ROLE_BADGE_STYLES[(character.role || "").toLowerCase()] || "";
  const envStyle =
    ENVIRONMENT_BADGE_STYLES[(character.environment || "").toLowerCase()] || "";

  const subtitleParts = [
    character.race?.name,
    character.class?.name,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-3 rounded-xl border transition-all duration-150 flex items-center gap-3.5 cursor-pointer group ${
        selected
          ? "bg-eso-charcoal/80 border-eso-gold shadow-md shadow-eso-gold/5"
          : "bg-eso-navy/70 border-eso-charcoal hover:border-eso-gold/40 hover:bg-eso-charcoal/40"
      }`}
    >
      <CharacterPortrait character={character} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-eso-light truncate group-hover:text-eso-gold transition-colors">
            {character.name}
          </h3>
          <span
            className={`shrink-0 px-1.5 py-0.5 text-[10px] font-semibold rounded border ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>

        <p className="text-xs text-eso-stone truncate mt-0.5">
          {subtitleParts.length > 0
            ? subtitleParts.join(" · ")
            : "Log in with Advisor to scan details"}
        </p>

        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-eso-stone/90">
          {character.level > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-charcoal/70 text-eso-light font-medium">
              {character.level >= 50 && character.champion_points > 0 ? (
                <>
                  <Sparkles className="w-3 h-3 text-eso-gold" />
                  CP {character.champion_points}
                </>
              ) : (
                <>
                  <Swords className="w-3 h-3 text-eso-gold-dim" />
                  Lv {character.level}
                </>
              )}
            </span>
          )}
          {roleLabel && (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold ${roleStyle}`}
            >
              {roleLabel}
            </span>
          )}
          {envLabel && (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold ${envStyle}`}
            >
              {envLabel}
            </span>
          )}
          {character.account_name && (
            <span className="truncate">{character.account_name}</span>
          )}
          {character.companions?.active_name && (
            <span
              title={`Active companion: ${character.companions.active_name}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 truncate max-w-[110px]"
            >
              <Users className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{character.companions.active_name}</span>
            </span>
          )}
          {character.equipment && character.equipment.length > 0 && (
            <span className="ml-auto inline-flex items-center gap-1 text-eso-stone">
              <Shield className="w-3 h-3" />
              {character.equipment.length}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};
