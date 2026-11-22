import React, { useEffect } from "react";
import {
  UserCheck,
  LogOut,
  Link2,
  Unlink,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  ArrowRightLeft,
  Cloud,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { PrivacyGate } from "../../privacy/PrivacyGate";
import { useAccountStore, AccountProviderId } from "../../stores/accountStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { HelpButton } from "../../components/help/HelpButton";

const PROVIDER_META: Array<{
  id: AccountProviderId;
  label: string;
  scopeNote: string;
}> = [
  {
    id: "google",
    label: "Google",
    scopeNote: "Profile, email & Google Drive backups (drive.file)",
  },
  {
    id: "gitlab",
    label: "GitLab",
    scopeNote: "read_user only (zero repo write access)",
  },
];

export function AccountSettings() {
  const { t } = useTranslation();
  const { config } = useSettingsStore();
  const {
    session,
    isLoading,
    isSigningIn,
    linkingProvider,
    unlinkingProvider,
    isLinkingLegacy,
    fetchStatus,
    signIn,
    linkProvider,
    cancelAuth,
    unlinkProvider,
    linkLegacyHandle,
    signOut,
  } = useAccountStore();

  useEffect(() => {
    if (config?.mundus_account_enabled !== false && !session && !isLoading) {
      void fetchStatus();
    }
  }, [config?.mundus_account_enabled]);

  const linkedProviders = session?.linked_providers || [];
  const hasLegacySocialToken = Boolean(config?.social_token);
  const hasLegacyGDriveToken = Boolean(config?.gdrive_token);
  const hasGoogleLinked = linkedProviders.some((p) => p.provider === "google");
  const canLinkLegacy =
    Boolean(session) &&
    hasLegacySocialToken &&
    config?.social_handle &&
    config.social_handle !== session?.handle;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-display text-eso-light flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-eso-gold" />
            <span>{t("settings.account.title", "Mundus Account")}</span>
          </h2>
          <p className="text-sm text-eso-stone mt-1">
            {t(
              "settings.account.subtitle",
              "Sign in with Google or GitLab to unify your social @handle and unlock Mundus Cloud features.",
            )}
          </p>
        </div>
        <HelpButton topicId="mundus-account#overview" />
      </div>

      <PrivacyGate
        service="mundus_account"
        fallback={
          <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4" />
              <span>
                {t(
                  "settings.account.privacyDisabledTitle",
                  "Mundus Account is disabled in Privacy Settings",
                )}
              </span>
            </div>
            <p className="text-xs text-eso-stone leading-relaxed">
              {t(
                "settings.account.privacyDisabledDesc",
                "Enable Mundus Account Sign-In in Privacy & Network settings to connect Google or GitLab accounts.",
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                window.location.hash = "#/settings/privacy";
              }}
              className="px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold transition-colors cursor-pointer"
            >
              {t("settings.account.openPrivacySettings", "Open Privacy Settings")}
            </button>
          </div>
        }
      >
        {!session ? (
          <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-5">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-eso-light">
                {t("settings.account.signInTitle", "Sign in to Mundus")}
              </h3>
              <p className="text-xs text-eso-stone leading-relaxed">
                {t(
                  "settings.account.signInDesc",
                  "Mundus never stores passwords. Sign in via your browser using Google or read-only GitLab verification.",
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signIn("google")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-eso-gold text-eso-navy font-semibold text-sm hover:bg-yellow-500 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {t("settings.account.signInGoogle", "Sign in with Google")}
                </span>
              </button>

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signIn("gitlab")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {t("settings.account.signInGitLab", "Sign in with GitLab")}
                </span>
              </button>

              {isSigningIn && (
                <button
                  type="button"
                  data-testid="cancel-account-signin-btn"
                  onClick={() => cancelAuth()}
                  className="px-4 py-2.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {t("settings.account.cancelAuth", "Cancel")}
                </button>
              )}
            </div>
            {isSigningIn && (
              <p className="text-xs text-eso-stone">
                {t(
                  "settings.account.waitingForBrowser",
                  "Complete authentication in your browser or cancel to retry.",
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Active Session Card */}
            <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-semibold text-eso-light">
                    {session.display_name || session.handle}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-eso-gold/15 text-eso-gold border border-eso-gold/30">
                    @{session.handle}
                  </span>
                  {session.email_verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/50">
                      <CheckCircle2 className="w-3 h-3" />
                      {t("settings.account.verified", "Verified")}
                    </span>
                  )}
                </div>
                {session.email && (
                  <p className="text-xs text-eso-stone">{session.email}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => signOut()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-red-950/50 text-eso-light hover:text-red-300 border border-eso-charcoal text-xs font-semibold transition-colors cursor-pointer self-start sm:self-center"
              >
                <LogOut className="w-4 h-4" />
                <span>{t("settings.account.signOut", "Sign Out")}</span>
              </button>
            </div>

            {/* Legacy Social Handle Migration Banner */}
            {(canLinkLegacy || (hasLegacySocialToken && !session.handle)) && (
              <div
                data-testid="legacy-handle-link-card"
                className="p-5 rounded-xl bg-amber-950/20 border border-amber-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-eso-gold">
                    <ArrowRightLeft className="w-4 h-4" />
                    <span>
                      {t(
                        "settings.account.legacyLinkTitle",
                        "Link Existing Social Handle",
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-eso-stone leading-relaxed">
                    {t("settings.account.legacyLinkDesc", {
                      handle: config?.social_handle,
                      defaultValue: `Found existing social handle @${config?.social_handle}. Link it to preserve your friends, blocks, and inbox history.`,
                    })}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isLinkingLegacy}
                  onClick={() => linkLegacyHandle()}
                  className="px-4 py-2 rounded-lg bg-eso-gold text-eso-navy text-xs font-bold hover:bg-yellow-500 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {isLinkingLegacy
                    ? t("settings.account.linking", "Linking...")
                    : t("settings.account.linkHandleBtn", {
                        handle: config?.social_handle,
                        defaultValue: `Link @${config?.social_handle}`,
                      })}
                </button>
              </div>
            )}

            {/* Legacy Google Drive Migration Banner */}
            {hasLegacyGDriveToken && !hasGoogleLinked && (
              <div
                data-testid="legacy-gdrive-link-card"
                className="p-5 rounded-xl bg-sky-950/20 border border-sky-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                    <Cloud className="w-4 h-4" />
                    <span>
                      {t(
                        "settings.account.legacyGDriveTitle",
                        "Connect Existing Google Drive Backups",
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-eso-stone leading-relaxed">
                    {t(
                      "settings.account.legacyGDriveDesc",
                      "Found an existing Google Drive connection on this computer. Link your Google account here to manage Google Drive backups across devices.",
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={linkingProvider === "google"}
                    onClick={() => linkProvider("google")}
                    className="px-4 py-2 rounded-lg bg-eso-gold text-eso-navy text-xs font-bold hover:bg-yellow-500 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {linkingProvider === "google"
                      ? t("settings.account.linking", "Linking...")
                      : t("settings.account.linkGoogleBtn", "Link Google")}
                  </button>
                  {linkingProvider === "google" && (
                    <button
                      type="button"
                      data-testid="cancel-legacy-gdrive-link-btn"
                      onClick={() => cancelAuth()}
                      className="px-3 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {t("settings.account.cancelAuth", "Cancel")}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Linked Identity & Cloud Providers */}
            <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-eso-light">
                    {t(
                      "settings.account.linkedProvidersTitle",
                      "Linked Sign-In & Cloud Providers",
                    )}
                  </h3>
                  <p className="text-xs text-eso-stone mt-0.5">
                    {t(
                      "settings.account.linkedProvidersDesc",
                      "Link Google (also unlocks Google Drive cloud backups) and GitLab to sign in with either account.",
                    )}
                  </p>
                </div>
                <HelpButton topicId="mundus-account#linked-providers" />
              </div>

              <div className="divide-y divide-eso-charcoal/70">
                {PROVIDER_META.map((prov) => {
                  const linked = linkedProviders.find(
                    (p) => p.provider === prov.id,
                  );
                  const isLastProvider =
                    Boolean(linked) && linkedProviders.length <= 1;
                  const isGoogleDriveReady =
                    prov.id === "google" &&
                    Boolean(
                      linked?.has_drive_scope ||
                        linked?.scopes?.includes(
                          "https://www.googleapis.com/auth/drive.file",
                        ),
                    );

                  return (
                    <div
                      key={prov.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-eso-light">
                            {prov.label}
                          </span>
                          {linked && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/50">
                              {t("settings.account.linked", "Linked")}
                            </span>
                          )}
                          {linked && prov.id === "google" && (
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded border ${
                                isGoogleDriveReady
                                  ? "bg-sky-950/50 text-sky-300 border-sky-700/50"
                                  : "bg-amber-950/50 text-amber-300 border-amber-700/50"
                              }`}
                            >
                              {isGoogleDriveReady
                                ? t(
                                    "settings.account.driveBackupsReady",
                                    "Google Drive Backups: Enabled",
                                  )
                                : t(
                                    "settings.account.drivePermissionNeeded",
                                    "Drive Backups: Permission Needed",
                                  )}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-eso-stone">{prov.scopeNote}</p>
                      </div>

                      {linked ? (
                        <div className="flex items-center gap-2 shrink-0">
                          {prov.id === "google" && !isGoogleDriveReady && (
                            <>
                              <button
                                type="button"
                                disabled={linkingProvider === "google"}
                                onClick={() => linkProvider("google")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-gold text-eso-navy hover:bg-yellow-500 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Cloud className="w-3.5 h-3.5" />
                                <span>
                                  {linkingProvider === "google"
                                    ? t("settings.account.linking", "Linking...")
                                    : t(
                                        "settings.account.grantDriveAccess",
                                        "Grant Drive Access",
                                      )}
                                </span>
                              </button>
                              {linkingProvider === "google" && (
                                <button
                                  type="button"
                                  data-testid={`cancel-link-${prov.id}-btn`}
                                  onClick={() => cancelAuth()}
                                  className="px-3 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  {t("settings.account.cancelAuth", "Cancel")}
                                </button>
                              )}
                            </>
                          )}
                          <button
                            type="button"
                            disabled={
                              isLastProvider || unlinkingProvider === prov.id
                            }
                            title={
                              isLastProvider
                                ? t(
                                    "settings.account.cannotUnlinkLast",
                                    "Link another provider before unlinking your last sign-in method.",
                                  )
                                : undefined
                            }
                            onClick={() => unlinkProvider(prov.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-red-950/50 text-eso-stone hover:text-red-300 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                            <span>
                              {t("settings.account.unlink", "Unlink")}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={linkingProvider === prov.id}
                            onClick={() => linkProvider(prov.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>
                              {linkingProvider === prov.id
                                ? t("settings.account.linking", "Linking...")
                                : t("settings.account.link", {
                                    provider: prov.label,
                                    defaultValue: `Link ${prov.label}`,
                                  })}
                            </span>
                          </button>
                          {linkingProvider === prov.id && (
                            <button
                              type="button"
                              data-testid={`cancel-link-${prov.id}-btn`}
                              onClick={() => cancelAuth()}
                              className="px-3 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              {t("settings.account.cancelAuth", "Cancel")}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </PrivacyGate>
    </div>
  );
}
