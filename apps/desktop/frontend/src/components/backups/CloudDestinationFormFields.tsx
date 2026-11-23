import React from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { store } from "../../../wailsjs/go/models";
import {
  CLOUD_PROVIDERS,
  CloudProviderId,
  getCloudProviderDescriptor,
} from "../../utils/cloudDestinations";

export interface CloudDestinationFormState {
  provider: CloudProviderId;
  name: string;
  prefix: string;
  enabled: boolean;
  syncEnabled: boolean;
  useAccount: boolean;
  clientId: string;
  // S3
  s3Endpoint: string;
  s3Region: string;
  s3Bucket: string;
  s3AccessKey: string;
  s3SecretKey: string;
  // Azure
  azAccount: string;
  azContainer: string;
  azAuthMode: "connection_string" | "account_key" | "sas_token";
  azConnStr: string;
  azAccountKey: string;
  azSASToken: string;
  azEndpoint: string;
}

export function createDestinationFormState(
  initial?: store.CloudDestination | null,
): CloudDestinationFormState {
  if (!initial) {
    const def = getCloudProviderDescriptor("gdrive");
    return {
      provider: def.id,
      name: def.label,
      prefix: def.defaultPrefix,
      enabled: true,
      syncEnabled: true,
      useAccount: Boolean(def.accountProvider),
      clientId: "",
      s3Endpoint: "",
      s3Region: "us-east-1",
      s3Bucket: "",
      s3AccessKey: "",
      s3SecretKey: "",
      azAccount: "",
      azContainer: "mundus-backups",
      azAuthMode: "connection_string",
      azConnStr: "",
      azAccountKey: "",
      azSASToken: "",
      azEndpoint: "",
    };
  }

  const descriptor = getCloudProviderDescriptor(initial.provider);
  return {
    provider: descriptor.id,
    name: initial.name || descriptor.label,
    prefix: initial.prefix ?? descriptor.defaultPrefix,
    enabled: initial.enabled !== false,
    syncEnabled: initial.sync_enabled !== false,
    useAccount: descriptor.accountProvider
      ? initial.use_account !== false
      : false,
    clientId: initial.client_id || "",
    s3Endpoint: initial.s3_config?.endpoint || "",
    s3Region: initial.s3_config?.region || "us-east-1",
    s3Bucket: initial.s3_config?.bucket || "",
    s3AccessKey: initial.s3_config?.access_key || "",
    s3SecretKey: initial.s3_config?.secret_key || "",
    azAccount: initial.azure_config?.account_name || "",
    azContainer: initial.azure_config?.container || "mundus-backups",
    azAuthMode:
      (initial.azure_config?.auth_mode as
        | "connection_string"
        | "account_key"
        | "sas_token") || "connection_string",
    azConnStr: initial.azure_config?.connection_string || "",
    azAccountKey: initial.azure_config?.account_key || "",
    azSASToken: initial.azure_config?.sas_token || "",
    azEndpoint: initial.azure_config?.endpoint || "",
  };
}

export function buildCloudDestinationPayload(
  state: CloudDestinationFormState,
  initial?: store.CloudDestination | null,
): store.CloudDestination {
  const descriptor = getCloudProviderDescriptor(state.provider);
  return store.CloudDestination.createFrom({
    id: initial?.id || "",
    name: state.name.trim() || descriptor.label,
    provider: descriptor.id,
    enabled: state.enabled,
    sync_enabled: state.syncEnabled,
    prefix: state.prefix.trim(),
    client_id: state.clientId.trim() || undefined,
    use_account: Boolean(descriptor.accountProvider && state.useAccount),
    oauth_token: initial?.oauth_token || "",
    s3_config:
      descriptor.id === "s3"
        ? {
            endpoint: state.s3Endpoint.trim(),
            region: state.s3Region.trim() || "us-east-1",
            bucket: state.s3Bucket.trim(),
            access_key: state.s3AccessKey.trim(),
            secret_key: state.s3SecretKey.trim(),
          }
        : undefined,
    azure_config:
      descriptor.id === "azure"
        ? {
            account_name: state.azAccount.trim(),
            container: state.azContainer.trim() || "mundus-backups",
            auth_mode: state.azAuthMode,
            connection_string: state.azConnStr.trim(),
            account_key: state.azAccountKey.trim(),
            sas_token: state.azSASToken.trim(),
            endpoint: state.azEndpoint.trim(),
          }
        : undefined,
  });
}

