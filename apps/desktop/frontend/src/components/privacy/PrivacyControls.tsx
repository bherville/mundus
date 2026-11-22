import React, { useEffect } from "react";
import {
  LucideIcon,
  ShieldCheck,
  Lock,
  User,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { useSocialStore } from "../../stores/socialStore";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";
import {
  PRIVACY_CATEGORIES,
  PRIVACY_SERVICES,
  PrivacyServiceId,
  PrivacyServiceDefinition,
  PrivacyValues,
  extractPrivacyValues,
} from "../../privacy/registry";

export type { PrivacyValues };

export interface SettingToggleRowProps {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  endpoints?: string[];
  helpTopicId?: string;
}

export function SettingToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
  disabled,
  endpoints,
  helpTopicId,
}: SettingToggleRowProps) {
  return (
    <div className="flex justify-between items-start gap-4 py-3">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-eso-charcoal rounded-lg shrink-0 mt-0.5">
          <Icon className="w-5 h-5 text-eso-gold" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="text-sm font-semibold text-eso-light">{title}</h4>
            {helpTopicId && (
              <HelpButton variant="subtle" topicId={helpTopicId} />
            )}
          </div>
          <p className="text-xs text-eso-stone leading-relaxed">
            {description}
          </p>
          {endpoints && endpoints.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {endpoints.map((ep) => (
                <span
                  key={ep}
                  className="bg-eso-charcoal/60 border border-eso-charcoal text-[11px] font-mono text-eso-stone px-2 py-0.5 rounded"
                  title={`Governed endpoint: ${ep}`}
                >
                  {ep}
                </span>
              ))}
            </div>
          )}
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

export interface PrivacyControlsProps {
  variant?: "settings" | "wizard";
  values?: PrivacyValues;
  onChange?: (key: keyof PrivacyValues, value: any) => void;
  serviceIds?: PrivacyServiceId[];
  hideDisclosures?: boolean;
}

export function PrivacyControls({
  variant = "settings",
  values: propValues,
  onChange: propOnChange,
  serviceIds,
  hideDisclosures = false,
}: PrivacyControlsProps) {
  const { t } = useTranslation();
  const { config, updateConfig, fetchConfig } = useSettingsStore();

  const isControlled = propValues !== undefined && propOnChange !== undefined;
  const currentValues: PrivacyValues = isControlled
    ? propValues
    : extractPrivacyValues(config);

  const getLocalized = (key: string, fallback: string) => {
    const val = t(key);
    return val && val !== key ? val : fallback;
  };

  const handleToggle = async (key: keyof PrivacyValues, val: boolean) => {
    if (isControlled) {
      propOnChange(key, val);
    } else {
      await updateConfig({ [key]: val });
      toast.success(val ? "Setting enabled" : "Setting disabled");
    }
  };

  const handleSubControlChange = async (key: string, val: any) => {
    if (isControlled) {
      (propOnChange as any)(key, val);
    } else {
      await updateConfig({ [key]: val });
      if (
        config?.social_handle &&
        (key === "social_discoverability" || key === "social_sharing_privacy")
      ) {
        const discoverability =
          key === "social_discoverability"
            ? val
            : config.social_discoverability || config.social_privacy_mode || "public";
        const sharing =
          key === "social_sharing_privacy"
            ? val
            : config.social_sharing_privacy || config.social_privacy_mode || "public";
        await useSocialStore.getState().updateProfile(
          config.social_handle,
          config.social_display_name || config.social_handle,
          config.social_email || "",
          sharing,
          discoverability,
          sharing,
        );
        await fetchConfig();
      }
      toast.success("Privacy mode updated");
    }
  };

  const activeServices = serviceIds
    ? PRIVACY_SERVICES.filter((s) => serviceIds.includes(s.id))
    : PRIVACY_SERVICES;

  return (
    <div className="space-y-6">
      {/* Dynamic Privacy Categories & Services */}
      {PRIVACY_CATEGORIES.map((category) => {
        const servicesInCategory = activeServices.filter(
          (s) => s.category === category.id,
        );
        if (servicesInCategory.length === 0) return null;

        const CategoryIcon = category.icon;

        if (variant === "wizard") {
          return (
            <div
              key={category.id}
              className="p-5 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <CategoryIcon className="w-4 h-4 text-eso-gold shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-eso-light">
                    {getLocalized(category.titleKey, category.defaultTitle)}
                  </h3>
                  <p className="text-xs text-eso-stone">
                    {getLocalized(category.descKey, category.defaultDesc)}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-eso-charcoal/40">
                {servicesInCategory.map((service) =>
                  renderServiceItem(
                    service,
                    currentValues,
                    handleToggle,
                    handleSubControlChange,
                    getLocalized,
                  ),
                )}
              </div>
            </div>
          );
        }

        // Standard unified settings card layout matching General/Appearance/Backups
        return (
          <div
            key={category.id}
            className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden"
          >
            <div className="p-6 border-b border-eso-charcoal">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-eso-charcoal rounded-lg shrink-0">
                  <CategoryIcon className="w-5 h-5 text-eso-gold" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-eso-light">
                    {getLocalized(category.titleKey, category.defaultTitle)}
                  </h3>
                  <p className="text-sm text-eso-stone">
                    {getLocalized(category.descKey, category.defaultDesc)}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 divide-y divide-eso-charcoal/40">
              {servicesInCategory.map((service) =>
                renderServiceItem(
                  service,
                  currentValues,
                  handleToggle,
                  handleSubControlChange,
                  getLocalized,
                ),
              )}

              {/* In Settings variant, provide Social summary + Blocked Users under Social category */}
              {category.id === "social" &&
                variant === "settings" &&
                (config?.social_handle ? (
                  <SocialAccountSummaryCard config={config} />
                ) : (
                  <div className="pt-4 mt-2">
                    <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-semibold text-eso-light flex items-center gap-2">
                          <User className="w-4 h-4 text-eso-gold" />
                          {t(
                            "settings.privacy.socialSummaryTitle",
                            "Social Profile & Account Recovery",
                          )}
                        </h4>
                        <p className="text-xs text-eso-stone mt-0.5">
                          {t(
                            "settings.privacy.socialSummaryDesc",
                            "Claim a unique @handle or sign in under Settings -> Account & Sync.",
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            useSocialStore.getState().requestOnboarding()
                          }
                          className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors shadow cursor-pointer"
                        >
                          Claim @Handle
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            useSocialStore.getState().requestOnboarding()
                          }
                          className="px-3 py-1.5 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-light text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          Recover Account
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        );
      })}

      {/* Static Disclosure Cards */}
      {!hideDisclosures && (
        <div
          className={
            variant === "wizard"
              ? "p-5 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4"
              : "bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden"
          }
        >
          <div
            className={
              variant === "wizard" ? "" : "p-6 border-b border-eso-charcoal"
            }
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-charcoal rounded-lg shrink-0">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3
                  className={
                    variant === "wizard"
                      ? "text-sm font-semibold text-eso-light"
                      : "text-lg font-semibold text-eso-light"
                  }
                >
                  {getLocalized(
                    "settings.privacy.disclosureTitle",
                    "Privacy & Data Disclosure",
                  )}
                </h3>
                <p className="text-xs text-eso-stone">
                  {getLocalized(
                    "settings.privacy.disclosureDesc",
                    "Our privacy commitments and local data storage guarantees.",
                  )}
                </p>
              </div>
            </div>
          </div>

          <div
            className={
              variant === "wizard"
                ? "grid grid-cols-1 md:grid-cols-2 gap-4 pt-1"
                : "p-6 grid grid-cols-1 md:grid-cols-2 gap-4"
            }
          >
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
      )}
    </div>
  );
}

function renderServiceItem(
  service: PrivacyServiceDefinition,
  currentValues: PrivacyValues,
  handleToggle: (key: keyof PrivacyValues, val: boolean) => Promise<void>,
  handleSubControlChange: (key: string, val: any) => Promise<void>,
  getLocalized: (key: string, fallback: string) => string,
) {
  const isChecked =
    currentValues[service.configKey] !== undefined
      ? Boolean(currentValues[service.configKey])
      : service.defaultBool;

  return (
    <React.Fragment key={service.id}>
      <SettingToggleRow
        icon={service.icon}
        title={getLocalized(service.titleKey, service.defaultTitle)}
        description={getLocalized(service.descKey, service.defaultDesc)}
        endpoints={service.endpoints}
        helpTopicId={service.helpTopicId}
        checked={isChecked}
        onChange={(checked) =>
          handleToggle(service.configKey as keyof PrivacyValues, checked)
        }
      />

      {/* Visually nested sub-controls aligned under the parent toggle */}
      {[...(service.subControl ? [service.subControl] : []), ...(service.subControls || [])].map((control) => (
        <div
          key={control.id}
          className={`ml-11 mt-1 mb-3 pl-4 border-l-2 border-eso-charcoal/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-opacity ${
            !isChecked ? "opacity-50" : ""
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <h5 className="text-xs font-semibold text-eso-light">
                {control.titleKey
                  ? getLocalized(
                      control.titleKey,
                      control.title,
                    )
                  : control.title}
              </h5>
              {control.helpTopicId && (
                <HelpButton variant="subtle" topicId={control.helpTopicId} />
              )}
            </div>
            <p className="text-xs text-eso-stone mt-0.5">
              {control.descKey
                ? getLocalized(
                    control.descKey,
                    control.description,
                  )
                : control.description}
            </p>
          </div>
          <div className="relative shrink-0">
            <select
              disabled={!isChecked}
              value={
                currentValues[control.configKey] ||
                control.defaultValue
              }
              onChange={(e) =>
                handleSubControlChange(
                  control.configKey,
                  e.target.value,
                )
              }
              className="appearance-none bg-eso-charcoal border border-eso-charcoal-light rounded-lg pl-3 pr-8 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold disabled:cursor-not-allowed cursor-pointer"
            >
              {control.options.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-eso-charcoal text-eso-light"
                >
                  {opt.labelKey
                    ? getLocalized(opt.labelKey, opt.label)
                    : opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-eso-stone absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      ))}
    </React.Fragment>
  );
}

function SocialAccountSummaryCard({ config }: { config: any }) {
  const { t } = useTranslation();
  const { blockedUsers, unblockUser, fetchFriends } = useSocialStore();

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  return (
    <div className="pt-4 mt-2">
      <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/60 rounded-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-eso-light flex items-center gap-2">
              <User className="w-4 h-4 text-eso-gold" />
              {t("settings.privacy.socialProfileTitle", "Social Profile")}
              <span className="text-xs font-mono text-eso-gold bg-eso-gold/10 border border-eso-gold/30 px-2 py-0.5 rounded">
                @{config.social_handle}
              </span>
            </h4>
            <p className="text-xs text-eso-stone mt-1">
              {t(
                "settings.privacy.socialManageInAccount",
                "Manage your display name, discovery email, Portable Recovery Key, and active sessions in Account & Sync.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/settings/account";
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light hover:border-eso-gold text-eso-gold text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <span>
              {t(
                "settings.privacy.openAccountSettings",
                "Manage in Account & Sync",
              )}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="pt-3 border-t border-eso-charcoal/80 space-y-2">
          <h5 className="text-xs font-bold text-eso-stone uppercase tracking-wider">
            Blocked Users ({blockedUsers.length})
          </h5>
          {blockedUsers.length === 0 ? (
            <div className="text-xs text-eso-stone/50 italic py-1">
              No blocked users.
            </div>
          ) : (
            <div className="space-y-2">
              {blockedUsers.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 bg-eso-charcoal/30 border border-eso-charcoal rounded-lg flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold text-eso-stone line-through mr-2">
                      {b.display_name}
                    </span>
                    <span className="text-eso-charcoal-light font-mono">
                      @{b.handle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await unblockUser(b.id);
                        toast.success(`Unblocked @${b.handle}`);
                      } catch (err: any) {
                        toast.error(err.message || "Failed to unblock user");
                      }
                    }}
                    className="px-2 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded transition-colors cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
