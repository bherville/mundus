import React from "react";
import { Shield, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { toast } from "react-hot-toast";

interface WeeklyVendorsOptOutProps {
  onDismiss?: () => void;
}

export function WeeklyVendorsOptOutCard({ onDismiss }: WeeklyVendorsOptOutProps) {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  const handleEnable = async () => {
    await updateConfig({ weekly_vendors_enabled: true });
    toast.success("Weekly vendor tracking enabled");
  };

  const handleHidePermanently = async () => {
    const suppressed = { ...(config?.suppressed_prompts || {}) };
    suppressed["dashboard_vendors_opt_out"] = true;
    await updateConfig({ suppressed_prompts: suppressed });
    if (onDismiss) {
      onDismiss();
    }
  };

  if (config?.suppressed_prompts?.["dashboard_vendors_opt_out"]) {
    return null;
  }

  return (
    <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl p-6 relative overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-eso-charcoal/60 rounded-xl text-eso-gold shrink-0 mt-1">
            <Shield className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-eso-light flex items-center gap-2">
              <span>{t("dashboard.vendorsOptOutTitle", "Weekly Reset Tracker is Disabled")}</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-eso-charcoal text-eso-stone border border-eso-charcoal/80">
                Privacy Protected
              </span>
            </h3>
            <p className="text-sm text-eso-stone max-w-2xl leading-relaxed">
              {t(
                "dashboard.vendorsOptOutDesc",
                "Mundus can track rotating weekly inventories for the Golden Vendor, Luxury Furnisher, Filer Ool, Tel Var Merchant, and Scholarium Script Vendor. Network requests for weekly vendors are currently opted out in your Privacy Settings.",
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleEnable}
                className="inline-flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t("dashboard.enableVendors", "Enable Weekly Vendor Tracker")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = "#/settings/privacy";
                }}
                className="text-xs text-eso-gold/80 hover:underline cursor-pointer"
              >
                {t("dashboard.managePrivacy", "Review Governed Endpoints in Settings &rarr;")}
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleHidePermanently}
          className="self-start md:self-center text-xs text-eso-stone/80 hover:text-eso-light transition-colors px-3 py-1.5 rounded hover:bg-eso-charcoal/40"
        >
          {t("common.dismiss", "Dismiss & Hide")}
        </button>
      </div>
    </div>
  );
}
