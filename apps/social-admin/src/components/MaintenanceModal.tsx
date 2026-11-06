import React, { useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { api } from "../api";

interface MaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const MaintenanceModal: React.FC<MaintenanceModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [confirmInput, setConfirmInput] = useState("");
  const [purging, setPurging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmInput !== "PURGE_ALL") return;

    setPurging(true);
    setError(null);
    try {
      await api.purgeAll("PURGE_ALL");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to purge database");
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full glass rounded-2xl border border-red-500/40 p-6 space-y-4 shadow-2xl relative animate-scaleIn">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Danger: Purge Entire Database
            </h3>
            <p className="text-xs text-red-400 font-medium">
              Irreversible Operational Action
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-300 leading-relaxed">
          This operation deletes <strong>all</strong> rows from{" "}
          <code className="text-red-300">shares</code>,{" "}
          <code className="text-red-300">friendships</code>,{" "}
          <code className="text-red-300">blocks</code>, and{" "}
          <code className="text-red-300">users</code> tables in the D1 database.
        </p>

        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-200">
          All test accounts, tokens, and reserved @handles will be erased.
        </div>

        {error && (
          <div className="p-3 bg-red-500/20 border border-red-500/30 rounded-xl text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handlePurge} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">
              Type <strong className="text-red-400 font-mono">PURGE_ALL</strong>{" "}
              to confirm:
            </label>
            <input
              type="text"
              required
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder="PURGE_ALL"
              className="w-full px-3 py-2 bg-black/60 border border-red-500/30 rounded-xl text-sm font-mono text-red-300 placeholder-gray-600 focus:outline-none focus:border-red-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-gray-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={confirmInput !== "PURGE_ALL" || purging}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl text-xs transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-lg shadow-red-600/30"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{purging ? "Purging Tables..." : "Wipe Everything"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
