import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { X, Loader2, CheckCircle2, AlertCircle, Cloud } from "lucide-react";
import { store } from "../../../wailsjs/go/models";
import {
  CloudProviderId,
  getProviderMeta,
} from "../../utils/cloudDestinations";
import { HelpButton } from "../help/HelpButton";
import { toast } from "react-hot-toast";

interface CloudDestinationModalProps {
  isOpen: boolean;
  initialDestination?: store.CloudDestination | null;
  onClose: () => void;
  onSave: (dest: store.CloudDestination) => Promise<void>;
  onTest: (dest: store.CloudDestination) => Promise<void>;
}

const PROVIDERS: Array<{ id: CloudProviderId; label: string; desc: string }> = [
  {
    id: "gdrive",
    label: "Google Drive",
    desc: "App-scoped drive.file folder via Mundus Account or standalone OAuth",
  },
  {
    id: "onedrive",
    label: "Microsoft OneDrive",
    desc: "Microsoft Graph personal/work OneDrive via Microsoft sign-in or PKCE",
  },
  {
    id: "dropbox",
    label: "Dropbox",
    desc: "OAuth2 PKCE sync directly to your Dropbox folder",
  },
  {
    id: "s3",
    label: "S3 Compatible",
    desc: "Amazon S3, Cloudflare R2, Backblaze B2, or MinIO",
  },
  {
    id: "azure",
    label: "Azure Storage Account",
    desc: "Azure Blob Storage via Connection String, Account Key, or SAS Token",
  },
];

