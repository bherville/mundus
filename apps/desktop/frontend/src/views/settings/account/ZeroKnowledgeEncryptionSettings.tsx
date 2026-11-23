import React, { useEffect, useState } from "react";
import { Check, Copy, Download, Lock, Unlock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { useSettingsStore } from "../../../stores/settingsStore";
import { useBackupStore } from "../../../stores/backupStore";
import { HelpButton } from "../../../components/help/HelpButton";
import { downloadRecoveryKey } from "../../../utils/recoveryKey";

export function ZeroKnowledgeEncryptionSettings() {
  const { t } = useTranslation();
  const { config, fetchConfig } = useSettingsStore();
  const {
    syncStatus,
    fetchSyncStatus,
    setupEncryption,
    disableEncryption,
    unlockEncryption,
  } = useBackupStore();

  const [passphraseInput, setPassphraseInput] = useState("");
  const [unlockSecretInput, setUnlockSecretInput] = useState("");
  const [isEncryptionBusy, setIsEncryptionBusy] = useState(false);
  const [exportedKey, setExportedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    void fetchSyncStatus();
  }, []);

  if (!config) return null;

  const handleEnableEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphraseInput.trim() && !config.social_token) {
      toast.error("Please enter a sync passphrase to enable encryption.");
      return;
    }
    setIsEncryptionBusy(true);
    try {
      const recoveryKey = await setupEncryption(passphraseInput.trim());
      await fetchConfig();
      setPassphraseInput("");
      if (recoveryKey) {
        setExportedKey(recoveryKey);
      }
      toast.success("Zero-knowledge encryption enabled for Cloud Sync!");
    } catch (err: any) {
      toast.error(err.message || "Failed to enable encryption");
    } finally {
      setIsEncryptionBusy(false);
    }
  };

  const handleUnlockEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockSecretInput.trim()) return;
    setIsEncryptionBusy(true);
    try {
      await unlockEncryption(unlockSecretInput.trim());
      await fetchConfig();
      setUnlockSecretInput("");
      toast.success("Cloud Sync vault unlocked on this machine!");
    } catch (err: any) {
      toast.error(err.message || "Invalid passphrase or recovery key");
    } finally {
      setIsEncryptionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
            {config.backup_encryption_enabled ? (
              <Lock className="w-5 h-5 text-emerald-400" />
            ) : (
              <Unlock className="w-5 h-5 text-eso-gold" />
            )}
            <span>
              {t(
                "settings.nav.zeroKnowledgeEncryption",
                "Zero-Knowledge Encryption",
              )}
            </span>
          </h2>
          <p className="text-sm text-eso-stone mt-1">
            Lock your cloud backups with a password before upload. Neither
            Google, Microsoft, Amazon, nor Mundus can read them — only you can
            unlock them using your password or your Mundus Recovery Key.
          </p>
        </div>
        <HelpButton topicId="backups-and-cloud#zero-knowledge-encryption" />
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Password-Protect Cloud Sync Backups (Zero-Knowledge AES-256)
          </h3>
          <p className="text-xs text-eso-stone mt-0.5">
            Snapshots are encrypted client-side with AES-256-GCM before leaving
            your computer.
          </p>
        </div>

        {syncStatus?.state === "encrypted_locked" && (
          <form
            onSubmit={handleUnlockEncryption}
            className="p-4 bg-amber-950/30 border border-amber-700/60 rounded-xl space-y-3"
          >
            <div className="text-xs font-semibold text-amber-300">
              Cloud snapshots are password-protected. Unlock this machine with
              your Sync Password or Portable Recovery Key:
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Enter Sync Passphrase or mundus-key-v1:..."
                value={unlockSecretInput}
                onChange={(e) => setUnlockSecretInput(e.target.value)}
                className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light"
              />
              <button
                type="submit"
                disabled={isEncryptionBusy || !unlockSecretInput.trim()}
                className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer disabled:opacity-50"
              >
                Unlock Vault
              </button>
            </div>
          </form>
        )}

        {config.backup_encryption_enabled ? (
          <div className="space-y-3">
            <div className="p-4 bg-emerald-950/20 border border-emerald-700/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  <span>Password Protection Active (AES-256-GCM)</span>
                </div>
                <p className="text-xs text-eso-stone">
                  {config.backup_vault_key
                    ? "Your unlock key is cached safely on this computer so background sync works automatically."
                    : "Enter your backup password or Recovery Key above to unlock syncing on this PC."}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await disableEncryption();
                  await fetchConfig();
                  toast.success(
                    "Password protection disabled for future snapshots",
                  );
                }}
                className="px-3 py-1.5 bg-eso-charcoal hover:bg-red-950/50 text-eso-light hover:text-red-300 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
              >
                Disable Encryption
              </button>
            </div>

            {exportedKey && (
              <div className="p-3 bg-eso-charcoal/60 border border-eso-gold/30 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-eso-gold">
                    Backup Recovery Key (copy or download to a safe place)
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(exportedKey);
                        setCopiedKey(true);
                        toast.success("Copied recovery key!");
                        setTimeout(() => setCopiedKey(false), 2500);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey ? "Copied" : "Copy"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const saved = await downloadRecoveryKey(
                            exportedKey,
                            config.social_handle,
                          );
                          if (saved) {
                            toast.success("Recovery key downloaded!");
                          }
                        } catch (err: any) {
                          toast.error(
                            err?.message || "Failed to download key",
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-eso-light break-all select-all">
                  {exportedKey}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleEnableEncryption}
            className="p-4 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl space-y-3"
          >
            <label className="block text-xs font-medium text-eso-stone">
              Set a Backup Protection Password
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                placeholder="Enter strong sync passphrase..."
                value={passphraseInput}
                onChange={(e) => setPassphraseInput(e.target.value)}
                className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light"
              />
              <button
                type="submit"
                disabled={isEncryptionBusy}
                className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer disabled:opacity-50"
              >
                {isEncryptionBusy
                  ? "Enabling..."
                  : "Enable Zero-Knowledge Encryption"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
