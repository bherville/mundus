import React from "react";
import {
  Link2,
  RefreshCw,
  Package,
  Image as ImageIcon,
  ShieldCheck,
  Lock,
  LucideIcon,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { toast } from "react-hot-toast";

export interface PrivacyValues {
  share_shortener_enabled: boolean;
  auto_check_updates: boolean;
  auto_check_addon_updates: boolean;
  load_remote_media: boolean;
  social_enabled?: boolean;
  social_privacy_mode?: string;
}

interface SettingToggleRowProps {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function SettingToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
  disabled,
}: SettingToggleRowProps) {
  return (
    <div className="flex justify-between items-start gap-4 py-3">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-eso-charcoal rounded-lg shrink-0 mt-0.5">
          <Icon className="w-5 h-5 text-eso-gold" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-eso-light">{title}</h4>
          <p className="text-xs text-eso-stone mt-0.5 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          checked ? "bg-eso-gold" : "bg-eso-charcoal"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

interface PrivacyControlsProps {
  variant?: "settings" | "wizard";
  values?: PrivacyValues;
  onChange?: (key: keyof PrivacyValues, value: boolean) => void;
}

export function PrivacyControls({
  variant = "settings",
  values: propValues,
  onChange: propOnChange,
}: PrivacyControlsProps) {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  const isControlled = propValues !== undefined && propOnChange !== undefined;

  const currentValues: PrivacyValues = isControlled
    ? propValues
    : {
        share_shortener_enabled:
          config?.share_shortener_enabled !== undefined
            ? config.share_shortener_enabled
            : true,
        auto_check_updates:
          config?.auto_check_updates !== undefined
            ? config.auto_check_updates
            : true,
        auto_check_addon_updates:
          config?.auto_check_addon_updates !== undefined
            ? config.auto_check_addon_updates
            : true,
        load_remote_media:
          config?.load_remote_media !== undefined
            ? config.load_remote_media
            : true,
        social_enabled:
          config?.social_enabled !== undefined
            ? config.social_enabled
            : true,
        social_privacy_mode: config?.social_privacy_mode || "public",
      };

  const handleToggle = async (key: keyof PrivacyValues, val: boolean) => {
    if (isControlled) {
      propOnChange(key, val);
    } else {
      await updateConfig({ [key]: val });
      toast.success(val ? "Setting enabled" : "Setting disabled");
    }
  };

  const containerClasses = variant === "wizard" ? "space-y-6" : "space-y-6";

  const cardClasses =
    variant === "wizard"
      ? "p-5 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4"
      : "bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden p-6 space-y-4";

  return (
    <div className={containerClasses}>
      {/* 1. Sharing & Link Privacy */}
      <div className={cardClasses}>
        <div>
          <h3 className="text-base font-semibold text-eso-light mb-1">
            {t("settings.privacy.sharingTitle")}
          </h3>
          <p className="text-xs text-eso-stone">
            Configure how Mundus generates shared addon links and communicates
            with URL shortening services.
          </p>
        </div>

        <div className="divide-y divide-eso-charcoal/40">
          <SettingToggleRow
            icon={Link2}
            title={t("settings.privacy.shortenerTitle")}
            description={t("settings.privacy.shortenerDesc")}
            checked={currentValues.share_shortener_enabled}
            onChange={(checked) =>
              handleToggle("share_shortener_enabled", checked)
            }
          />
        </div>
      </div>

      {/* 2. Network & Updates */}
      <div className={cardClasses}>
        <div>
          <h3 className="text-base font-semibold text-eso-light mb-1">
            {t("settings.privacy.networkTitle")}
          </h3>
          <p className="text-xs text-eso-stone">
            Control automatic background network requests for application and
            addon updates.
          </p>
        </div>

        <div className="divide-y divide-eso-charcoal/40">
          <SettingToggleRow
            icon={RefreshCw}
            title={t("settings.privacy.appUpdatesTitle")}
            description={t("settings.privacy.appUpdatesDesc")}
            checked={currentValues.auto_check_updates}
            onChange={(checked) => handleToggle("auto_check_updates", checked)}
          />
          <SettingToggleRow
            icon={Package}
            title={t("settings.privacy.addonUpdatesTitle")}
            description={t("settings.privacy.addonUpdatesDesc")}
            checked={currentValues.auto_check_addon_updates}
            onChange={(checked) =>
              handleToggle("auto_check_addon_updates", checked)
            }
          />
        </div>
      </div>

      {/* 3. Media & Content */}
      <div className={cardClasses}>
        <div>
          <h3 className="text-base font-semibold text-eso-light mb-1">
            {t("settings.privacy.mediaTitle")}
          </h3>
          <p className="text-xs text-eso-stone">
            Control third-party content and image loading while browsing addons.
          </p>
        </div>

        <div className="divide-y divide-eso-charcoal/40">
          <SettingToggleRow
            icon={ImageIcon}
            title={t("settings.privacy.remoteMediaTitle")}
            description={t("settings.privacy.remoteMediaDesc")}
            checked={currentValues.load_remote_media}
            onChange={(checked) => handleToggle("load_remote_media", checked)}
          />
        </div>
      </div>

      {/* 4. Social Sharing & Visibility */}
      <div className={cardClasses}>
        <div>
          <h3 className="text-base font-semibold text-eso-light mb-1">
            Social Sharing & In-App Discovery
          </h3>
          <p className="text-xs text-eso-stone">
            Control your in-app discoverability and who can share addons with you.
          </p>
        </div>

        <div className="divide-y divide-eso-charcoal/40">
          <SettingToggleRow
            icon={Users}
            title="Enable In-App Social Sharing"
            description="Allow discovering users and sharing addons directly within Mundus."
            checked={currentValues.social_enabled !== false}
            onChange={(checked) => handleToggle("social_enabled" as any, checked)}
          />

          <div className="py-3 flex justify-between items-center gap-4">
            <div>
              <h4 className="text-sm font-semibold text-eso-light">
                Discoverability & Sharing Privacy
              </h4>
              <p className="text-xs text-eso-stone mt-0.5">
                Choose who can find your profile and send addon shares to your inbox.
              </p>
            </div>
            <select
              value={currentValues.social_privacy_mode || "public"}
              onChange={async (e) => {
                const val = e.target.value;
                if (isControlled) {
                  propOnChange("social_privacy_mode" as any, val as any);
                } else {
                  await updateConfig({ social_privacy_mode: val });
                  toast.success("Privacy mode updated");
                }
              }}
              className="bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
            >
              <option value="public">Public (Everyone)</option>
              <option value="friends_only">Friends Only</option>
              <option value="private">Private (Hidden)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Privacy & Data Disclosure Cards */}
      <div className={cardClasses}>
        <div>
          <h3 className="text-base font-semibold text-eso-light mb-1">
            {t("settings.privacy.disclosureTitle")}
          </h3>
          <p className="text-xs text-eso-stone">
            Our privacy commitments and local data storage guarantees.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="bg-eso-navy p-4 rounded-lg border border-eso-charcoal flex gap-3">
            <div className="p-2 bg-eso-charcoal rounded-lg shrink-0 h-fit">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-eso-light mb-1">
                {t("settings.privacy.localCompanionTitle")}
              </h4>
              <p className="text-xs text-eso-stone leading-relaxed">
                {t("settings.privacy.localCompanionDesc")}
              </p>
            </div>
          </div>

          <div className="bg-eso-navy p-4 rounded-lg border border-eso-charcoal flex gap-3">
            <div className="p-2 bg-eso-charcoal rounded-lg shrink-0 h-fit">
              <Lock className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-eso-light mb-1">
                {t("settings.privacy.zeroTelemetryTitle")}
              </h4>
              <p className="text-xs text-eso-stone leading-relaxed">
                {t("settings.privacy.zeroTelemetryDesc")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
