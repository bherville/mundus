import React, { useEffect, useState } from "react";
import { Compass, Eye, EyeOff, LucideIcon, PawPrint } from "lucide-react";
import { useTranslation } from "react-i18next";
import { characters as charModels } from "../../../wailsjs/go/models";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import { HelpButton } from "../help/HelpButton";

export interface ActiveMountPetStripProps {
  character: charModels.Character;
  hidden: boolean;
  onToggleHidden: () => void | Promise<void>;
  saving?: boolean;
}

interface CollectibleTileProps {
  label: string;
  entry?: charModels.CollectibleEntry;
  FallbackIcon: LucideIcon;
  allowRemoteMedia: boolean;
  imgError: boolean;
  onImgError: () => void;
  emptyText: string;
}

const CollectibleTile: React.FC<CollectibleTileProps> = ({
  label,
  entry,
  FallbackIcon,
  allowRemoteMedia,
  imgError,
  onImgError,
  emptyText,
}) => {
  const showIcon = Boolean(allowRemoteMedia && entry?.icon_url && !imgError);
  const hasEntry = Boolean(entry?.name);

  return (
    <div
      className="p-2.5 rounded-xl bg-eso-navy/65 border border-eso-charcoal flex items-center gap-2.5 min-w-0"
      title={hasEntry ? entry?.name : emptyText}
    >
      <div
        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden ${
          hasEntry
            ? "bg-eso-charcoal/80 border-eso-gold/30"
            : "bg-eso-charcoal/50 border-eso-charcoal"
        }`}
      >
        {showIcon ? (
          <img
            src={entry!.icon_url}
            alt={entry!.name}
            onError={onImgError}
            className="w-full h-full object-cover"
          />
        ) : (
          <FallbackIcon
            className={`w-4 h-4 ${
              hasEntry ? "text-eso-gold" : "text-eso-stone/75"
            }`}
          />
        )}
      </div>

      <div className="min-w-0 flex-1 text-left">
        <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
          {label}
        </div>
        {hasEntry ? (
          <div className="text-xs font-semibold text-eso-light truncate">
            {entry!.name}
          </div>
        ) : (
          <div className="text-xs italic text-eso-stone/80 truncate">
            {emptyText}
          </div>
        )}
      </div>
    </div>
  );
};

export const ActiveMountPetStrip: React.FC<ActiveMountPetStripProps> = ({
  character,
  hidden,
  onToggleHidden,
  saving = false,
}) => {
  const { t } = useTranslation();
  const { isEnabled: allowRemoteMedia } = usePrivacyService("remote_media");
  const [mountImgError, setMountImgError] = useState(false);
  const [petImgError, setPetImgError] = useState(false);

  useEffect(() => {
    setMountImgError(false);
    setPetImgError(false);
  }, [
    character.key,
    character.active_mount?.icon_url,
    character.active_non_combat_pet?.icon_url,
  ]);

  if (hidden) {
    return (
      <div className="pt-1 flex items-center justify-center md:justify-start">
        <button
          type="button"
          onClick={onToggleHidden}
          disabled={saving}
          title={t("characters.mountPet.showTooltip", {
            defaultValue:
              "Show active mount and non-combat pet for this character",
          })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-stone hover:text-eso-light border border-eso-charcoal text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-eso-gold-dim" />
          <span>
            {t("characters.mountPet.showButton", {
              defaultValue: "Show Active Mount & Pet",
            })}
          </span>
        </button>
      </div>
    );
  }

  const isFullScan = character.data_level === "full";
  const emptyText = isFullScan
    ? t("characters.mountPet.noneActive", { defaultValue: "None active" })
    : t("characters.mountPet.notScanned", { defaultValue: "Not scanned" });

  const slots = [
    {
      key: "mount",
      label: t("characters.mountPet.mountLabel", { defaultValue: "Mount" }),
      entry: character.active_mount,
      FallbackIcon: Compass,
      imgError: mountImgError,
      onImgError: () => setMountImgError(true),
    },
    {
      key: "pet",
      label: t("characters.mountPet.petLabel", {
        defaultValue: "Non-Combat Pet",
      }),
      entry: character.active_non_combat_pet,
      FallbackIcon: PawPrint,
      imgError: petImgError,
      onImgError: () => setPetImgError(true),
    },
  ];

  return (
    <div
      className="pt-1 space-y-1.5"
      data-testid="active-mount-pet-strip"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
            {t("characters.mountPet.sectionLabel", {
              defaultValue: "Active Mount & Non-Combat Pet",
            })}
          </span>
          <HelpButton topicId="characters#active-mount-non-combat-pet" />
        </div>
        <button
          type="button"
          onClick={onToggleHidden}
          disabled={saving}
          title={t("characters.mountPet.hideTooltip", {
            defaultValue:
              "Hide active mount and non-combat pet for this character",
          })}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/70 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <EyeOff className="w-3 h-3" />
          <span>
            {t("characters.mountPet.hideButton", { defaultValue: "Hide" })}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {slots.map((slot) => (
          <CollectibleTile
            key={slot.key}
            label={slot.label}
            entry={slot.entry}
            FallbackIcon={slot.FallbackIcon}
            allowRemoteMedia={allowRemoteMedia}
            imgError={slot.imgError}
            onImgError={slot.onImgError}
            emptyText={emptyText}
          />
        ))}
      </div>
    </div>
  );
};