interface CloudDestinationFormFieldsProps {
  state: CloudDestinationFormState;
  isEditing: boolean;
  onChange: (updater: (prev: CloudDestinationFormState) => CloudDestinationFormState) => void;
  onProviderChange?: (provider: CloudProviderId) => void;
  testResult?: { ok: boolean; message: string } | null;
  isTesting?: boolean;
  isSaving?: boolean;
  onTest?: () => void;
  onCancel?: () => void;
  onSubmitClick?: () => void;
  submitButtonType?: "submit" | "button";
  submitLabel?: string;
}

export const CloudDestinationFormFields: React.FC<
  CloudDestinationFormFieldsProps
> = ({
  state,
  isEditing,
  onChange,
  onProviderChange,
  testResult,
  isTesting = false,
  isSaving = false,
  onTest,
  onCancel,
  onSubmitClick,
  submitButtonType = "submit",
  submitLabel,
}) => {
  const descriptor = getCloudProviderDescriptor(state.provider);

  const handleProviderSelect = (next: CloudProviderId) => {
    const nextDesc = getCloudProviderDescriptor(next);
    onChange((prev) => ({
      ...prev,
      provider: nextDesc.id,
      name: isEditing ? prev.name : nextDesc.label,
      useAccount: Boolean(nextDesc.accountProvider),
    }));
    onProviderChange?.(nextDesc.id);
  };

  return (
    <>
      <div>
        <label className="block text-xs font-medium text-eso-stone mb-1.5">
          Storage Provider
        </label>
        <select
          aria-label="Destination Storage Provider"
          disabled={isEditing}
          value={state.provider}
          onChange={(e) =>
            handleProviderSelect(e.target.value as CloudProviderId)
          }
          className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold disabled:opacity-60"
        >
          {CLOUD_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-eso-stone mt-1">
          {descriptor.description}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-eso-stone mb-1">
            Display Name
          </label>
          <input
            type="text"
            value={state.name}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder={descriptor.label}
            className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-eso-stone mb-1">
            Remote Folder / Key Prefix
          </label>
          <input
            type="text"
            value={state.prefix}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, prefix: e.target.value }))
            }
            placeholder={descriptor.defaultPrefix}
            className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 p-3 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal">
        <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
          <input
            type="checkbox"
            checked={state.enabled}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, enabled: e.target.checked }))
            }
            className="accent-eso-gold"
          />
          <span>Destination Enabled</span>
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
          <input
            type="checkbox"
            checked={state.syncEnabled}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, syncEnabled: e.target.checked }))
            }
            className="accent-eso-gold"
          />
          <span>Include in Automatic Multi-Machine Sync</span>
        </label>
      </div>

      {descriptor.authMode === "oauth" && (
        <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal space-y-2.5">
          {descriptor.accountProvider && (
            <label className="inline-flex items-center gap-2 text-xs text-eso-light cursor-pointer">
              <input
                type="checkbox"
                checked={state.useAccount}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, useAccount: e.target.checked }))
                }
                className="accent-eso-gold"
              />
              <span>
                Use linked {descriptor.accountProviderLabel} Mundus Account
                (Recommended)
              </span>
            </label>
          )}
          {descriptor.supportsCustomClientId &&
            (!descriptor.accountProvider || !state.useAccount) && (
              <div>
                <label className="block text-xs font-medium text-eso-stone mb-1">
                  {descriptor.clientIdLabel}
                </label>
                <input
                  type="text"
                  value={state.clientId}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, clientId: e.target.value }))
                  }
                  placeholder={descriptor.clientIdPlaceholder}
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
                />
              </div>
            )}
          <p className="text-[11px] text-eso-stone">
            After saving, click{" "}
            <strong>Connect {descriptor.shortLabel}</strong> on the destination
            card
            {descriptor.accountProvider
              ? ` (or link ${descriptor.accountProviderLabel} in Mundus Account)`
              : " to authorize access via OAuth2 PKCE"}
            .
          </p>
        </div>
      )}

      {descriptor.id === "s3" && (
        <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-eso-stone mb-1">
              Endpoint (Optional)
            </label>
            <input
              type="text"
              value={state.s3Endpoint}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, s3Endpoint: e.target.value }))
              }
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
              value={state.s3Region}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, s3Region: e.target.value }))
              }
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
              value={state.s3Bucket}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, s3Bucket: e.target.value }))
              }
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
              value={state.s3AccessKey}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, s3AccessKey: e.target.value }))
              }
              className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-eso-stone mb-1">
              Secret Key
            </label>
            <input
              type="password"
              value={state.s3SecretKey}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, s3SecretKey: e.target.value }))
              }
              className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
            />
          </div>
        </div>
      )}

      {descriptor.id === "azure" && (
        <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-eso-stone mb-1">
                Container Name
              </label>
              <input
                type="text"
                value={state.azContainer}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, azContainer: e.target.value }))
                }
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
                value={state.azAuthMode}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    azAuthMode: e.target.value as
                      | "connection_string"
                      | "account_key"
                      | "sas_token",
                  }))
                }
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light"
              >
                <option value="connection_string">Connection String</option>
                <option value="account_key">Account Name &amp; Key</option>
                <option value="sas_token">SAS Token</option>
              </select>
            </div>
          </div>

          {state.azAuthMode === "connection_string" && (
            <div>
              <label className="block text-xs font-medium text-eso-stone mb-1">
                Connection String
              </label>
              <input
                type="password"
                value={state.azConnStr}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, azConnStr: e.target.value }))
                }
                placeholder="DefaultEndpointsProtocol=https;AccountName=...;AccountKey=..."
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
              />
            </div>
          )}

          {state.azAuthMode === "account_key" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-eso-stone mb-1">
                  Storage Account Name
                </label>
                <input
                  type="text"
                  value={state.azAccount}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, azAccount: e.target.value }))
                  }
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
                  value={state.azAccountKey}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      azAccountKey: e.target.value,
                    }))
                  }
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
                />
              </div>
            </div>
          )}

          {state.azAuthMode === "sas_token" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-eso-stone mb-1">
                  Storage Account Name
                </label>
                <input
                  type="text"
                  value={state.azAccount}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, azAccount: e.target.value }))
                  }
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
                  value={state.azSASToken}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, azSASToken: e.target.value }))
                  }
                  placeholder="sv=2023-01-03&ss=b&srt=sco&..."
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light font-mono"
                />
              </div>
            </div>
          )}

          {state.azAuthMode !== "connection_string" && (
            <div>
              <label className="block text-xs font-medium text-eso-stone mb-1">
                Custom Blob Endpoint (Optional / Azurite)
              </label>
              <input
                type="text"
                value={state.azEndpoint}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, azEndpoint: e.target.value }))
                }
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
        {onTest ? (
          <button
            type="button"
            disabled={isTesting || isSaving}
            onClick={onTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isTesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Test Connection</span>
          </button>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone hover:text-eso-light text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type={submitButtonType}
            onClick={onSubmitClick}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {submitLabel ?? (isEditing ? "Save Changes" : "Add Destination")}
            </span>
          </button>
        </div>
      </div>
    </>
  );
};
