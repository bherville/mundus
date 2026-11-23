import React from "react";
import {
  CheckCircle,
  ExternalLink,
  Pencil,
  PlugZap,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { account, backup, store } from "../../../../wailsjs/go/models";
import {
  getCloudProviderDescriptor,
  getDestinationDetailFields,
  isDestinationAccountReady,
} from "../../../utils/cloudDestinations";

export interface CloudDestinationCardProps {
  destination: store.CloudDestination;
  destSync?: backup.DestinationSyncStatus;
  session: account.AccountSession | null;
  isAccountEnabled: boolean;
  isSigningIn: boolean;
  linkingProvider: string | null;
  isSyncing: boolean;
  isTesting: boolean;
  isAuthing: boolean;
  onToggleEnabled: (dest: store.CloudDestination, enabled: boolean) => void;
  onToggleSyncEnabled: (
    dest: store.CloudDestination,
    syncEnabled: boolean,
  ) => void;
  onLinkProvider: (provider: "google" | "microsoft") => void;
  onAuthenticate: (dest: store.CloudDestination) => void;
  onDisconnect: (dest: store.CloudDestination) => void;
  onTest: (dest: store.CloudDestination) => void;
  onSyncNow?: (destId: string) => void;
  onOpenLocation?: (destId: string) => void;
  onEdit: (dest: store.CloudDestination) => void;
  onRemove: (dest: store.CloudDestination) => void;
  showRuntimeActions?: boolean;
}

export function CloudDestinationCard({
  destination,
  destSync,
  session,
  isAccountEnabled,
  isSigningIn,
  linkingProvider,
  isSyncing,
  isTesting,
  isAuthing,
  onToggleEnabled,
  onToggleSyncEnabled,
  onLinkProvider,
  onAuthenticate,
  onDisconnect,
  onTest,
  onSyncNow,
  onOpenLocation,
  onEdit,
  onRemove,
  showRuntimeActions = true,
}: CloudDestinationCardProps) {
  const { t } = useTranslation();
  const descriptor = getCloudProviderDescriptor(destination.provider);
  const isOAuth = descriptor.authMode === "oauth";
  const isAccountLinkedReady = isDestinationAccountReady(
    destination,
    isAccountEnabled,
    session,
  );
  const hasOAuthToken = Boolean(destination.oauth_token);
  const isConnected = isAccountLinkedReady || hasOAuthToken;
  const detailFields = getDestinationDetailFields(destination);

  return (
    <div
      data-testid={`cloud-dest-card-${destination.id}`}
      className="p-4 rounded-xl bg-eso-charcoal/30 border border-eso-charcoal space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${descriptor.badgeClass}`}
            >
              {descriptor.label}
            </span>
            <span className="text-sm font-semibold text-eso-light">
              {destination.name || descriptor.label}
            </span>
            {destSync && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-eso-navy/80 border border-eso-charcoal text-eso-stone">
                {destSync.state}
                {destSync.remote_revision
                  ? ` · Rev #${destSync.remote_revision}`
                  : ""}
              </span>
            )}
          </div>
          <div className="text-xs text-eso-stone flex flex-wrap items-center gap-x-3 gap-y-1">
            {detailFields.map((field) => (
              <span key={field.label}>
                {field.label}:{" "}
                <code className="text-eso-light">{field.value}</code>
              </span>
            ))}
            {isAccountLinkedReady ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                <CheckCircle className="w-3.5 h-3.5" />
                Connected via Mundus Account
                {session?.email ? ` (${session.email})` : ""}
              </span>
            ) : isOAuth && hasOAuthToken ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                <CheckCircle className="w-3.5 h-3.5" />
                Authenticated with {descriptor.shortLabel}
              </span>
            ) : isOAuth ? (
              <span className="text-amber-300">Authentication required</span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-eso-light cursor-pointer">
            <input
              type="checkbox"
              checked={destination.enabled !== false}
              onChange={(e) => onToggleEnabled(destination, e.target.checked)}
              className="accent-eso-gold"
            />
            <span>Enabled</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-eso-light cursor-pointer">
            <input
              type="checkbox"
              checked={destination.sync_enabled !== false}
              onChange={(e) =>
                onToggleSyncEnabled(destination, e.target.checked)
              }
              className="accent-eso-gold"
            />
            <span>Auto-Sync</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-eso-charcoal/60">
        {isOAuth && (
          <>
            {isAccountLinkedReady && descriptor.accountProvider ? (
              <button
                type="button"
                disabled={linkingProvider === descriptor.accountProvider}
                onClick={() => onLinkProvider(descriptor.accountProvider!)}
                className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg border border-eso-charcoal-light cursor-pointer disabled:opacity-50"
              >
                Re-Authorize
              </button>
            ) : (
              <button
                type="button"
                disabled={isAuthing || isSigningIn || Boolean(linkingProvider)}
                onClick={() => onAuthenticate(destination)}
                className="px-3 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {isAuthing
                  ? "Connecting..."
                  : hasOAuthToken
                    ? `Re-Authenticate ${descriptor.shortLabel}`
                    : `Connect ${descriptor.shortLabel}`}
              </button>
            )}

            {isConnected && (
              <button
                type="button"
                onClick={() => onDisconnect(destination)}
                className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold cursor-pointer"
              >
                {t("settings.accountCloud.disconnect", "Disconnect")}
              </button>
            )}
          </>
        )}

        <button
          type="button"
          disabled={isTesting}
          onClick={() => onTest(destination)}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <PlugZap className="w-3.5 h-3.5 text-eso-gold" />
          <span>{isTesting ? "Testing..." : "Test Connection"}</span>
        </button>

        {showRuntimeActions &&
          destination.enabled !== false &&
          onSyncNow && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => onSyncNow(destination.id)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5 text-eso-gold" />
              <span>Sync Now</span>
            </button>
          )}

        {showRuntimeActions && onOpenLocation && (
          <button
            type="button"
            onClick={() => onOpenLocation(destination.id)}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-eso-gold" />
            <span>Open</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onEdit(destination)}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={() => onRemove(destination)}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold cursor-pointer ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove</span>
        </button>
      </div>
    </div>
  );
}
