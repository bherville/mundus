import React, { useEffect, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import {
  api,
  VendorOverviewSummary,
  VendorPurgeResponse,
  VendorPurgeScope,
} from "../../api";

interface VendorPurgeModalProps {
  isOpen: boolean;
  vendors: VendorOverviewSummary[];
  totalRotations: number;
  totalItemDetails: number;
  initialScope?: VendorPurgeScope;
  initialVendorId?: string;
  initialRotationId?: string;
  onClose: () => void;
  onSuccess: (res: VendorPurgeResponse) => void;
}

export const VendorPurgeModal: React.FC<VendorPurgeModalProps> = ({
  isOpen,
  vendors,
  totalRotations,
  totalItemDetails,
  initialScope = "all",
  initialVendorId,
  initialRotationId,
  onClose,
  onSuccess,
}) => {
  const [scope, setScope] = useState<VendorPurgeScope>(initialScope);
  const [vendorId, setVendorId] = useState<string>(
    initialVendorId || vendors[0]?.vendor_id || "golden_vendor",
  );
  const [rotationId, setRotationId] = useState<string>(initialRotationId || "");
  const [confirmInput, setConfirmInput] = useState("");
  const [purging, setPurging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setScope(initialScope);
      setVendorId(initialVendorId || vendors[0]?.vendor_id || "golden_vendor");
      setRotationId(initialRotationId || "");
      setConfirmInput("");
      setError(null);
    }
  }, [isOpen, initialScope, initialVendorId, initialRotationId, vendors]);

  if (!isOpen) return null;

  const selectedVendor = vendors.find((v) => v.vendor_id === vendorId);

  let expectedConfirm = "PURGE_VENDORS";
  if (scope === "vendor") {
    expectedConfirm = vendorId;
  } else if (scope === "rotation") {
    expectedConfirm = `${vendorId}:${rotationId.trim()}`;
  } else if (scope === "item_details") {
    expectedConfirm = "PURGE_ITEM_DETAILS";
  }

  const isConfirmMatch =
    Boolean(expectedConfirm) &&
    confirmInput === expectedConfirm &&
    (scope !== "rotation" || rotationId.trim().length > 0);

  let impactPreview = `${totalRotations} rotation row(s) across all vendors`;
  if (scope === "vendor") {
    impactPreview = `${selectedVendor?.rotation_count ?? 0} rotation row(s) for ${selectedVendor?.name || vendorId}`;
  } else if (scope === "rotation") {
    impactPreview = rotationId.trim()
      ? `1 rotation (${vendorId} @ ${rotationId.trim()})`
      : "1 rotation (enter rotation ID)";
  } else if (scope === "item_details") {
    impactPreview = `${totalItemDetails} cached ESO-Hub item tooltip record(s)`;
  }

  const handlePurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmMatch) return;

    setPurging(true);
    setError(null);
    try {
      const res = await api.purgeVendors({
        scope,
        ...(scope === "vendor" || scope === "rotation"
          ? { vendor_id: vendorId }
          : {}),
        ...(scope === "rotation" ? { rotation_id: rotationId.trim() } : {}),
        confirm: confirmInput,
      });
      onSuccess(res);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to purge vendor data");
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full glass rounded-2xl border border-red-500/40 p-6 space-y-4 shadow-2xl relative animate-scaleIn">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close purge modal"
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
              Purge Weekly Vendor Data
            </h3>
            <p className="text-xs text-red-400 font-medium">
              Scoped D1 Deletion with Audit Log
            </p>
          </div>
        </div>

        <form onSubmit={handlePurge} className="space-y-4">
          <div>
            <label
              htmlFor="purge-scope-select"
              className="block text-xs text-gray-400 mb-1.5 font-medium"
            >
              Purge Scope
            </label>
            <select
              id="purge-scope-select"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as VendorPurgeScope);
                setConfirmInput("");
              }}
              className="w-full px-3 py-2 bg-black/60 border border-white/15 rounded-xl text-sm text-gray-100 focus:outline-none focus:border-amber-400"
            >
              <option value="all">All Vendor Rotations</option>
              <option value="vendor">Single Vendor (All History)</option>
              <option value="rotation">Single Rotation Cycle</option>
              <option value="item_details">Cached ESO-Hub Item Tooltips</option>
            </select>
          </div>

          {(scope === "vendor" || scope === "rotation") && (
            <div>
              <label
                htmlFor="purge-vendor-select"
                className="block text-xs text-gray-400 mb-1.5 font-medium"
              >
                Vendor
              </label>
              <select
                id="purge-vendor-select"
                value={vendorId}
                onChange={(e) => {
                  setVendorId(e.target.value);
                  setConfirmInput("");
                }}
                className="w-full px-3 py-2 bg-black/60 border border-white/15 rounded-xl text-sm text-gray-100 focus:outline-none focus:border-amber-400"
              >
                {vendors.map((v) => (
                  <option key={v.vendor_id} value={v.vendor_id}>
                    {v.name} ({v.vendor_id}) — {v.rotation_count} rotation(s)
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === "rotation" && (
            <div>
              <label
                htmlFor="purge-rotation-input"
                className="block text-xs text-gray-400 mb-1.5 font-medium"
              >
                Rotation ID (e.g. 2026-W46)
              </label>
              <input
                id="purge-rotation-input"
                type="text"
                required
                value={rotationId}
                onChange={(e) => {
                  setRotationId(e.target.value);
                  setConfirmInput("");
                }}
                placeholder={selectedVendor?.current_rotation_id || "2026-W46"}
                className="w-full px-3 py-2 bg-black/60 border border-white/15 rounded-xl text-sm font-mono text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-400"
              />
            </div>
          )}

          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-200 space-y-1">
            <div>
              <strong>Impact Preview:</strong> {impactPreview}
            </div>
            {(scope === "all" || scope === "vendor") && (
              <div className="text-amber-300/90">
                A 5-minute purge hold will activate to prevent cron or public
                feed traffic from silently refilling purged rows. Use Refresh or
                Re-seed Baseline to restore data sooner.
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-500/20 border border-red-500/30 rounded-xl text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="purge-confirm-input"
              className="block text-xs text-gray-400 mb-1.5 font-medium"
            >
              Type{" "}
              <strong className="text-red-400 font-mono">
                {expectedConfirm || "<vendor_id>:<rotation_id>"}
              </strong>{" "}
              to confirm:
            </label>
            <input
              id="purge-confirm-input"
              type="text"
              required
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={expectedConfirm}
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
              disabled={!isConfirmMatch || purging}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl text-xs transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-lg shadow-red-600/30"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{purging ? "Purging..." : "Confirm Purge"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
