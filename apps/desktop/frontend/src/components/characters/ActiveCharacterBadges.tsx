import React, { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, PawPrint, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import { HelpButton } from "../help/HelpButton";
import { getCompanionPortraitUrl } from "./companionBusts";

/**
 * Custom Lucide-compatible mount icon (horse head profile) shared across
 * the hero banner and compact roster cards.
 */
export const MountIcon: React.FC<React.SVGProps<SVGSVGElement>> = ({
  className = "w-4 h-4",
  ...props
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
    {...props}
  >
    <path d="M5 20c.5-4.5 2-8.5 5-11l-1-4 3.5 2c2-.2 4 .8 5.5 2.5l2 2.5c.6.8.4 1.9-.4 2.4l-1.6.9c-.8.4-1.8.2-2.4-.5l-1.1-1.3c-1.3 2-.8 5 1 7.5" />
    <path d="M14.5 9.5h.01" />
  </svg>
);

export interface ActiveCharacterBadgesProps {
  character: charModels.Character;
  variant: "hero" | "compact";
  onSelectCompanion?: () => void;
  hiddenMountPet?: boolean;
  onToggleHiddenMountPet?: () => void | Promise<void>;
  savingMountPetPref?: boolean;
}

function toCompanionSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const ActiveCharacterBadges: React.FC<ActiveCharacterBadgesProps> = ({
  character,
  variant,
  onSelectCompanion,
  hiddenMountPet = false,
  onToggleHiddenMountPet,
  savingMountPetPref = false,
}) => {
  const { t } = useTranslation();
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");

  const [companionImgError, setCompanionImgError] = useState(false);
  const [mountImgError, setMountImgError] = useState(false);
  const [petImgError, setPetImgError] = useState(false);

  const activeCompanion = useMemo(() => {
    const companions = character.companions;
    if (!companions) return null;
    const roster = companions.roster || [];
    return (
      roster.find(
        (c) =>
          c.is_active ||
          (companions.active_slug && c.slug === companions.active_slug) ||
          (companions.active_name &&
            c.name.toLowerCase() === companions.active_name.toLowerCase()),
      ) || null
    );
  }, [character.companions]);

  const companionName =
    character.companions?.active_name?.trim() ||
    activeCompanion?.name?.trim() ||
    "";
  const companionSlug =
    activeCompanion?.slug ||
    character.companions?.active_slug ||
    (companionName ? toCompanionSlug(companionName) : "");
  const companionLevel = activeCompanion?.level || 0;

  const mountEntry = character.active_mount;
  const petEntry = character.active_non_combat_pet;
  const mountName = mountEntry?.name?.trim() || "";
  const petName = petEntry?.name?.trim() || "";

  useEffect(() => {
    setCompanionImgError(false);
    setMountImgError(false);
    setPetImgError(false);
  }, [
    character.key,
    companionSlug,
    activeCompanion?.icon_url,
    mountEntry?.icon_url,
    petEntry?.icon_url,
  ]);

  const bundledCompanionPortrait = getCompanionPortraitUrl(companionSlug);
  const companionImageSrc =
    bundledCompanionPortrait ||
    (allowRemoteMedia && activeCompanion?.icon_url && !companionImgError
      ? activeCompanion.icon_url
      : undefined);

  const mountImageSrc =
    allowRemoteMedia && mountEntry?.icon_url && !mountImgError
      ? mountEntry.icon_url
      : undefined;
  const petImageSrc =
    allowRemoteMedia && petEntry?.icon_url && !petImgError
      ? petEntry.icon_url
      : undefined;

  const showMount = Boolean(mountName && !hiddenMountPet);
  const showPet = Boolean(petName && !hiddenMountPet);
  const hasAnyActiveMountOrPet = Boolean(mountName || petName);

  if (variant === "compact") {
    if (!companionName && !showMount && !showPet) {
      return null;
    }

    return (
      <>
        {companionName && (
          <span
            title={t("characters.activeBadges.companionTooltip", {
              name: companionName,
              defaultValue: "Active companion: {{name}}",
            })}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 min-w-0 max-w-[140px]"
          >
            <Users className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{companionName}</span>
          </span>
        )}
        {showMount && (
          <span
            title={t("characters.activeBadges.mountTooltip", {
              name: mountName,
              defaultValue: "Active mount: {{name}}",
            })}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 min-w-0 max-w-[140px]"
          >
            <MountIcon className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{mountName}</span>
          </span>
        )}
        {showPet && (
          <span
            title={t("characters.activeBadges.petTooltip", {
              name: petName,
              defaultValue: "Active non-combat pet: {{name}}",
            })}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 min-w-0 max-w-[140px]"
          >
            <PawPrint className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{petName}</span>
          </span>
        )}
      </>
    );
  }

  const showVisibilityControl = Boolean(
    onToggleHiddenMountPet && (hasAnyActiveMountOrPet || hiddenMountPet),
  );

  if (!companionName && !showMount && !showPet && !showVisibilityControl) {
    return null;
  }

  const companionLabel = t("characters.activeBadges.companionLabel", {
    defaultValue: "Active Companion",
  });
  const mountLabel = t("characters.activeBadges.mountLabel", {
    defaultValue: "Active Mount",
  });
  const petLabel = t("characters.activeBadges.petLabel", {
    defaultValue: "Non-Combat Pet",
  });

  return (
    <div
      data-testid="active-character-badges-hero"
      className="flex flex-wrap items-center justify-center md:justify-start gap-2"
    >
      {companionName && (
        <button
          type="button"
          onClick={onSelectCompanion}
          title={t("characters.activeBadges.companionHeroTooltip", {
            name: companionName,
            defaultValue: "Active Companion: {{name}} — View Companions tab",
          })}
          aria-label={t("characters.activeBadges.companionAria", {
            name: companionName,
            defaultValue: "Active Companion: {{name}}",
          })}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-eso-gold/15 hover:bg-eso-gold/25 text-eso-light border border-eso-gold/35 hover:border-eso-gold/55 transition-colors cursor-pointer min-w-0"
        >
          <Users className="w-3.5 h-3.5 text-eso-gold shrink-0" />
          {companionImageSrc && (
            <span className="w-7 h-7 rounded-md border border-eso-gold/35 bg-eso-navy/80 overflow-hidden shrink-0">
              <img
                src={companionImageSrc}
                alt={companionName}
                onError={() => {
                  if (!bundledCompanionPortrait) {
                    setCompanionImgError(true);
                  }
                }}
                className="w-full h-full object-cover"
              />
            </span>
          )}
          <span className="min-w-0 text-left">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-eso-gold/85 leading-none">
              {companionLabel}
            </span>
            <span className="flex items-center gap-1.5 mt-0.5">
              <span className="text-xs font-semibold text-eso-gold truncate max-w-[180px] leading-tight">
                {companionName}
              </span>
              {companionLevel > 0 && (
                <span className="px-1 py-0.5 rounded text-[10px] font-bold bg-eso-navy/70 text-eso-light border border-eso-gold/30 leading-none shrink-0">
                  Lv {companionLevel}
                </span>
              )}
            </span>
          </span>
        </button>
      )}

      {showMount && (
        <div
          title={t("characters.activeBadges.mountHeroTooltip", {
            name: mountName,
            defaultValue: "Active Mount: {{name}}",
          })}
          aria-label={t("characters.activeBadges.mountAria", {
            name: mountName,
            defaultValue: "Active Mount: {{name}}",
          })}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-eso-gold/10 text-eso-light border border-eso-gold/25 min-w-0"
        >
          <MountIcon className="w-3.5 h-3.5 text-eso-gold shrink-0" />
          {mountImageSrc && (
            <span className="w-7 h-7 rounded-md border border-eso-gold/30 bg-eso-navy/80 overflow-hidden shrink-0">
              <img
                src={mountImageSrc}
                alt={mountName}
                onError={() => setMountImgError(true)}
                className="w-full h-full object-cover"
              />
            </span>
          )}
          <span className="min-w-0 text-left">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-eso-stone leading-none">
              {mountLabel}
            </span>
            <span className="block text-xs font-semibold text-eso-light truncate max-w-[190px] leading-tight mt-0.5">
              {mountName}
            </span>
          </span>
        </div>
      )}

      {showPet && (
        <div
          title={t("characters.activeBadges.petHeroTooltip", {
            name: petName,
            defaultValue: "Active Non-Combat Pet: {{name}}",
          })}
          aria-label={t("characters.activeBadges.petAria", {
            name: petName,
            defaultValue: "Non-Combat Pet: {{name}}",
          })}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-eso-gold/10 text-eso-light border border-eso-gold/25 min-w-0"
        >
          <PawPrint className="w-3.5 h-3.5 text-eso-gold shrink-0" />
          {petImageSrc && (
            <span className="w-7 h-7 rounded-md border border-eso-gold/30 bg-eso-navy/80 overflow-hidden shrink-0">
              <img
                src={petImageSrc}
                alt={petName}
                onError={() => setPetImgError(true)}
                className="w-full h-full object-cover"
              />
            </span>
          )}
          <span className="min-w-0 text-left">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-eso-stone leading-none">
              {petLabel}
            </span>
            <span className="block text-xs font-semibold text-eso-light truncate max-w-[190px] leading-tight mt-0.5">
              {petName}
            </span>
          </span>
        </div>
      )}

      {showVisibilityControl && (
        <div className="inline-flex items-center gap-1">
          {hiddenMountPet ? (
            <button
              type="button"
              onClick={onToggleHiddenMountPet}
              disabled={savingMountPetPref}
              title={t("characters.mountPet.showTooltip", {
                defaultValue:
                  "Show active mount and non-combat pet for this character",
              })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-stone hover:text-eso-light border border-eso-charcoal text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-eso-gold-dim" />
              <span>
                {t("characters.mountPet.showButton", {
                  defaultValue: "Show Active Mount & Pet",
                })}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleHiddenMountPet}
              disabled={savingMountPetPref}
              title={t("characters.mountPet.hideTooltip", {
                defaultValue:
                  "Hide active mount and non-combat pet for this character",
              })}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/70 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>
                {t("characters.mountPet.hideButton", { defaultValue: "Hide" })}
              </span>
            </button>
          )}
          <HelpButton topicId="characters#active-mount-non-combat-pet" />
        </div>
      )}
    </div>
  );
};
