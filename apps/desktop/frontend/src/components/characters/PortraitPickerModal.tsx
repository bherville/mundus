import React, { useEffect } from "react";
import { X, Upload, RotateCcw, Image as ImageIcon, Loader2, Camera, Shield } from "lucide-react";
import { characters as charModels } from "../../../wailsjs/go/models";
import { useCharacterStore } from "../../stores/characterStore";
import { CharacterPortrait } from "./CharacterPortrait";

interface PortraitPickerModalProps {
  character: charModels.Character;
  isOpen: boolean;
  onClose: () => void;
}

export const PortraitPickerModal: React.FC<PortraitPickerModalProps> = ({
  character,
  isOpen,
  onClose,
}) => {
  const {
    screenshots,
    loadingScreenshots,
    status,
    fetchScreenshots,
    pickAndSetPortrait,
    setPortrait,
    clearPortrait,
    setEmblemPortrait,
  } = useCharacterStore();

  useEffect(() => {
    if (isOpen) {
      fetchScreenshots();
    }
  }, [isOpen, fetchScreenshots]);

  if (!isOpen) return null;

  const captureMode = status?.capture?.addon_capture_mode || "unknown";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Choose Portrait for ${character.name}`}
    >
      <div className="w-full max-w-2xl bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-eso-charcoal flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-eso-gold" />
            <h2 className="text-lg font-display text-eso-light">
              Portrait for {character.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-eso-stone hover:text-eso-light hover:bg-eso-charcoal transition-colors cursor-pointer"
            aria-label="Close portrait picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-eso-charcoal/40 border border-eso-charcoal">
            <CharacterPortrait character={character} size="lg" />
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <div className="text-xs text-eso-stone">
                Current source:{" "}
                <strong className="text-eso-light uppercase">
                  {character.portrait?.source || "generated"}
                </strong>
                {" · "}
                Advisor capture mode:{" "}
                <strong className="text-eso-gold uppercase">{captureMode}</strong>
              </div>
              <p className="text-xs text-eso-stone/90">
                Choose a screenshot from your ESO Screenshots folder, browse any
                local image, or restore the default illustrated bust. Manual
                portraits are never overwritten by automatic captures.
              </p>
              <div className="flex flex-wrap gap-2 justify-center sm:justify-start pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await pickAndSetPortrait(character.key);
                    if (ok) onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-gold text-eso-navy font-semibold text-xs hover:bg-yellow-500 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Browse Image File...
                </button>
                {character.portrait?.source !== "generated" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await clearPortrait(character.key);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal text-eso-light hover:bg-eso-charcoal/70 text-xs font-medium border border-eso-charcoal transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Use Default Bust
                  </button>
                )}
                {character.portrait?.source !== "emblem" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await setEmblemPortrait(character.key);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal/60 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal text-xs font-medium border border-eso-charcoal transition-colors cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Use Class Emblem
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                ESO Screenshots Folder
              </h3>
              {status?.capture?.screenshots_dir && (
                <span className="text-[11px] text-eso-stone truncate max-w-[340px]">
                  {status.capture.screenshots_dir}
                </span>
              )}
            </div>

            {loadingScreenshots ? (
              <div className="flex items-center justify-center py-8 text-eso-stone gap-2 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Scanning screenshots...</span>
              </div>
            ) : screenshots.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-eso-charcoal text-center text-xs text-eso-stone">
                No PNG or JPEG screenshots found in your ESO Screenshots folder.
                Take one in-game (or use Mundus Advisor&apos;s capture hotkey)
                or click &quot;Browse Image File...&quot; above.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {screenshots.map((shot) => (
                  <button
                    key={shot.path}
                    type="button"
                    onClick={async () => {
                      const ok = await setPortrait(character.key, shot.path);
                      if (ok) onClose();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-lg bg-eso-charcoal/40 hover:bg-eso-charcoal border border-eso-charcoal hover:border-eso-gold/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ImageIcon className="w-4 h-4 text-eso-gold shrink-0" />
                      <span className="text-xs font-medium text-eso-light truncate">
                        {shot.name}
                      </span>
                    </div>
                    <span className="text-[11px] text-eso-stone shrink-0">
                      {new Date(shot.mod_time).toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
