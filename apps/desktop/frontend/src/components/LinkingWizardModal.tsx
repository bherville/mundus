import React, { useState, useMemo } from "react";
import { useAddonStore } from "../stores/addonStore";
import { useQueueStore } from "../stores/queueStore";
import {
  X,
  CheckCircle,
  Search,
  AlertTriangle,
  ExternalLink,
  Link2,
  ChevronRight,
  Check,
  Loader2,
  Download,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { esoui } from "../../wailsjs/go/models";
import { AddonUrlInput } from "./AddonUrlInput";
import { HelpButton } from "./help/HelpButton";

export const LinkingWizardModal: React.FC = () => {
  const {
    unmanagedTasks,
    isWizardOpen,
    setWizardOpen,
    linkUnmanagedAddon,
    isAnalyzingUnmanaged,
  } = useAddonStore();
  const { tasks } = useQueueStore();
  const analyzingTask = tasks.find(
    (t) => t.name === "Analyzing Unmanaged Addons",
  );
  const progressText =
    analyzingTask?.progress ||
    "Scanning ESOUI for potential matches. This may take a moment.";

  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());

  // Split tasks into confident (>=0.9) and manual (<0.9)
  const { confidentMatches, manualTasks } = useMemo(() => {
    const confident: Array<{
      folderName: string;
      title: string;
      match: esoui.APIAddon;
    }> = [];
    const manual = unmanagedTasks.filter((task) => {
      if (completedTasks.has(task.folderName)) return false;
      const bestMatch =
        task.matches && task.matches.length > 0 ? task.matches[0] : null;
      if (bestMatch && bestMatch.ratio >= 0.9) {
        confident.push({
          folderName: task.folderName,
          title: task.title || "",
          match: bestMatch.addon,
        });
        return false;
      }
      return true;
    });
    return { confidentMatches: confident, manualTasks: manual };
  }, [unmanagedTasks, completedTasks]);

  const hasConfidentMatches = confidentMatches.length > 0;
  const isConfidentStep = hasConfidentMatches && currentTaskIndex === 0;

  // Actual index in manualTasks
  const manualIndex = isConfidentStep
    ? 0
    : currentTaskIndex - (hasConfidentMatches ? 1 : 0);
  const currentTask = manualTasks[manualIndex];

  const handleClose = () => {
    setWizardOpen(false);
    setTimeout(() => {
      setCurrentTaskIndex(0);
      setSelectedMatch(null);
      setCompletedTasks(new Set());
    }, 200);
  };

  const handleExport = async (format: string) => {
    try {
      const savePath = await useAddonStore.getState().exportWizardTasks(format);
      if (savePath) {
        toast.success(`Exported list successfully!`);
      }
    } catch (err: any) {
      toast.error("Export failed: " + err.message);
    }
  };

  if (!isWizardOpen) return null;

  if (isAnalyzingUnmanaged) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl p-10 flex flex-col items-center text-center max-w-sm w-full">
          <Loader2 className="w-12 h-12 text-eso-gold animate-spin mb-4" />
          <h2 className="text-xl font-bold text-eso-light mb-2">
            Analyzing Addons...
          </h2>
          <p className="text-eso-stone text-sm">{progressText}</p>
        </div>
      </div>
    );
  }

  if (manualTasks.length === 0 && !hasConfidentMatches) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl p-10 flex flex-col items-center text-center max-w-sm w-full relative">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-2 hover:bg-eso-charcoal rounded-lg text-eso-stone hover:text-eso-light transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <CheckCircle className="w-12 h-12 text-green-400 mb-4" />
          <h2 className="text-xl font-bold text-eso-light mb-2">
            All Caught Up!
          </h2>
          <p className="text-eso-stone text-sm">
            No unmanaged addons were found that need resolution.
          </p>
        </div>
      </div>
    );
  }

  const handleAutoLinkConfident = async () => {
    setIsLinking(true);
    let successCount = 0;
    try {
      for (const cm of confidentMatches) {
        await linkUnmanagedAddon(cm.folderName, cm.match.UID);
        successCount++;
        setCompletedTasks((prev) => new Set(prev).add(cm.folderName));
      }
      toast.success(`Successfully linked ${successCount} confident matches.`);

      if (manualTasks.length === 0) {
        handleClose();
      } else {
        setCurrentTaskIndex(hasConfidentMatches ? 1 : 0);
      }
    } catch (err: any) {
      toast.error("Error linking matches: " + err.message);
    } finally {
      setIsLinking(false);
    }
  };

  const handleSelectMatch = (folderName: string, uid: string) => {
    setSelectedMatch(uid);
  };

  const handleLinkManual = async () => {
    if (!currentTask || !selectedMatch) return;
    setIsLinking(true);
    try {
      if (currentTask.isMissingDependency) {
        await useAddonStore.getState().installAddon(selectedMatch);
        toast.success(`Installed ${currentTask.title}`);
      } else {
        await linkUnmanagedAddon(currentTask.folderName, selectedMatch);
        toast.success(`Linked ${currentTask.title}`);
      }

      setCompletedTasks((prev) => new Set(prev).add(currentTask.folderName));
      setSelectedMatch(null);

      if (manualIndex >= manualTasks.length - 1) {
        handleClose();
      }
    } catch (err: any) {
      toast.error(
        `Error ${currentTask.isMissingDependency ? "installing" : "linking"} addon: ` +
          err.message,
      );
    } finally {
      setIsLinking(false);
    }
  };

  const handleManualUrlSubmit = async (url: string) => {
    if (!currentTask) return;
    setIsLinking(true);
    try {
      if (currentTask.isMissingDependency) {
        let extractedId = null;
        if (/^\d+$/.test(url)) {
          extractedId = url;
        } else {
          const infoMatch = url.match(/info(\d+)/);
          const idMatch = url.match(/id=(\d+)/);
          if (infoMatch) extractedId = infoMatch[1];
          else if (idMatch) extractedId = idMatch[1];
        }

        if (extractedId) {
          await useAddonStore.getState().installAddon(extractedId);
          toast.success(`Installed ${currentTask.title} manually`);
        } else {
          throw new Error(
            "Could not find addon ID in the URL. Please ensure it is a valid ESOUI addon URL.",
          );
        }
      } else {
        await linkUnmanagedAddon(currentTask.folderName, url);
        toast.success(`Linked ${currentTask.title} manually`);
      }

      setCompletedTasks((prev) => new Set(prev).add(currentTask.folderName));
      setSelectedMatch(null);

      if (manualIndex >= manualTasks.length - 1) {
        handleClose();
      } else {
        setCurrentTaskIndex(currentTaskIndex + 1);
      }
    } catch (err: any) {
      toast.error(
        `Error ${currentTask.isMissingDependency ? "installing" : "linking"} addon manually: ` +
          err.message,
      );
    } finally {
      setIsLinking(false);
    }
  };

  const handleSkip = () => {
    setSelectedMatch(null);
    if (isConfidentStep) {
      if (manualTasks.length === 0) handleClose();
      else setCurrentTaskIndex(1);
    } else {
      if (manualIndex >= manualTasks.length - 1) {
        handleClose();
      } else {
        setCurrentTaskIndex(currentTaskIndex + 1);
      }
    }
  };

  const totalSteps = manualTasks.length + (hasConfidentMatches ? 1 : 0);
  const currentStep = currentTaskIndex + 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-eso-charcoal">
          <div>
            <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
              <Link2 className="w-6 h-6 text-eso-gold" />
              <span>
                {currentTask?.isMissingDependency
                  ? "Resolve Missing Dependencies"
                  : "Resolve Unmanaged Addons"}
              </span>
              <HelpButton topicId="managing-addons#unmanaged-and-conflicts" />
            </h2>
            <p className="text-eso-stone text-sm mt-1">
              Step {currentStep} of {totalSteps}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-eso-charcoal rounded-lg text-eso-stone hover:text-eso-light transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {isConfidentStep ? (
            <div className="space-y-6">
              <div className="bg-green-900/20 border border-green-500/30 rounded-xl p-6 text-center">
                <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-eso-light mb-2">
                  Confident Matches Found
                </h3>
                <p className="text-eso-stone">
                  We found {confidentMatches.length} addons with a &gt;90% match
                  confidence. You can link them all automatically right now.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {confidentMatches.map((cm, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 bg-eso-charcoal rounded-lg border border-eso-charcoal-light"
                  >
                    <Check className="w-5 h-5 text-green-400 shrink-0" />
                    <div className="truncate">
                      <p className="text-eso-light font-medium truncate">
                        {cm.title}
                      </p>
                      <p className="text-xs text-eso-stone truncate">
                        Matches: {cm.match.UIName}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : currentTask ? (
            <div className="space-y-6">
              {/* Local Addon Details */}
              <div className="bg-eso-charcoal p-5 rounded-xl border border-eso-charcoal-light">
                <h3 className="text-sm uppercase tracking-wider text-eso-stone font-bold mb-4 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-500" />
                  {currentTask.isMissingDependency
                    ? "Missing Dependency"
                    : "Local Unmanaged Addon"}
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-eso-stone">Folder Name</p>
                    <p className="text-eso-light font-mono">
                      {currentTask.folderName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-eso-stone">Parsed Title</p>
                    <p className="text-eso-light font-bold">
                      {currentTask.title}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-eso-stone">Author</p>
                    <p className="text-eso-light">
                      {currentTask.author || "Unknown"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-eso-stone">Version</p>
                    <p className="text-eso-light">
                      {currentTask.version || "Unknown"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Matches */}
              <div>
                <h3 className="text-sm uppercase tracking-wider text-eso-stone font-bold mb-4">
                  Select a match from ESOUI
                </h3>
                {currentTask.matches && currentTask.matches.length > 0 ? (
                  <div className="space-y-3">
                    {currentTask.matches.map((m) => (
                      <label
                        key={m.addon.UID}
                        className={`flex items-start gap-4 p-4 rounded-xl border cursor-pointer transition-all ${
                          selectedMatch === m.addon.UID
                            ? "bg-eso-charcoal border-eso-gold shadow-[0_0_15px_rgba(201,164,103,0.15)]"
                            : "bg-eso-charcoal/50 border-eso-charcoal-light hover:border-eso-stone hover:bg-eso-charcoal"
                        }`}
                      >
                        <input
                          type="radio"
                          name="match"
                          value={m.addon.UID}
                          checked={selectedMatch === m.addon.UID}
                          onChange={() =>
                            handleSelectMatch(
                              currentTask.folderName,
                              m.addon.UID,
                            )
                          }
                          className="mt-1 w-4 h-4 text-eso-gold border-eso-stone focus:ring-eso-gold focus:ring-offset-eso-charcoal"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h4 className="text-eso-light font-bold truncate">
                              {m.addon.UIName}
                            </h4>
                            <span className="text-xs px-2 py-1 bg-eso-charcoal-light rounded text-eso-stone font-mono">
                              Match: {Math.round(m.ratio * 100)}%
                            </span>
                          </div>
                          <div className="text-sm text-eso-stone flex flex-wrap gap-x-4 gap-y-1 mb-2">
                            <span>
                              By:{" "}
                              <span className="text-eso-light">
                                {m.addon.UIAuthorName}
                              </span>
                            </span>
                            <span>
                              Downloads:{" "}
                              <span className="text-eso-light">
                                {m.addon.UIDownloadTotal}
                              </span>
                            </span>
                            <span>
                              Updated:{" "}
                              <span className="text-eso-light">
                                {m.addon.UIDate}
                              </span>
                            </span>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="text-center p-8 border border-dashed border-eso-charcoal-light rounded-xl">
                    <Search className="w-8 h-8 text-eso-stone mx-auto mb-3" />
                    <p className="text-eso-stone">
                      No good matches found on ESOUI.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-eso-charcoal">
                <label className="block text-sm font-medium text-eso-light mb-2">
                  Or manually link via ESOUI URL or ID
                </label>
                <AddonUrlInput
                  onSubmit={handleManualUrlSubmit}
                  isProcessing={isLinking}
                  buttonText={
                    currentTask.isMissingDependency
                      ? "Install Manually"
                      : "Link Manually"
                  }
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-eso-charcoal flex justify-between items-center bg-eso-charcoal/30">
          <button
            onClick={handleSkip}
            disabled={isLinking}
            className="px-4 py-2 text-eso-stone hover:text-eso-light transition-colors font-medium disabled:opacity-50"
          >
            Skip for now
          </button>
          <div className="flex items-center gap-3">
            <select
              className="bg-eso-charcoal border border-eso-charcoal-light text-eso-stone hover:text-eso-light px-3 py-2 rounded-lg text-sm font-medium focus:outline-none transition-colors cursor-pointer appearance-none"
              style={{ backgroundImage: "none" }}
              onChange={(e) => {
                if (e.target.value) {
                  handleExport(e.target.value);
                  e.target.value = "";
                }
              }}
            >
              <option value="">Export List...</option>
              <option value="json">Export as JSON</option>
              <option value="csv">Export as CSV</option>
            </select>

            {isConfidentStep ? (
              <button
                onClick={handleAutoLinkConfident}
                disabled={isLinking}
                className="flex items-center gap-2 px-6 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50 shadow-md"
              >
                {isLinking
                  ? "Linking..."
                  : `Auto-Link All Confident (${confidentMatches.length})`}
              </button>
            ) : (
              <button
                onClick={handleLinkManual}
                disabled={isLinking || !selectedMatch}
                className="flex items-center gap-2 px-6 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50 shadow-md"
              >
                {isLinking
                  ? "Processing..."
                  : currentTask?.isMissingDependency
                    ? "Install Selected"
                    : "Link Selected"}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