export const CloudDestinationModal: React.FC<CloudDestinationModalProps> = ({
  isOpen,
  initialDestination,
  onClose,
  onSave,
  onTest,
}) => {
  const isEditing = Boolean(initialDestination?.id);

  const [provider, setProvider] = useState<CloudProviderId>("gdrive");
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("MundusBackups");
  const [enabled, setEnabled] = useState(true);
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [useAccount, setUseAccount] = useState(true);
  const [clientId, setClientId] = useState("");

  // S3
  const [s3Endpoint, setS3Endpoint] = useState("");
  const [s3Region, setS3Region] = useState("us-east-1");
  const [s3Bucket, setS3Bucket] = useState("");
  const [s3AccessKey, setS3AccessKey] = useState("");
  const [s3SecretKey, setS3SecretKey] = useState("");

  // Azure
  const [azAccount, setAzAccount] = useState("");
  const [azContainer, setAzContainer] = useState("mundus-backups");
  const [azAuthMode, setAzAuthMode] = useState<
    "connection_string" | "account_key" | "sas_token"
  >("connection_string");
  const [azConnStr, setAzConnStr] = useState("");
  const [azAccountKey, setAzAccountKey] = useState("");
  const [azSASToken, setAzSASToken] = useState("");
  const [azEndpoint, setAzEndpoint] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTestResult(null);
    if (initialDestination) {
      const prov = (initialDestination.provider || "gdrive") as CloudProviderId;
      setProvider(prov);
      setName(initialDestination.name || getProviderMeta(prov).label);
      setPrefix(initialDestination.prefix ?? "MundusBackups");
      setEnabled(initialDestination.enabled !== false);
      setSyncEnabled(initialDestination.sync_enabled !== false);
      setUseAccount(initialDestination.use_account !== false);
      setClientId(initialDestination.client_id || "");
      setS3Endpoint(initialDestination.s3_config?.endpoint || "");
      setS3Region(initialDestination.s3_config?.region || "us-east-1");
      setS3Bucket(initialDestination.s3_config?.bucket || "");
      setS3AccessKey(initialDestination.s3_config?.access_key || "");
      setS3SecretKey(initialDestination.s3_config?.secret_key || "");
      setAzAccount(initialDestination.azure_config?.account_name || "");
      setAzContainer(
        initialDestination.azure_config?.container || "mundus-backups",
      );
      setAzAuthMode(
        (initialDestination.azure_config?.auth_mode as any) ||
          "connection_string",
      );
      setAzConnStr(initialDestination.azure_config?.connection_string || "");
      setAzAccountKey(initialDestination.azure_config?.account_key || "");
      setAzSASToken(initialDestination.azure_config?.sas_token || "");
      setAzEndpoint(initialDestination.azure_config?.endpoint || "");
    } else {
      setProvider("gdrive");
      setName("Google Drive");
      setPrefix("MundusBackups");
      setEnabled(true);
      setSyncEnabled(true);
      setUseAccount(true);
      setClientId("");
      setS3Endpoint("");
      setS3Region("us-east-1");
      setS3Bucket("");
      setS3AccessKey("");
      setS3SecretKey("");
      setAzAccount("");
      setAzContainer("mundus-backups");
      setAzAuthMode("connection_string");
      setAzConnStr("");
      setAzAccountKey("");
      setAzSASToken("");
      setAzEndpoint("");
    }
  }, [isOpen, initialDestination]);

  const buildPayload = (): store.CloudDestination => {
    return store.CloudDestination.createFrom({
      id: initialDestination?.id || "",
      name: name.trim() || getProviderMeta(provider).label,
      provider,
      enabled,
      sync_enabled: syncEnabled,
      prefix: prefix.trim(),
      client_id: clientId.trim() || undefined,
      use_account:
        provider === "gdrive" || provider === "onedrive"
          ? useAccount
          : undefined,
      oauth_token: initialDestination?.oauth_token || "",
      s3_config:
        provider === "s3"
          ? {
              endpoint: s3Endpoint.trim(),
              region: s3Region.trim() || "us-east-1",
              bucket: s3Bucket.trim(),
              access_key: s3AccessKey.trim(),
              secret_key: s3SecretKey.trim(),
            }
          : undefined,
      azure_config:
        provider === "azure"
          ? {
              account_name: azAccount.trim(),
              container: azContainer.trim() || "mundus-backups",
              auth_mode: azAuthMode,
              connection_string: azConnStr.trim(),
              account_key: azAccountKey.trim(),
              sas_token: azSASToken.trim(),
              endpoint: azEndpoint.trim(),
            }
          : undefined,
    });
  };

  const handleProviderSelect = (next: CloudProviderId) => {
    setProvider(next);
    if (!isEditing) {
      setName(getProviderMeta(next).label);
    }
    setTestResult(null);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      await onTest(buildPayload());
      setTestResult({
        ok: true,
        message: "Connection verified! Storage destination is reachable.",
      });
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || String(err),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(buildPayload());
      toast.success(
        isEditing ? "Destination updated!" : "Cloud destination added!",
      );
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save cloud destination");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-xl max-h-[90vh] flex flex-col bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-eso-charcoal flex items-center justify-between">
            <DialogTitle className="text-lg font-display text-eso-light flex items-center gap-2">
              <Cloud className="w-5 h-5 text-eso-gold" />
              <span>
                {isEditing
                  ? "Edit Cloud Destination"
                  : "Add Cloud Storage Destination"}
              </span>
              <HelpButton topicId="backups-and-cloud#cloud-destinations" />
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-eso-stone mb-1.5">
                Storage Provider
              </label>
              <select
                aria-label="Destination Storage Provider"
                disabled={isEditing}
                value={provider}
                onChange={(e) =>
                  handleProviderSelect(e.target.value as CloudProviderId)
                }
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold disabled:opacity-60"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-eso-stone mt-1">
                {PROVIDERS.find((p) => p.id === provider)?.desc}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-eso-stone mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={getProviderMeta(provider).label}
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-eso-stone mb-1">
                  Remote Folder / Key Prefix
                </label>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  placeholder="MundusBackups"
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 p-3 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal">
              <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="accent-eso-gold"
                />
                <span>Destination Enabled</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncEnabled}
                  onChange={(e) => setSyncEnabled(e.target.checked)}
                  className="accent-eso-gold"
                />
                <span>Include in Automatic Multi-Machine Sync</span>
              </label>
            </div>

            {(provider === "gdrive" || provider === "onedrive") && (
              <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useAccount}
                    onChange={(e) => setUseAccount(e.target.checked)}
                    className="accent-eso-gold"
                  />
                  <span>
                    Use linked{" "}
                    {provider === "gdrive" ? "Google" : "Microsoft"} Mundus
                    Account (Recommended)
                  </span>
                </label>
                {provider === "onedrive" && !useAccount && (
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Standalone Entra ID Application (Client) ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      placeholder="Leave empty to use default Mundus app ID"
                      className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                    />
                  </div>
                )}
                <p className="text-[11px] text-eso-stone">
                  After saving, click <strong>Connect / Authorize</strong> on
                  the destination card (or link{" "}
                  {provider === "gdrive" ? "Google" : "Microsoft"} in Mundus
                  Account above).
                </p>
              </div>
            )}

            {provider === "dropbox" && (
              <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal space-y-2">
                <label className="block text-xs font-medium text-eso-stone">
                  Dropbox App Key / Client ID (Optional Override)
                </label>
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Optional custom Dropbox App Key for PKCE OAuth"
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                />
                <p className="text-[11px] text-eso-stone">
                  After saving, click <strong>Connect Dropbox</strong> on the
                  destination card to authorize access via OAuth2 PKCE.
                </p>
              </div>
            )}

            {provider === "s3" && (
              <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Endpoint (Optional)
                  </label>
                  <input
                    type="text"
                    value={s3Endpoint}
                    onChange={(e) => setS3Endpoint(e.target.value)}
                    placeholder="https://s3.us-east-1.amazonaws.com"
                    className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Region
                  </label>
                  <input
                    type="text"
                    value={s3Region}
                    onChange={(e) => setS3Region(e.target.value)}
                    placeholder="us-east-1"
                    className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Bucket Name
                  </label>
                  <input
                    type="text"
                    value={s3Bucket}
                    onChange={(e) => setS3Bucket(e.target.value)}
                    placeholder="my-mundus-backups"
                    className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Access Key
                  </label>
                  <input
                    type="text"
                    value={s3AccessKey}
                    onChange={(e) => setS3AccessKey(e.target.value)}
                    className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-eso-stone mb-1">
                    Secret Key
                  </label>
                  <input
                    type="password"
                    value={s3SecretKey}
                    onChange={(e) => setS3SecretKey(e.target.value)}
                    className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                  />
                </div>
              </div>
            )}

            {provider === "azure" && (
              <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Container Name
                    </label>
                    <input
                      type="text"
                      value={azContainer}
                      onChange={(e) => setAzContainer(e.target.value)}
                      placeholder="mundus-backups"
                      className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Authentication Mode
                    </label>
                    <select
                      aria-label="Azure Authentication Mode"
                      value={azAuthMode}
                      onChange={(e) => setAzAuthMode(e.target.value as any)}
                      className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                    >
                      <option value="connection_string">
                        Connection String
                      </option>
                      <option value="account_key">Account Name &amp; Key</option>
                      <option value="sas_token">SAS Token</option>
                    </select>
                  </div>
                </div>

                {azAuthMode === "connection_string" && (
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Connection String
                    </label>
                    <input
                      type="password"
                      value={azConnStr}
                      onChange={(e) => setAzConnStr(e.target.value)}
                      placeholder="DefaultEndpointsProtocol=https;AccountName=...;AccountKey=..."
                      className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
                    />
                  </div>
                )}

                {azAuthMode === "account_key" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-eso-stone mb-1">
                        Storage Account Name
                      </label>
                      <input
                        type="text"
                        value={azAccount}
                        onChange={(e) => setAzAccount(e.target.value)}
                        placeholder="myesobackups"
                        className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-eso-stone mb-1">
                        Account Key
                      </label>
                      <input
                        type="password"
                        value={azAccountKey}
                        onChange={(e) => setAzAccountKey(e.target.value)}
                        className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
                      />
                    </div>
                  </div>
                )}

                {azAuthMode === "sas_token" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-eso-stone mb-1">
                        Storage Account Name
                      </label>
                      <input
                        type="text"
                        value={azAccount}
                        onChange={(e) => setAzAccount(e.target.value)}
                        placeholder="myesobackups"
                        className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-eso-stone mb-1">
                        SAS Token
                      </label>
                      <input
                        type="password"
                        value={azSASToken}
                        onChange={(e) => setAzSASToken(e.target.value)}
                        placeholder="sv=2023-01-03&ss=b&srt=sco&..."
                        className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
                      />
                    </div>
                  </div>
                )}

                {azAuthMode !== "connection_string" && (
                  <div>
                    <label className="block text-xs font-medium text-eso-stone mb-1">
                      Custom Blob Endpoint (Optional / Azurite)
                    </label>
                    <input
                      type="text"
                      value={azEndpoint}
                      onChange={(e) => setAzEndpoint(e.target.value)}
                      placeholder="https://<account>.blob.core.windows.net"
                      className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                    />
                  </div>
                )}
              </div>
            )}

            {testResult && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  testResult.ok
                    ? "bg-emerald-950/30 border-emerald-700/50 text-emerald-300"
                    : "bg-red-950/30 border-red-700/50 text-red-300"
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-eso-charcoal">
              <button
                type="button"
                disabled={isTesting || isSaving}
                onClick={() => void handleTest()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isTesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Test Connection</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone hover:text-eso-light text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSaving && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {isEditing ? "Save Changes" : "Add Destination"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
