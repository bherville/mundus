import React, { useState, useEffect } from "react";
import { X, Search, Loader2 } from "lucide-react";
import { useSettingsStore } from "../stores/settingsStore";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

interface AutoDetectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (detected: Record<string, string>) => void;
}

export const AutoDetectModal: React.FC<AutoDetectModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { getAvailableDrives, autoDetectContexts } = useSettingsStore();
  const [drives, setDrives] = useState<string[]>([]);
  const [selectedDrives, setSelectedDrives] = useState<Set<string>>(new Set());
  const [isScanning, setIsScanning] = useState(false);
  const [isLoadingDrives, setIsLoadingDrives] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setIsLoadingDrives(true);
      getAvailableDrives()
        .then((fetchedDrives) => {
          setDrives(fetchedDrives);
          setSelectedDrives(new Set(fetchedDrives));
        })
        .catch((err) => {
          toast.error("Failed to get available drives: " + err.message);
        })
        .finally(() => {
          setIsLoadingDrives(false);
        });
    }
  }, [isOpen, getAvailableDrives]);

  if (!isOpen) return null;

  const toggleDrive = (drive: string) => {
    const next = new Set(selectedDrives);
    if (next.has(drive)) {
      next.delete(drive);
    } else {
      next.add(drive);
    }
    setSelectedDrives(next);
  };

  const handleScan = async () => {
    if (selectedDrives.size === 0) {
      toast.error("Please select at least one drive to scan.");
      return;
    }

    setIsScanning(true);
    try {
      // Artificial delay for UX
      await new Promise((resolve) => setTimeout(resolve, 800));

      const detected = await autoDetectContexts(Array.from(selectedDrives));
      onSuccess(detected);
    } catch (e: any) {
      toast.error("Detection failed: " + (e.message || String(e)));
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-eso-charcoal">
          <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
            <Search className="w-6 h-6 text-eso-gold" />
            <span>Auto-Detect Installations</span>
            <HelpButton topicId="getting-started#auto-detect" />
          </h2>
          <button
            onClick={onClose}
            disabled={isScanning}
            className="p-2 hover:bg-eso-charcoal rounded-lg text-eso-stone hover:text-eso-light transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-eso-stone mb-4">
            Select the drives you want to scan for standard Elder Scrolls Online
            addon folders.
          </p>

          {isLoadingDrives ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-8 h-8 text-eso-gold animate-spin" />
            </div>
          ) : drives.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {drives.map((drive) => (
                <label
                  key={drive}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                    selectedDrives.has(drive)
                      ? "bg-eso-charcoal border-eso-gold shadow-[0_0_10px_rgba(201,164,103,0.1)]"
                      : "bg-eso-charcoal/50 border-eso-charcoal-light hover:border-eso-stone"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedDrives.has(drive)}
                    onChange={() => toggleDrive(drive)}
                    disabled={isScanning}
                    className="w-4 h-4 text-eso-gold border-eso-stone rounded focus:ring-eso-gold focus:ring-offset-eso-charcoal"
                  />
                  <span className="text-eso-light font-medium">{drive}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="text-center p-6 border border-dashed border-eso-charcoal-light rounded-lg">
              <p className="text-eso-stone">No accessible drives found.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-eso-charcoal flex justify-end gap-3 bg-eso-charcoal/30">
          <button
            onClick={onClose}
            disabled={isScanning}
            className="px-6 py-2 text-eso-stone hover:text-eso-light transition-colors font-medium disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            onClick={handleScan}
            disabled={
              isScanning || selectedDrives.size === 0 || isLoadingDrives
            }
            className="flex items-center gap-2 px-6 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50 shadow-md"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Scanning...
              </>
            ) : (
              "Scan Selected Drives"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
