import React, { useState } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import {
  FolderOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  ArrowRight,
  ArrowLeft,
  Shield,
} from "lucide-react";
import { AutoDetectModal } from "../components/AutoDetectModal";
import { GetVersion } from "../../wailsjs/go/main/App";
import {
  PrivacyControls,
  PrivacyValues,
} from "../components/privacy/PrivacyControls";

export function SetupWizardView() {
  const { config, updateConfig, selectDirectory, addContext, switchContext } =
    useSettingsStore();

  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [contexts, setContexts] = useState<
    { name: string; addonPath: string }[]
  >([{ name: "Live", addonPath: "" }]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [privacyValues, setPrivacyValues] = useState<PrivacyValues>({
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
      config?.load_remote_media !== undefined ? config.load_remote_media : true,
    social_enabled:
      config?.social_enabled !== undefined ? config.social_enabled : true,
    social_privacy_mode: config?.social_privacy_mode || "public",
  });

  const handleAutoDetectSuccess = (detected: Record<string, string>) => {
    const newContexts: { name: string; addonPath: string }[] = [];
    if (detected["Live"]) {
      newContexts.push({ name: "Live", addonPath: detected["Live"] });
    }
    if (detected["PTS"]) {
      newContexts.push({ name: "PTS", addonPath: detected["PTS"] });
    }

    if (newContexts.length > 0) {
      setContexts(newContexts);
    }
    setIsModalOpen(false);
  };

  const handleSelectDir = async (index: number) => {
    const path = await selectDirectory();
    if (path) {
      const newCtxs = [...contexts];
      newCtxs[index].addonPath = path;
      setContexts(newCtxs);
    }
  };

  const handleAddContextLine = () => {
    setContexts([
      ...contexts,
      { name: `Context ${contexts.length + 1}`, addonPath: "" },
    ]);
  };

  const handleRemoveContextLine = (index: number) => {
    setContexts(contexts.filter((_, i) => i !== index));
  };

  const handleComplete = async () => {
    // Add all contexts
    for (const ctx of contexts) {
      if (ctx.name && ctx.addonPath) {
        await addContext(ctx.name, ctx.addonPath);
      }
    }
    if (contexts[0]?.name) {
      await switchContext(contexts[0].name);
    }

    let currentVersion = "";
    try {
      currentVersion = await GetVersion();
    } catch {
      // ignore
    }

    await updateConfig({
      setup_complete: true,
      last_seen_app_version: currentVersion,
      update_check_prompted: true,
      share_shortener_enabled: privacyValues.share_shortener_enabled,
      auto_check_updates: privacyValues.auto_check_updates,
      auto_check_addon_updates: privacyValues.auto_check_addon_updates,
      load_remote_media: privacyValues.load_remote_media,
      social_enabled: privacyValues.social_enabled,
      social_privacy_mode: privacyValues.social_privacy_mode,
    });
  };

  const isReady =
    contexts.length > 0 &&
    contexts.every((c) => c.name.trim() !== "" && c.addonPath !== "");

  return (
    <div className="flex h-screen bg-eso-charcoal items-center justify-center p-8 overflow-y-auto">
      <div className="max-w-3xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden relative my-auto">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />

        <div className="p-10">
          <div className="text-center mb-6">
            <h1 className="text-4xl font-display text-eso-gold tracking-wider uppercase mb-2">
              Mundus
            </h1>
            <p className="text-eso-stone">
              Welcome to your new ESO Addon Manager
            </p>
          </div>

          {/* Stepper Progress Indicator */}
          <div className="flex items-center justify-center gap-3 mb-8">
            <button
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                currentStep === 1
                  ? "bg-eso-gold text-eso-navy"
                  : "bg-eso-charcoal text-eso-stone hover:text-eso-light"
              }`}
            >
              <span>1</span>
              <span>Game Folders</span>
            </button>
            <div className="w-8 h-0.5 bg-eso-charcoal" />
            <button
              onClick={() => {
                if (isReady) setCurrentStep(2);
              }}
              disabled={!isReady}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                currentStep === 2
                  ? "bg-eso-gold text-eso-navy"
                  : isReady
                    ? "bg-eso-charcoal text-eso-stone hover:text-eso-light cursor-pointer"
                    : "bg-eso-charcoal/50 text-eso-stone/50 cursor-not-allowed"
              }`}
            >
              <span>2</span>
              <span>Privacy & Network</span>
            </button>
          </div>

          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-xl font-semibold text-eso-light mb-1">
                      Configure Contexts
                    </h2>
                    <p className="text-sm text-eso-stone">
                      Mundus uses "Contexts" to manage addons for multiple
                      installations (e.g. Live, PTS, EU). Add at least one.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-sm font-bold rounded-lg transition-colors border border-eso-gold cursor-pointer"
                    >
                      <Search className="w-4 h-4" /> Auto-Detect
                    </button>
                    <button
                      onClick={handleAddContextLine}
                      className="flex items-center gap-2 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-sm font-medium rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>
                </div>

                {contexts.map((ctx, index) => (
                  <div
                    key={index}
                    className="flex items-end gap-3 bg-eso-navy p-3 rounded-lg border border-eso-charcoal"
                  >
                    <div className="flex-1">
                      <label className="block text-xs text-eso-stone mb-1 ml-1">
                        Name
                      </label>
                      <input
                        type="text"
                        value={ctx.name}
                        onChange={(e) => {
                          const newCtxs = [...contexts];
                          newCtxs[index].name = e.target.value;
                          setContexts(newCtxs);
                        }}
                        placeholder="e.g. Live"
                        className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none focus:border-eso-gold/50"
                      />
                    </div>
                    <div className="flex-[2]">
                      <label className="block text-xs text-eso-stone mb-1 ml-1">
                        Addon Folder
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          readOnly
                          value={ctx.addonPath}
                          placeholder="No path selected"
                          className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                        />
                        <button
                          onClick={() => handleSelectDir(index)}
                          className="px-3 py-2 bg-eso-charcoal hover:bg-eso-stone/20 rounded-lg text-eso-light font-medium transition-colors cursor-pointer"
                        >
                          Browse
                        </button>
                      </div>
                    </div>
                    {contexts.length > 1 && (
                      <button
                        onClick={() => handleRemoveContextLine(index)}
                        className="p-2 text-eso-stone hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors h-[38px] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-4">
                <button
                  onClick={() => setCurrentStep(2)}
                  disabled={!isReady}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Next: Privacy Preferences</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="mb-2">
                <h2 className="flex items-center gap-2 text-xl font-semibold text-eso-light mb-1">
                  <Shield className="w-5 h-5 text-eso-gold" />
                  Privacy & Network Preferences
                </h2>
                <p className="text-sm text-eso-stone">
                  Configure how Mundus communicates with outside services. You
                  can change these preferences at any time in Settings.
                </p>
              </div>

              <div className="max-h-[50vh] overflow-y-auto pr-1">
                <PrivacyControls
                  variant="wizard"
                  values={privacyValues}
                  onChange={(key, val) =>
                    setPrivacyValues((prev) => ({ ...prev, [key]: val }))
                  }
                />
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-eso-charcoal/50">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors cursor-pointer border border-eso-charcoal"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  onClick={handleComplete}
                  disabled={!isReady}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Finish Setup</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <AutoDetectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleAutoDetectSuccess}
      />
    </div>
  );
}
