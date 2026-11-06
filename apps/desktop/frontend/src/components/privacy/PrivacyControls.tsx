import React from "react";
import { LucideIcon, ShieldCheck, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { toast } from "react-hot-toast";
import {
  PRIVACY_CATEGORIES,
  PRIVACY_SERVICES,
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

export interface PrivacyControlsProps {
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
      toast.success("Privacy mode updated");
    }
  };

  const containerClasses = "space-y-6";
  const cardClasses =
    variant === "wizard"
      ? "p-5 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4"
      : "bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden p-6 space-y-4";

  return (
    <div className={containerClasses}>
      {/* Dynamic Privacy Categories & Services */}
      {PRIVACY_CATEGORIES.map((category) => {
        const servicesInCategory = PRIVACY_SERVICES.filter(
          (s) => s.category === category.id,
        );
        if (servicesInCategory.length === 0) return null;

        return (
          <div key={category.id} className={cardClasses}>
            <div>
              <h3 className="text-base font-semibold text-eso-light mb-1">
                {getLocalized(category.titleKey, category.defaultTitle)}
              </h3>
              <p className="text-xs text-eso-stone">
                {getLocalized(category.descKey, category.defaultDesc)}
              </p>
            </div>

            <div className="divide-y divide-eso-charcoal/40">
              {servicesInCategory.map((service) => {
                const isChecked =
                  currentValues[service.configKey] !== undefined
                    ? Boolean(currentValues[service.configKey])
                    : service.defaultBool;

                return (
                  <React.Fragment key={service.id}>
                    <SettingToggleRow
                      icon={service.icon}
                      title={getLocalized(service.titleKey, service.defaultTitle)}
                      description={getLocalized(
                        service.descKey,
                        service.defaultDesc,
                      )}
                      checked={isChecked}
                      onChange={(checked) =>
                        handleToggle(
                          service.configKey as keyof PrivacyValues,
                          checked,
                        )
                      }
                    />

                    {/* Sub-controls dependent on parent service enablement */}
                    {service.subControl && (
                      <div
                        className={`py-3 flex justify-between items-center gap-4 transition-opacity ${
                          !isChecked ? "opacity-50" : ""
                        }`}
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-eso-light">
                            {service.subControl.title}
                          </h4>
                          <p className="text-xs text-eso-stone mt-0.5">
                            {service.subControl.description}
                          </p>
                        </div>
                        <select
                          disabled={!isChecked}
                          value={
                            currentValues[service.subControl.configKey] ||
                            service.subControl.defaultValue
                          }
                          onChange={(e) =>
                            handleSubControlChange(
                              service.subControl!.configKey,
                              e.target.value,
                            )
                          }
                          className="bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold disabled:cursor-not-allowed"
                        >
                          {service.subControl.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Static Disclosure Cards */}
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
