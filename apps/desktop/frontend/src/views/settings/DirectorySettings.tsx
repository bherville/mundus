import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { useSettingsStore } from "../../stores/settingsStore";
import { FolderOpen, Plus, Trash2, ShieldAlert, Search } from "lucide-react";
import { store } from "../../../wailsjs/go/models";
import { AutoDetectModal } from "../../components/AutoDetectModal";
import { HelpButton } from "../../components/help/HelpButton";

export function DirectorySettings() {
  const {
    config,
    activeContextName,
    switchContext,
    addContext,
    removeContext,
    selectDirectory,
    selectSavedVariablesDirectory,
    updateConfig,
  } = useSettingsStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCtxName, setNewCtxName] = useState("");
  const [newCtxAddon, setNewCtxAddon] = useState("");
  const [newCtxSV, setNewCtxSV] = useState("");

  if (!config) return null;

  const contexts = Object.values(config.contexts || {});

  const handleAddContext = async () => {
    if (!newCtxName || !newCtxAddon) return;
    await addContext(newCtxName, newCtxAddon, newCtxSV);
    setShowAddForm(false);
    setNewCtxName("");
    setNewCtxAddon("");
    setNewCtxSV("");
  };

  const handleSelectAddon = async (isNew: boolean, ctxName?: string) => {
    const path = await selectDirectory();
    if (!path) return;
    if (isNew) {
      setNewCtxAddon(path);
    } else if (ctxName) {
      const newContexts = { ...config.contexts };
      newContexts[ctxName] = new store.Context({
        ...newContexts[ctxName],
        addon_path: path,
      });
      await updateConfig({ contexts: newContexts });
    }
  };

  const handleSelectSV = async (isNew: boolean, ctxName?: string) => {
    const path = await selectSavedVariablesDirectory();
    if (!path) return;
    if (isNew) {
      setNewCtxSV(path);
    } else if (ctxName) {
      const newContexts = { ...config.contexts };
      newContexts[ctxName] = new store.Context({
        ...newContexts[ctxName],
        saved_variables_path: path,
      });
      await updateConfig({ contexts: newContexts });
    }
  };

  const handleClearSV = async (ctxName: string) => {
    const newContexts = { ...config.contexts };
    newContexts[ctxName] = new store.Context({
      ...newContexts[ctxName],
      saved_variables_path: "",
    });
    await updateConfig({ contexts: newContexts });
  };

  const handleAutoDetectSuccess = async (detected: Record<string, string>) => {
    let addedCount = 0;
    for (const [name, path] of Object.entries(detected)) {
      const existingCtx = config.contexts?.[name];
      if (!existingCtx) {
        await addContext(name, path);
        addedCount++;
      } else if (!existingCtx.addon_path || existingCtx.addon_path !== path) {
        await addContext(name, path, existingCtx.saved_variables_path);
        addedCount++;
      }
    }

    if (addedCount > 0) {
      toast.success(
        `Auto-detect found and updated ${addedCount} environment(s)!`,
      );
    } else {
      toast("Scan complete. No new environments found.", { icon: "🔍" });
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
            <span>Game Directories & Contexts</span>
            <HelpButton topicId="settings-and-configuration#directories-and-contexts" />
          </h2>
          <p className="text-eso-stone text-sm">
            Configure multiple ESO installations or accounts.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal border border-eso-gold text-eso-gold font-bold rounded-lg hover:bg-eso-gold hover:text-eso-navy transition-colors justify-center"
          >
            <Search className="w-4 h-4" />
            Auto-Detect
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-eso-gold-light transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Context
          </button>
        </div>
      </div>

      {showAddForm && (
        <div className="bg-eso-navy/50 border border-eso-gold/50 rounded-xl p-6 space-y-4">
          <h3 className="text-lg font-semibold text-eso-light">New Context</h3>
          <div>
            <label className="block text-sm text-eso-stone mb-1">
              Context Name
            </label>
            <input
              type="text"
              value={newCtxName}
              onChange={(e) => setNewCtxName(e.target.value)}
              placeholder="e.g. PTS, EU Server"
              className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light text-sm focus:outline-none focus:border-eso-gold/50"
            />
          </div>
          <div>
            <label className="block text-sm text-eso-stone mb-1">
              Addon Directory *
            </label>
            <div className="flex gap-3">
              <input
                type="text"
                readOnly
                value={newCtxAddon}
                className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none"
              />
              <button
                onClick={() => handleSelectAddon(true)}
                className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors whitespace-nowrap"
              >
                Browse...
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm text-eso-stone mb-1">
              SavedVariables Directory (Optional)
            </label>
            <div className="flex gap-3">
              <input
                type="text"
                readOnly
                value={newCtxSV}
                className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none"
              />
              <button
                onClick={() => handleSelectSV(true)}
                className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors whitespace-nowrap"
              >
                Browse...
              </button>
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-4">
            <button
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-eso-stone hover:text-eso-light transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleAddContext}
              disabled={!newCtxName || !newCtxAddon}
              className="px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-eso-gold-light transition-colors disabled:opacity-50"
            >
              Save Context
            </button>
          </div>
        </div>
      )}

      {contexts.map((ctx) => (
        <div
          key={ctx.name}
          className={`bg-eso-navy/50 border rounded-xl overflow-hidden transition-colors ${activeContextName === ctx.name ? "border-eso-gold shadow-[0_0_15px_rgba(212,175,55,0.1)]" : "border-eso-charcoal"}`}
        >
          <div className="p-4 border-b border-eso-charcoal bg-eso-charcoal/30 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-eso-light">{ctx.name}</h3>
              {activeContextName === ctx.name && (
                <span className="bg-eso-gold/20 text-eso-gold text-xs px-2 py-0.5 rounded-full font-medium">
                  Active
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {activeContextName !== ctx.name && (
                <button
                  onClick={() => switchContext(ctx.name)}
                  className="text-xs px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded transition-colors"
                >
                  Set Active
                </button>
              )}
              {contexts.length > 1 && (
                <button
                  onClick={() => removeContext(ctx.name)}
                  className="p-1.5 text-eso-stone hover:text-red-400 hover:bg-red-400/10 rounded transition-colors"
                  title="Remove Context"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div>
              <label className="block text-sm text-eso-stone mb-2">
                Addon Directory
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  readOnly
                  value={ctx.addon_path}
                  className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none"
                />
                <button
                  onClick={() => handleSelectAddon(false, ctx.name)}
                  className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors whitespace-nowrap"
                >
                  Browse...
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm text-eso-stone mb-2">
                SavedVariables Directory
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  readOnly
                  value={ctx.saved_variables_path || "Auto-detect"}
                  className={`flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none ${!ctx.saved_variables_path ? "text-eso-stone italic" : ""}`}
                />
                <button
                  onClick={() => handleSelectSV(false, ctx.name)}
                  className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors whitespace-nowrap"
                >
                  Browse...
                </button>
                {ctx.saved_variables_path && (
                  <button
                    onClick={() => handleClearSV(ctx.name)}
                    className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg font-medium transition-colors whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}

      <AutoDetectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleAutoDetectSuccess}
      />
    </div>
  );
}
