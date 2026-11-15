import React from "react";
import { Heart, Sparkles, Zap, Swords, Shield } from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";

interface StatsPanelProps {
  character: charModels.Character;
}

const STAT_GROUPS: Array<{
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  entries: Array<{ key: string; label: string; suffix?: string }>;
}> = [
  {
    title: "Resources & Recovery",
    Icon: Sparkles,
    entries: [
      { key: "maxHealth", label: "Max Health" },
      { key: "healthRecovery", label: "Health Recovery" },
      { key: "maxMagicka", label: "Max Magicka" },
      { key: "magickaRecovery", label: "Magicka Recovery" },
      { key: "maxStamina", label: "Max Stamina" },
      { key: "staminaRecovery", label: "Stamina Recovery" },
    ],
  },
  {
    title: "Offense",
    Icon: Swords,
    entries: [
      { key: "spellPower", label: "Spell Damage" },
      { key: "weaponPower", label: "Weapon Damage" },
      { key: "spellCrit", label: "Spell Critical" },
      { key: "weaponCrit", label: "Weapon Critical" },
      { key: "spellPenetration", label: "Spell Penetration" },
      { key: "physicalPenetration", label: "Physical Penetration" },
    ],
  },
  {
    title: "Defense",
    Icon: Shield,
    entries: [
      { key: "spellResist", label: "Spell Resistance" },
      { key: "physicalResist", label: "Physical Resistance" },
      { key: "critResist", label: "Critical Resistance" },
    ],
  },
];

export const StatsPanel: React.FC<StatsPanelProps> = ({ character }) => {
  const attrs = character.attributes || {};
  const stats = character.stats || {};
  const hasAttrs = Object.keys(attrs).length > 0;
  const hasStats = Object.keys(stats).length > 0;

  if (!hasAttrs && !hasStats) {
    return (
      <div className="p-6 rounded-xl border border-eso-charcoal bg-eso-navy/50 text-center text-sm text-eso-stone">
        No combat stats recorded yet. Log into{" "}
        <strong className="text-eso-light">{character.name}</strong> with the
        Mundus Advisor Characters module enabled to capture attributes and stats.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {hasAttrs && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone mb-2.5">
            Attribute Points
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-sky-950/30 border border-sky-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sky-300 text-sm font-medium">
                <Sparkles className="w-4 h-4" />
                <span>Magicka</span>
              </div>
              <span className="text-lg font-bold text-eso-light">
                {attrs.magicka ?? 0}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-300 text-sm font-medium">
                <Heart className="w-4 h-4" />
                <span>Health</span>
              </div>
              <span className="text-lg font-bold text-eso-light">
                {attrs.health ?? 0}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-medium">
                <Zap className="w-4 h-4" />
                <span>Stamina</span>
              </div>
              <span className="text-lg font-bold text-eso-light">
                {attrs.stamina ?? 0}
              </span>
            </div>
          </div>
        </div>
      )}

      {hasStats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STAT_GROUPS.map((group) => {
            const visibleEntries = group.entries.filter(
              (e) => stats[e.key] !== undefined,
            );
            if (visibleEntries.length === 0) return null;
            return (
              <div
                key={group.title}
                className="p-4 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-eso-gold">
                  <group.Icon className="w-4 h-4" />
                  <span>{group.title}</span>
                </div>
                <dl className="space-y-2">
                  {visibleEntries.map((entry) => (
                    <div
                      key={entry.key}
                      className="flex items-center justify-between text-xs border-b border-eso-charcoal/40 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <dt className="text-eso-stone">{entry.label}</dt>
                      <dd className="font-semibold text-eso-light tabular-nums">
                        {stats[entry.key].toLocaleString()}
                        {entry.suffix || ""}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
