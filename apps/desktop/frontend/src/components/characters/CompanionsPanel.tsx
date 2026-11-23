import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Lock,
  Sparkles,
  Users,
  Shield,
  Info,
} from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import { HelpButton } from "../help/HelpButton";
import { getCompanionPortraitUrl } from "./companionBusts";
import { CompanionPaperDoll } from "./CompanionPaperDoll";

interface CompanionsPanelProps {
  character: charModels.Character;
}

type OwnershipFilter = "all" | "unlocked" | "locked";

const CompanionRosterCard: React.FC<{
  companion: charModels.CompanionStatus;
  selected: boolean;
  onSelect: () => void;
  allowRemoteMedia: boolean;
}> = ({ companion, selected, onSelect, allowRemoteMedia }) => {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [companion.slug, companion.icon_url]);

  const bundledPortraitUrl = getCompanionPortraitUrl(companion.slug);
  const resolvedIconUrl =
    bundledPortraitUrl ||
    (allowRemoteMedia && companion.icon_url && !imgErr
      ? companion.icon_url
      : undefined);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
        selected
          ? "ring-2 ring-eso-gold border-eso-gold bg-eso-charcoal/80"
          : companion.is_active
            ? "border-eso-gold/60 bg-eso-gold/10 hover:border-eso-gold"
            : companion.unlocked
              ? "border-emerald-500/35 bg-emerald-950/15 hover:border-emerald-400/60"
              : "border-eso-charcoal/70 bg-eso-navy/40 opacity-75 hover:opacity-100 hover:border-eso-stone/50"
      }`}
    >
      <div
        className={`w-11 h-11 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden ${
          companion.is_active
            ? "bg-eso-gold/15 border-eso-gold/50"
            : companion.unlocked
              ? "bg-emerald-950/40 border-emerald-500/40"
              : "bg-eso-charcoal/70 border-eso-charcoal"
        }`}
      >
        {resolvedIconUrl ? (
          <img
            src={resolvedIconUrl}
            alt={companion.name}
            onError={() => {
              if (!bundledPortraitUrl) setImgErr(true);
            }}
            className={`w-full h-full object-cover ${
              !companion.unlocked ? "grayscale opacity-60" : ""
            }`}
          />
        ) : companion.unlocked ? (
          <Users className="w-5 h-5 text-eso-gold" />
        ) : (
          <Lock className="w-4 h-4 text-eso-stone" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-sm font-semibold truncate ${
              companion.unlocked ? "text-eso-light" : "text-eso-stone"
            }`}
          >
            {companion.name}
          </span>
          {companion.is_active ? (
            <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-eso-gold/20 text-eso-gold border border-eso-gold/40">
              <Sparkles className="w-2.5 h-2.5" />
              Active
            </span>
          ) : companion.unlocked ? (
            <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-2.5 h-2.5" />
              Owned
            </span>
          ) : (
            <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-eso-charcoal text-eso-stone border border-eso-charcoal">
              <Lock className="w-2.5 h-2.5" />
              Not Owned
            </span>
          )}
        </div>

        <p className="text-[11px] text-eso-stone truncate mt-0.5">
          {[companion.class, companion.chapter].filter(Boolean).join(" · ")}
        </p>

        <div className="flex items-center gap-2 mt-1 text-[10px] text-eso-stone/90">
          {companion.unlocked ? (
            <>
              {companion.level ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-charcoal/70 text-eso-light font-semibold">
                  <span>Lv {companion.level}</span>
                  {companion.level >= 20 && (
                    <span className="text-[9px] text-eso-gold font-bold uppercase">
                      Max
                    </span>
                  )}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-eso-charcoal/50 text-eso-stone">
                  Lv —
                </span>
              )}
              {companion.equipment && companion.equipment.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-eso-gold-dim">
                  <Shield className="w-3 h-3" />
                  {companion.equipment.length} gear
                </span>
              ) : null}
            </>
          ) : (
            <span
              className="text-eso-stone/75 truncate"
              title={
                companion.account_unlocked
                  ? "Unlocked by another character on this account; quest not completed on this character"
                  : "Not owned on this character"
              }
            >
              {companion.account_unlocked
                ? "Not owned on char · Unlocked elsewhere on account"
                : "Not owned on this character"}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export const CompanionsPanel: React.FC<CompanionsPanelProps> = ({
  character,
}) => {
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const [filter, setFilter] = useState<OwnershipFilter>("all");

  const companions = character.companions;
  const roster = useMemo(() => companions?.roster || [], [companions?.roster]);

  const defaultSelectedSlug = useMemo(() => {
    const active = roster.find((c) => c.is_active);
    if (active) return active.slug;
    const firstUnlocked = roster.find((c) => c.unlocked);
    if (firstUnlocked) return firstUnlocked.slug;
    return roster[0]?.slug || "";
  }, [roster]);

  const [selectedSlug, setSelectedSlug] = useState<string>(defaultSelectedSlug);

  useEffect(() => {
    setSelectedSlug(defaultSelectedSlug);
  }, [character.key, defaultSelectedSlug]);

  const selectedCompanion = useMemo(() => {
    if (roster.length === 0) return null;
    return roster.find((c) => c.slug === selectedSlug) || roster[0];
  }, [roster, selectedSlug]);

  const unlockedList = useMemo(
    () => roster.filter((c) => c.unlocked),
    [roster],
  );
  const lockedList = useMemo(() => roster.filter((c) => !c.unlocked), [roster]);
  const totalCount = companions?.total_count ?? roster.length;
  const ownedCount =
    roster.length > 0 ? unlockedList.length : (companions?.unlocked_count ?? 0);
  const notOwnedCount = Math.max(0, totalCount - ownedCount);
  const isScanned = Boolean(companions?.scanned || ownedCount > 0);

  const filteredRoster = useMemo(() => {
    switch (filter) {
      case "unlocked":
        return unlockedList;
      case "locked":
        return lockedList;
      default:
        return roster;
    }
  }, [filter, roster, unlockedList, lockedList]);

  const activeCompanion = useMemo(() => {
    if (!companions?.active_name && !companions?.active_slug) return null;
    return (
      roster.find(
        (c) =>
          c.is_active ||
          (companions.active_slug && c.slug === companions.active_slug) ||
          (companions.active_name &&
            c.name.toLowerCase() === companions.active_name.toLowerCase()),
      ) || null
    );
  }, [roster, companions?.active_name, companions?.active_slug]);

  const activeEquipment = useMemo(() => {
    if (!selectedCompanion || !selectedCompanion.unlocked) return [];
    if (
      selectedCompanion.equipment &&
      selectedCompanion.equipment.length > 0
    ) {
      return selectedCompanion.equipment;
    }
    if (selectedCompanion.is_active && companions?.active_equipment) {
      return companions.active_equipment;
    }
    return [];
  }, [selectedCompanion, companions?.active_equipment]);

  return (
    <div className="space-y-6">
      {/* Active Companion Banner */}
      <div className="p-4 rounded-xl bg-eso-navy/70 border border-eso-charcoal flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-lg ${
              companions?.active_name
                ? "bg-eso-gold/15 text-eso-gold"
                : "bg-eso-charcoal/70 text-eso-stone"
            }`}
          >
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-eso-stone font-semibold">
                Active Companion on {character.name}
              </span>
              <HelpButton topicId="characters#companions" />
            </div>
            <div className="text-base font-bold text-eso-light mt-0.5 flex flex-wrap items-center gap-2">
              {companions?.active_name ? (
                <>
                  <span className="text-eso-gold">
                    {companions.active_name}
                  </span>
                  {activeCompanion?.level ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-eso-charcoal/80 text-eso-light border border-eso-gold/30">
                      Lv {activeCompanion.level} / 20
                      {activeCompanion.level >= 20 && (
                        <span className="text-[9px] font-bold uppercase text-eso-gold">
                          Max
                        </span>
                      )}
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="text-eso-stone font-normal text-sm">
                  No companion currently summoned at last scan
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {!isScanned ? (
            <span className="px-2.5 py-1 rounded-full bg-eso-charcoal text-eso-stone border border-eso-charcoal font-medium">
              Unscanned ({totalCount} in catalog)
            </span>
          ) : (
            <>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                {ownedCount}/{totalCount} Owned
              </span>
              <span className="px-2.5 py-1 rounded-full bg-eso-charcoal text-eso-stone border border-eso-charcoal font-medium">
                {notOwnedCount}/{totalCount} Not Owned
              </span>
            </>
          )}
        </div>
      </div>

      {!companions?.scanned && (
        <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-100/90">
          <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            {character.data_level === "full" ? (
              <>
                Your last scan on{" "}
                <strong className="text-amber-200">{character.name}</strong> did
                not include companion data. Update{" "}
                <strong className="text-amber-200">Mundus Advisor</strong> to
                the latest version, summon each companion once, and run{" "}
                <code className="text-amber-200">/reloadui</code> (or click{" "}
                <strong className="text-amber-200">
                  Scan &amp; Save to Disk
                </strong>{" "}
                in add-on settings) — Mundus Desktop updates automatically once
                saved.
              </>
            ) : (
              <>
                Companion roster &amp; gear details require an in-game scan on{" "}
                <strong className="text-amber-200">{character.name}</strong>{" "}
                with Mundus Advisor&apos;s Characters module enabled (saved on{" "}
                <code className="text-amber-200">/reloadui</code> or logout).
              </>
            )}
          </span>
        </div>
      )}

      {/* Companion Ownership Roster */}
      {roster.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
              Companion Roster on {character.name} (Owned vs. Not Owned)
            </h4>
            <div className="flex items-center gap-1 bg-eso-navy/80 p-1 rounded-lg border border-eso-charcoal text-xs">
              {(
                [
                  { id: "all", label: `All (${roster.length})` },
                  { id: "unlocked", label: `Owned (${unlockedList.length})` },
                  { id: "locked", label: `Not Owned (${lockedList.length})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    filter === opt.id
                      ? "bg-eso-gold text-eso-navy font-semibold"
                      : "text-eso-stone hover:text-eso-light"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredRoster.length === 0 ? (
            <div className="p-4 rounded-xl border border-eso-charcoal text-center text-xs text-eso-stone">
              No companions match this filter.
            </div>
          ) : filter === "all" &&
            unlockedList.length > 0 &&
            lockedList.length > 0 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
                  Owned on {character.name} ({unlockedList.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {unlockedList.map((comp) => (
                    <CompanionRosterCard
                      key={comp.slug || comp.name}
                      companion={comp}
                      selected={selectedCompanion?.slug === comp.slug}
                      onSelect={() => setSelectedSlug(comp.slug)}
                      allowRemoteMedia={allowRemoteMedia}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-eso-stone uppercase tracking-wider">
                  Not Owned on {character.name} ({lockedList.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {lockedList.map((comp) => (
                    <CompanionRosterCard
                      key={comp.slug || comp.name}
                      companion={comp}
                      selected={selectedCompanion?.slug === comp.slug}
                      onSelect={() => setSelectedSlug(comp.slug)}
                      allowRemoteMedia={allowRemoteMedia}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredRoster.map((comp) => (
                <CompanionRosterCard
                  key={comp.slug || comp.name}
                  companion={comp}
                  selected={selectedCompanion?.slug === comp.slug}
                  onSelect={() => setSelectedSlug(comp.slug)}
                  allowRemoteMedia={allowRemoteMedia}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Companion Gear Paper-Doll */}
      {selectedCompanion && (
        <div className="pt-4 border-t border-eso-charcoal space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                Companion Gear Paper-Doll —{" "}
                <span className="text-eso-gold">{selectedCompanion.name}</span>
              </h4>
              {!selectedCompanion.unlocked ? (
                <span className="px-2 py-0.5 rounded text-[11px] bg-eso-charcoal/50 text-eso-stone border border-eso-charcoal">
                  Not Owned
                </span>
              ) : selectedCompanion.level ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-eso-charcoal/80 text-eso-light border border-eso-gold/30">
                  Lv {selectedCompanion.level} / 20
                  {selectedCompanion.level >= 20 && (
                    <span className="text-[9px] font-bold uppercase text-eso-gold">
                      Max
                    </span>
                  )}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[11px] bg-eso-charcoal/50 text-eso-stone border border-eso-charcoal">
                  Lv — / 20
                </span>
              )}
            </div>
            <span className="text-xs text-eso-stone">
              {activeEquipment.length} / 12 slots equipped
            </span>
          </div>

          <CompanionPaperDoll
            companion={selectedCompanion}
            equipment={activeEquipment}
            characterName={character.name}
          />
        </div>
      )}
    </div>
  );
};
