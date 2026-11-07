import React, { useState } from "react";
import { Shield, Sparkles, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import {
  PrivacyServiceDefinition,
  PrivacyValues,
  extractPrivacyValues,
  buildAcknowledgedServicesMap,
} from "../../privacy/registry";
import { PrivacyControls } from "./PrivacyControls";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";

interface PrivacyFeatureModalProps {
  unacknowledgedServices: PrivacyServiceDefinition[];
  onComplete: () => void;
}

export function PrivacyFeatureModal({
  unacknowledgedServices,
  onComplete,
}: PrivacyFeatureModalProps) {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  const [privacyValues, setPrivacyValues] = useState<PrivacyValues>(() =>
    extractPrivacyValues(config),
  );
  const [isSaving, setIsSaving] = useState(false);

  const serviceIds = unacknowledgedServices.map((s) => s.id);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updates: Record<string, any> = {
        acknowledged_privacy_services: buildAcknowledgedServicesMap(
          config,
          serviceIds,
        ),
      };

      for (const svc of unacknowledgedServices) {
        if (privacyValues[svc.configKey] !== undefined) {
          updates[svc.configKey] = privacyValues[svc.configKey];
        }
        if (
          svc.subControl &&
          privacyValues[svc.subControl.configKey] !== undefined
        ) {
          updates[svc.subControl.configKey] =
            privacyValues[svc.subControl.configKey];
        }
      }

      await updateConfig(updates);
      toast.success(
        t("privacyModal.toastSaved", "Privacy preferences saved."),
      );
      onComplete();
    } catch (err: any) {
      toast.error(err.message || "Failed to save privacy preferences");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="max-w-2xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal bg-eso-navy/90 flex items-start gap-4 shrink-0">
          <div className="p-3 bg-eso-charcoal rounded-xl border border-eso-gold/30 shrink-0">
            <Shield className="w-6 h-6 text-eso-gold" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-eso-light">
                {t(
                  "privacyModal.title",
                  "New Connected Features & Privacy Review",
                )}
              </h2>
              <HelpButton topicId="privacy-and-security#upgrade-consent" />
              <span className="bg-eso-gold/20 text-eso-gold text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                NEW
              </span>
            </div>
            <p className="text-xs text-eso-stone mt-1 leading-relaxed">
              {t(
                "privacyModal.description",
                "Mundus has added new feature(s) that connect to external network services. Because your privacy is paramount, you can review and configure your preferences before using them.",
              )}
            </p>
          </div>
        </div>

        {/* Scrollable Privacy Controls for Unacknowledged Services */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <PrivacyControls
            variant="wizard"
            serviceIds={serviceIds}
            hideDisclosures={true}
            values={privacyValues}
            onChange={(key, val) =>
              setPrivacyValues((prev) => ({ ...prev, [key]: val }))
            }
          />
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-eso-charcoal flex justify-end gap-3 bg-eso-charcoal/20 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-eso-gold-dim transition-colors shadow-lg shadow-eso-gold/10 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {t("privacyModal.savePreferences", "Save Privacy Preferences")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
