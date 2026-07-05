import React from "react";

interface UpdateProgressModalProps {
  isOpen: boolean;
  message: string;
}

export function UpdateProgressModal({
  isOpen,
  message,
}: UpdateProgressModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-eso-charcoal border border-[#454955] rounded shadow-2xl p-6 w-full max-w-sm flex flex-col items-center">
        <h3 className="font-display text-eso-gold text-xl font-bold mb-4">
          Application Update
        </h3>
        <div className="flex flex-col items-center justify-center gap-4 py-4">
          <svg
            className="animate-spin h-10 w-10 text-eso-gold"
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
          <p className="text-gray-200 text-center">
            {message || "Preparing update..."}
          </p>
        </div>
      </div>
    </div>
  );
}
