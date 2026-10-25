import React from "react";
import { useTranslation } from "react-i18next";
import { PrivacyControls } from "../../components/privacy/PrivacyControls";
import { useSettingsStore } from "../../stores/settingsStore";

export function PrivacySettings() {
  const { t } = useTranslation();
  const { config } = useSettingsStore();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1">
          {t("settings.privacy.title")}
        </h2>
        <p className="text-eso-stone text-sm">
          {t("settings.privacy.subtitle")}
        </p>
      </div>

      <PrivacyControls variant="settings" />
    </div>
  );
}
