import React from "react";
import { useTranslation } from "react-i18next";
import { PrivacyControls } from "../../components/privacy/PrivacyControls";
import { useSettingsStore } from "../../stores/settingsStore";
import { HelpButton } from "../../components/help/HelpButton";

export function PrivacySettings() {
  const { t } = useTranslation();
  const { config } = useSettingsStore();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>{t("settings.privacy.title")}</span>
          <HelpButton topicId="privacy-and-security#service-registry" />
        </h2>
        <p className="text-eso-stone text-sm">
          {t("settings.privacy.subtitle")}
        </p>
      </div>

      <PrivacyControls variant="settings" />
    </div>
  );
}
