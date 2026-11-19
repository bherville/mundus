import React, { useEffect, useRef, useState } from "react";
import { Shield, Sparkles, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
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
  onComplete: () => void | Promise<void>;
  onDeferSession?: () => void | Promise<void>;
}

export function PrivacyFeatureModal({
  unacknowledgedServices,
  onComplete,
  onDeferSession,
}: PrivacyFeatureModalProps) {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  const [privacyValues, setPrivacyValues] = useState<PrivacyValues>(() =>
    extractPrivacyValues(config),
  );
  const hasUserEditedRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeferring, setIsDeferring] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasUserEditedRef.current && config) {
      setPrivacyValues(extractPrivacyValues(config));
    }
  }, [config]);

  const serviceIds = unacknowledgedServices.map((s) => s.id);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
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
        const subControls = [
          ...(svc.subControl ? [svc.subControl] : []),
          ...(svc.subControls || []),
        ];
        for (const control of subControls) {
          if (privacyValues[control.configKey] !== undefined) {
            updates[control.configKey] = privacyValues[control.configKey];
          }
        }
      }

      await updateConfig(updates);
      const storeError = useSettingsStore.getState?.()?.error;
      if (storeError) {
        throw new Error(storeError);
      }

      toast.success(
        t("privacyModal.toastSaved", "Privacy preferences saved."),
      );
      await onComplete();
    } catch (err: any) {
      const message =
        err?.message ||
        t(
          "privacyModal.toastFailed",
          "Failed to save privacy preferences. Please try again.",
        );
      setSaveError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeferSession = async () => {
    setIsDeferring(true);
    try {
      if (onDeferSession) {
        await onDeferSession();
      } else {
        useSettingsStore
          .getState?.()
          ?.setSessionPromptSuppressed?.("privacy_consent", true);
        await onComplete();
      }
    } finally {
      setIsDeferring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-feature-modal-title"
        className="max-w-2xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100vh-2rem)]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-eso-charcoal bg-eso-navy/90 flex items-start gap-4 shrink-0">
          <div className="p-3 bg-eso-charcoal rounded-xl border border-eso-gold/30 shrink-0">
            <Shield className="w-6 h-6 text-eso-gold" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                id="privacy-feature-modal-title"
                className="text-xl font-bold text-eso-light"
              >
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
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
          {saveError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/50 text-xs text-red-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-red-100">
                  {t(
                    "privacyModal.saveErrorTitle",
                    "Could not save privacy preferences",
                  )}
                </p>
                <p className="text-red-200/90">{saveError}</p>
              </div>
            </div>
          )}

          <PrivacyControls
            variant="wizard"
            serviceIds={serviceIds}
            hideDisclosures={true}
            values={privacyValues}
            onChange={(key, val) => {
              hasUserEditedRef.current = true;
              setPrivacyValues((prev) => ({ ...prev, [key]: val }));
            }}
          />
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-eso-charcoal flex flex-wrap items-center justify-end gap-3 bg-eso-charcoal/20 shrink-0">
          {saveError && (
            <button
              type="button"
              disabled={isSaving || isDeferring}
              onClick={handleDeferSession}
              className="px-4 py-2.5 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/70 hover:bg-eso-charcoal rounded-lg border border-eso-charcoal-light/40 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {t(
                "privacyModal.deferSession",
                "Continue for This Session",
              )}
            </button>
          )}
          <button
            type="button"
            disabled={isSaving || isDeferring}
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-eso-gold-dim transition-colors shadow-lg shadow-eso-gold/10 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>
              {isSaving
                ? t("privacyModal.saving", "Saving...")
                : t("privacyModal.savePreferences", "Save Privacy Preferences")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
