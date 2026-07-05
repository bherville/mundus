import React, { useState } from "react";
import { ChangelogModal } from "./ChangelogModal";

export interface UpdateInfo {
  version: string;
  release_date: string;
  release_notes: string;
  platforms: any;
}

interface UpdateBannerProps {
  updateInfo: UpdateInfo;
  onUpdate: () => void;
  onDismiss: () => void;
  onSkip: () => void;
  isUpdating: boolean;
}

export function UpdateBanner({
  updateInfo,
  onUpdate,
  onDismiss,
  onSkip,
  isUpdating,
}: UpdateBannerProps) {
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);

  const handleUpdate = () => {
    onUpdate();
  };

  return (
    <>
      <div className="bg-eso-gold text-eso-charcoal px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex-1 pr-4">
          <h3 className="font-display font-bold text-lg mb-1">
            Update Available: {updateInfo.version}
          </h3>
          <p className="text-sm opacity-90">
            A new version of Mundus is available.
          </p>
          <button
            onClick={() => setIsChangelogOpen(true)}
            className="text-xs font-semibold underline mt-1 hover:text-eso-charcoal-light transition-colors"
          >
            View Changelog
          </button>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onSkip}
            disabled={isUpdating}
            className="text-sm px-3 py-1.5 hover:bg-black/10 rounded transition-colors disabled:opacity-50"
          >
            Skip This Version
          </button>
          <button
            onClick={onDismiss}
            disabled={isUpdating}
            className="text-sm px-3 py-1.5 hover:bg-black/10 rounded transition-colors disabled:opacity-50"
          >
            Remind Me Later
          </button>
          <button
            onClick={handleUpdate}
            disabled={isUpdating}
            className="bg-eso-charcoal text-eso-gold px-4 py-1.5 rounded shadow-sm hover:bg-black transition-colors font-medium text-sm flex items-center gap-2 disabled:opacity-50"
          >
            {isUpdating ? (
              <>
                <svg
                  className="animate-spin h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Updating...
              </>
            ) : (
              "Update Now"
            )}
          </button>
        </div>
      </div>

      <ChangelogModal
        isOpen={isChangelogOpen}
        version={updateInfo.version}
        releaseNotes={updateInfo.release_notes}
        onClose={() => setIsChangelogOpen(false)}
      />
    </>
  );
}
