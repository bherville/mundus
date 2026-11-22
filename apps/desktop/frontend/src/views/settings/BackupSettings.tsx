import React from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAccountStore } from "../../stores/accountStore";
import { isPrivacyServiceEnabled } from "../../privacy/registry";
import { FolderOpen, Cloud, CheckCircle, Link2, Loader2 } from "lucide-react";
import { HelpButton } from "../../components/help/HelpButton";

export function BackupSettings() {
  const {
    config,
    updateConfig,
    selectBackupDirectory,
    authenticateGoogleDrive,
  } = useSettingsStore();
  const {
    session,
    isSigningIn,
    linkingProvider,
    signIn,
    linkProvider,
    cancelAuth,
  } = useAccountStore();

  if (!config) return null;

  const isAccountEnabled = isPrivacyServiceEnabled(config, "mundus_account");
  const googleProvider = session?.linked_providers?.find(
    (p) => p.provider === "google",
  );
  const hasGoogleDriveReady = Boolean(
    googleProvider &&
      (googleProvider.has_drive_scope ||
        googleProvider.scopes?.includes(
          "https://www.googleapis.com/auth/drive.file",
        )),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>Backups & Cloud</span>
          <HelpButton topicId="backups-and-cloud#google-drive" />
        </h2>
        <p className="text-eso-stone text-sm">
          Manage SavedVariables backups and cloud synchronization.
        </p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">
                Backup Directory
              </h3>
              <p className="text-sm text-eso-stone">
                The folder where SavedVariables backups are stored. Defaults to
                ~/.mundus/backups.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <input
              type="text"
              readOnly
              value={config.backup_path || "Auto-detect (~/.mundus/backups)"}
              className={`flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none ${!config.backup_path ? "text-eso-stone italic" : ""}`}
            />
            <button
              onClick={selectBackupDirectory}
              className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-white font-medium transition-colors whitespace-nowrap"
            >
              Browse...
            </button>
            {config.backup_path && (
              <button
                onClick={() => updateConfig({ backup_path: "" })}
                className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg font-medium transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Cloud className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">
                Cloud Synchronization
              </h3>
              <p className="text-sm text-eso-stone">
                Automatically upload your backups to a cloud provider.
              </p>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-eso-stone mb-2">
              Provider
            </label>
            <select
              value={config.cloud_provider || "local"}
              onChange={(e) => updateConfig({ cloud_provider: e.target.value })}
              className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light text-sm focus:outline-none"
            >
              <option value="local">Local Only (No Cloud Sync)</option>
              <option value="gdrive">Google Drive</option>
              <option value="s3">S3 Compatible</option>
            </select>
          </div>

          {(config.cloud_provider === "gdrive" ||
            config.cloud_provider === "s3") && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-eso-stone mb-2">
                Cloud Folder / Prefix
              </label>
              <input
                type="text"
                value={config.cloud_backup_prefix || ""}
                onChange={(e) =>
                  updateConfig({ cloud_backup_prefix: e.target.value })
                }
                onBlur={(e) => {
                  if (!e.target.value) {
                    updateConfig({
                      cloud_backup_prefix:
                        config.cloud_provider === "s3"
                          ? "MundusBackups/"
                          : "MundusBackups",
                    });
                  }
                }}
                className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light text-sm focus:outline-none"
                placeholder={
                  config.cloud_provider === "s3"
                    ? "MundusBackups/"
                    : "MundusBackups"
                }
              />
              <p className="text-xs text-eso-stone mt-1">
                The folder name or prefix where your backups will be stored.
                Leave blank to use the default.
              </p>
            </div>
          )}

          {config.cloud_provider === "gdrive" && (
            <div className="bg-eso-charcoal/30 p-4 rounded-lg border border-eso-charcoal space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-medium text-white">
                  Google Drive Authentication
                </h4>
                <HelpButton topicId="mundus-account#google-drive-integration" />
              </div>

              {isAccountEnabled ? (
                session ? (
                  hasGoogleDriveReady ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-green-400 text-sm font-medium">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>
                          Connected via Mundus Account
                          {session.email ? ` (${session.email})` : ""}
                        </span>
                      </div>
                      <p className="text-xs text-eso-stone">
                        Your Mundus Account has Google linked with{" "}
                        <code>drive.file</code> backup permission. Mundus can
                        create and sync your "{config.cloud_backup_prefix || "MundusBackups"}"
                        folder automatically.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={linkingProvider === "google"}
                          onClick={() => linkProvider("google")}
                          className="inline-flex items-center gap-2 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal rounded-lg transition-colors text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {linkingProvider === "google" && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>Re-Authorize Google Drive</span>
                        </button>
                        {linkingProvider === "google" && (
                          <button
                            type="button"
                            data-testid="cancel-backup-gdrive-auth-btn"
                            onClick={() => cancelAuth()}
                            className="px-3 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-eso-stone leading-relaxed">
                        {googleProvider
                          ? "Your Google account is linked to Mundus without Google Drive backup permissions. Grant Drive permission to enable cloud backups."
                          : "Link your Google account to your Mundus Account to enable Google Drive cloud backups."}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={linkingProvider === "google"}
                          onClick={() => linkProvider("google")}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors text-sm cursor-pointer disabled:opacity-50"
                        >
                          {linkingProvider === "google" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Link2 className="w-4 h-4" />
                          )}
                          <span>
                            {googleProvider
                              ? "Grant Google Drive Permission"
                              : "Link Google Account"}
                          </span>
                        </button>
                        {linkingProvider === "google" && (
                          <button
                            type="button"
                            data-testid="cancel-backup-gdrive-auth-btn"
                            onClick={() => cancelAuth()}
                            className="px-3 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    {config.gdrive_token ? (
                      <div className="flex items-center gap-2 text-green-400 text-sm font-medium">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>Authenticated with Google Drive (Legacy Local Token)</span>
                      </div>
                    ) : null}
                    <p className="text-xs text-eso-stone leading-relaxed">
                      Sign in with your Google account (or sign in to Mundus and
                      link Google) to authorize the "{config.cloud_backup_prefix || "MundusBackups"}"
                      folder in your Google Drive.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => signIn("google")}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors text-sm cursor-pointer disabled:opacity-50"
                      >
                        {isSigningIn && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        <span>
                          {config.gdrive_token
                            ? "Upgrade via Google Sign-In"
                            : "Sign in with Google"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.location.hash = "#/settings/account";
                        }}
                        className="px-3 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal rounded-lg transition-colors text-xs font-semibold cursor-pointer"
                      >
                        Open Account Settings
                      </button>
                      {isSigningIn && (
                        <button
                          type="button"
                          data-testid="cancel-backup-gdrive-signin-btn"
                          onClick={() => cancelAuth()}
                          className="px-3 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-eso-stone">
                    You need to authorize Mundus to create a "MundusBackups"
                    folder in your Google Drive.
                  </p>

                  {config.gdrive_token && (
                    <div className="flex items-center gap-2 text-green-400 text-sm font-medium">
                      <CheckCircle className="w-4 h-4" />
                      <span>Authenticated with Google Drive</span>
                    </div>
                  )}

                  <button
                    onClick={authenticateGoogleDrive}
                    className="px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors text-sm"
                  >
                    {config.gdrive_token
                      ? "Re-Authenticate"
                      : "Log In with Google"}
                  </button>
                </div>
              )}
            </div>
          )}

          {config.cloud_provider === "s3" && (
            <div className="bg-eso-charcoal/30 p-4 rounded-lg border border-eso-charcoal space-y-4">
              <h4 className="text-sm font-medium text-white mb-2">
                S3 Configuration
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Endpoint (Optional)
                  </label>
                  <input
                    type="text"
                    value={config.s3_config?.endpoint || ""}
                    onChange={(e) =>
                      updateConfig({
                        s3_config: {
                          ...config.s3_config,
                          endpoint: e.target.value,
                        } as any,
                      })
                    }
                    className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                    placeholder="https://s3.us-east-1.amazonaws.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Region
                  </label>
                  <input
                    type="text"
                    value={config.s3_config?.region || ""}
                    onChange={(e) =>
                      updateConfig({
                        s3_config: {
                          ...config.s3_config,
                          region: e.target.value,
                        } as any,
                      })
                    }
                    className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                    placeholder="us-east-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Bucket Name
                  </label>
                  <input
                    type="text"
                    value={config.s3_config?.bucket || ""}
                    onChange={(e) =>
                      updateConfig({
                        s3_config: {
                          ...config.s3_config,
                          bucket: e.target.value,
                        } as any,
                      })
                    }
                    className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                    placeholder="my-mundus-backups"
                  />
                </div>
                <div className="col-span-2 grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Access Key
                    </label>
                    <input
                      type="text"
                      value={config.s3_config?.access_key || ""}
                      onChange={(e) =>
                        updateConfig({
                          s3_config: {
                            ...config.s3_config,
                            access_key: e.target.value,
                          } as any,
                        })
                      }
                      className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Secret Key
                    </label>
                    <input
                      type="password"
                      value={config.s3_config?.secret_key || ""}
                      onChange={(e) =>
                        updateConfig({
                          s3_config: {
                            ...config.s3_config,
                            secret_key: e.target.value,
                          } as any,
                        })
                      }
                      className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
