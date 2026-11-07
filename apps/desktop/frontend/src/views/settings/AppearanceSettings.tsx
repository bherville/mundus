import React from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { Palette, Globe } from "lucide-react";
import { themes } from "../../themes/engine";
import { useTranslation } from "react-i18next";
import { HelpButton } from "../../components/help/HelpButton";

export function AppearanceSettings() {
  const { config, updateConfig } = useSettingsStore();
  const { t } = useTranslation();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>{t("settings.appearance.title")}</span>
          <HelpButton topicId="settings-and-configuration#appearance" />
        </h2>
        <p className="text-eso-stone text-sm">
          {t("settings.appearance.subtitle")}
        </p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Palette className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                {t("settings.appearance.themeTitle")}
              </h3>
              <p className="text-sm text-eso-stone">
                {t("settings.appearance.themeSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            {["system", ...themes.map((t) => t.id)].map((themeId) => {
              const label =
                themeId === "system"
                  ? t("settings.appearance.system")
                  : themes.find((t) => t.id === themeId)?.name || themeId;
              return (
                <button
                  key={themeId}
                  onClick={() => updateConfig({ theme: themeId })}
                  className={`flex-1 py-3 px-4 rounded-lg font-medium border transition-colors ${
                    config.theme === themeId
                      ? "bg-eso-gold/10 border-eso-gold text-eso-gold"
                      : "bg-eso-charcoal border-eso-charcoal text-eso-stone hover:text-eso-light hover:border-eso-stone"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Globe className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                {t("settings.appearance.languageTitle")}
              </h3>
              <p className="text-sm text-eso-stone">
                {t("settings.appearance.languageSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            {[
              { id: "en", label: "English" },
              { id: "de", label: "Deutsch" },
            ].map((lang) => (
              <button
                key={lang.id}
                onClick={() => updateConfig({ locale: lang.id })}
                className={`flex-1 py-3 px-4 rounded-lg font-medium border transition-colors ${
                  (config.locale || "en") === lang.id
                    ? "bg-eso-gold/10 border-eso-gold text-eso-gold"
                    : "bg-eso-charcoal border-eso-charcoal text-eso-stone hover:text-eso-light hover:border-eso-stone"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
