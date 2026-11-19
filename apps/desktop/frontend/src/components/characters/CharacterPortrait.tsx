import React from "react";
import {
  Flame,
  Zap,
  Moon,
  Leaf,
  Skull,
  Sun,
  Eye,
  Shield,
  Camera,
} from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { getGeneratedBustUrl } from "./busts";

interface CharacterPortraitProps {
  character: charModels.Character;
  size?: "sm" | "md" | "lg" | "hero";
  className?: string;
  showSourceBadge?: boolean;
  onEditClick?: () => void;
}

const SIZE_CLASSES: Record<NonNullable<CharacterPortraitProps["size"]>, string> = {
  sm: "w-11 h-11 rounded-lg",
  md: "w-16 h-16 rounded-xl",
  lg: "w-24 h-24 rounded-xl",
  hero: "w-44 h-44 sm:w-52 sm:h-52 rounded-2xl",
};

const ALLIANCE_RING: Record<string, string> = {
  "aldmeri-dominion": "border-amber-400/70 shadow-amber-500/10",
  "daggerfall-covenant": "border-sky-400/70 shadow-sky-500/10",
  "ebonheart-pact": "border-rose-500/70 shadow-rose-500/10",
};

const CLASS_ACCENT: Record<
  string,
  { bg: string; text: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  dragonknight: { bg: "from-orange-950 to-stone-900", text: "text-orange-400", Icon: Flame },
  sorcerer: { bg: "from-indigo-950 to-slate-900", text: "text-sky-400", Icon: Zap },
  nightblade: { bg: "from-rose-950 to-zinc-950", text: "text-rose-400", Icon: Moon },
  warden: { bg: "from-emerald-950 to-slate-900", text: "text-emerald-400", Icon: Leaf },
  necromancer: { bg: "from-cyan-950 to-slate-950", text: "text-cyan-400", Icon: Skull },
  templar: { bg: "from-amber-950 to-stone-900", text: "text-amber-300", Icon: Sun },
  arcanist: { bg: "from-teal-950 to-emerald-950", text: "text-emerald-300", Icon: Eye },
};

export function getAllianceAccent(slug?: string): string {
  if (!slug) return "border-eso-charcoal";
  return ALLIANCE_RING[slug] || "border-eso-charcoal";
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  character,
  size = "md",
  className = "",
  showSourceBadge = false,
  onEditClick,
}) => {
  const isEmblemMode = character.portrait?.source === "emblem";
  const customUrl = !isEmblemMode ? character.portrait?.data_url : undefined;
  const bustUrl =
    !isEmblemMode && !customUrl
      ? getGeneratedBustUrl(character.race?.slug, character.gender)
      : undefined;

  const classMeta =
    CLASS_ACCENT[character.class?.slug || ""] || {
      bg: "from-eso-navy to-eso-charcoal",
      text: "text-eso-gold",
      Icon: Shield,
    };
  const ClassIcon = classMeta.Icon;
  const ringClass = getAllianceAccent(character.alliance?.slug);

  const initials = (character.name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 bg-[#121722] shadow-lg ${ringClass} ${SIZE_CLASSES[size]} ${className}`}
    >
      {customUrl ? (
        <img
          src={customUrl}
          alt={character.name}
          className="w-full h-full object-cover"
        />
      ) : bustUrl ? (
        <img
          src={bustUrl}
          alt={`${character.race?.name || "Character"} portrait`}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div
          className={`w-full h-full bg-gradient-to-br ${classMeta.bg} flex flex-col items-center justify-center relative`}
        >
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            aria-hidden="true"
          >
            <polygon
              points="50,6 92,28 92,72 50,94 8,72 8,28"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={classMeta.text}
            />
          </svg>
          <ClassIcon
            className={`${size === "sm" ? "w-5 h-5" : size === "hero" ? "w-14 h-14" : "w-7 h-7"} ${classMeta.text} opacity-90`}
          />
          {size !== "sm" && (
            <span className="mt-1 text-xs font-display tracking-widest text-eso-light/80 uppercase">
              {initials}
            </span>
          )}
        </div>
      )}

      {size !== "sm" && character.class?.name && (
        <div
          title={character.class.name}
          className="absolute bottom-1.5 left-1.5 p-1 rounded-md bg-eso-navy/85 border border-eso-charcoal/80 backdrop-blur-xs"
        >
          <ClassIcon className={`w-3.5 h-3.5 ${classMeta.text}`} />
        </div>
      )}

      {showSourceBadge && character.portrait?.source && size === "hero" && (
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-eso-navy/85 border border-eso-charcoal text-eso-light/90">
          {character.portrait.source === "manual"
            ? "Custom"
            : character.portrait.source === "auto"
              ? "Auto Shot"
              : bustUrl
                ? "Illustrated"
                : "Emblem"}
        </span>
      )}

      {onEditClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditClick();
          }}
          title="Change character portrait"
          className="absolute bottom-1.5 right-1.5 p-1.5 rounded-lg bg-eso-navy/90 hover:bg-eso-gold text-eso-light hover:text-eso-navy border border-eso-charcoal transition-colors cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
