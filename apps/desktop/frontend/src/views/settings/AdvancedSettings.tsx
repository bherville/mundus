import React, { useState, useEffect, useCallback } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAddonStore } from "../../stores/addonStore";
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { ConfirmModal } from "../../components/ConfirmModal";
import { HelpButton } from "../../components/help/HelpButton";
import { ToggleSwitch } from "../../components/UIComponents";
import {
  GetMCPClientConfig,
  GetMCPStatus,
  RegenerateMCPToken,
} from "../../../wailsjs/go/main/App";
import type { main } from "../../../wailsjs/go/models";

type MCPClientTab = "claude" | "gemini" | "http";

export function AdvancedSettings() {
  const { t } = useTranslation();
  const { config, updateConfig, fetchConfig } = useSettingsStore();
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [mcpStatus, setMcpStatus] = useState<main.MCPStatus | null>(null);
  const [activeClientTab, setActiveClientTab] =
    useState<MCPClientTab>("claude");
  const [clientSnippet, setClientSnippet] = useState<string>("");
  const [showToken, setShowToken] = useState(false);
  const [isRegeneratingToken, setIsRegeneratingToken] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [portInput, setPortInput] = useState<string>(
    String(config?.mcp_http_port || 48321),
  );

  const graph = useAddonStore((state) => state.dependencyGraph);
  const orphans = graph?.orphans || [];
  const isChecking = useAddonStore((state) => state.isLoading);
  const fetchGraph = useAddonStore((state) => state.fetchDependencyGraph);
  const removeAddons = useAddonStore((state) => state.removeAddons);

  const refreshMCPInfo = useCallback(
    async (tab: MCPClientTab = activeClientTab) => {
      try {
        if ((window as any).go?.main?.App?.GetMCPStatus) {
          const st = await GetMCPStatus();
          setMcpStatus(st);
        }
      } catch {
        // Ignore in non-Wails test environments
      }
      try {
        if ((window as any).go?.main?.App?.GetMCPClientConfig) {
          const snippet = await GetMCPClientConfig(tab);
          setClientSnippet(snippet);
        }
      } catch {
        setClientSnippet("");
      }
    },
    [activeClientTab],
  );

  useEffect(() => {
    if (!graph && !isChecking) {
      fetchGraph();
    }
  }, [graph, isChecking, fetchGraph]);

  useEffect(() => {
    if (config) {
      setPortInput(String(config.mcp_http_port || 48321));
      refreshMCPInfo(activeClientTab);
    }
  }, [
    config?.mcp_http_enabled,
    config?.mcp_http_port,
    config?.mcp_allow_writes,
    config?.mcp_http_token,
    activeClientTab,
    refreshMCPInfo,
  ]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      toast.success(t("settings.advanced.mcp.copied"));
      setTimeout(() => {
        setCopiedField((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch (e: any) {
      toast.error("Failed to copy: " + (e?.message || String(e)));
    }
  };

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>Advanced</span>
          <HelpButton topicId="settings-and-configuration#queue-and-rate-limits" />
        </h2>
        <p className="text-eso-stone text-sm">
          Troubleshooting and destructive actions.
        </p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mb-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg
                className="w-5 h-5 text-eso-light"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Queue Management & Rate Limiting
              </h3>
              <p className="text-sm text-eso-stone">
                Configure concurrency and delay to respect ESOUI rate limits.
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Downloads</strong>
                <br />
                Max addons downloading simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_downloads || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_downloads: parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Update Checks</strong>
                <br />
                Max addons checked simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_update_checks || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_update_checks:
                        parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Auto-Links</strong>
                <br />
                Max addons matched simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_auto_links || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_auto_links:
                        parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Update Check Delay (ms)</strong>
                <br />
                Delay between spawning new update checks.
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                step={100}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_update_check_delay_ms || 1000}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_update_check_delay_ms:
                        parseInt(e.target.value) || 1000,
                    })
                }
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mb-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 rounded-lg">
                <Bot className="w-5 h-5 text-eso-gold" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-eso-light flex items-center gap-2">
                  <span>{t("settings.advanced.mcp.title")}</span>
                  <HelpButton topicId="ai-mcp-integration" />
                </h3>
                <p className="text-sm text-eso-stone">
                  {t("settings.advanced.mcp.subtitle")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {mcpStatus?.last_error ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/15 text-red-400 border border-red-500/30">
                  <span className="w-2 h-2 rounded-full bg-red-400" />
                  {t("settings.advanced.mcp.statusError")}
                </span>
              ) : mcpStatus?.running ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-500/15 text-green-400 border border-green-500/30">
                  <span className="w-2 h-2 rounded-full bg-green-400" />
                  {t("settings.advanced.mcp.statusRunning", {
                    port: mcpStatus.port,
                  })}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-eso-charcoal/60 text-eso-stone border border-eso-charcoal">
                  <span className="w-2 h-2 rounded-full bg-eso-stone" />
                  {t("settings.advanced.mcp.statusStopped")}
                </span>
              )}
              {mcpStatus && (
                <span className="text-xs text-eso-stone px-2 py-1 rounded bg-eso-charcoal/40">
                  {t("settings.advanced.mcp.toolsAvailable", {
                    count: mcpStatus.tool_count,
                  })}
                </span>
              )}
            </div>
          </div>

          {mcpStatus?.last_error && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{mcpStatus.last_error}</span>
            </div>
          )}

          <div className="space-y-5">
            {/* Enable Local MCP HTTP Server */}
            <div className="flex items-center justify-between gap-4">
              <div className="text-sm text-eso-stone">
                <strong className="text-eso-light">
                  {t("settings.advanced.mcp.httpEnableTitle")}
                </strong>
                <br />
                {t("settings.advanced.mcp.httpEnableDesc")}
              </div>
              <ToggleSwitch
                isEnabled={Boolean(config.mcp_http_enabled)}
                title={t("settings.advanced.mcp.httpEnableTitle")}
                onToggle={async () => {
                  await updateConfig({
                    mcp_http_enabled: !config.mcp_http_enabled,
                  });
                  await fetchConfig();
                }}
              />
            </div>

            {/* Local HTTP Port */}
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="mcp-http-port"
                className="text-sm text-eso-stone"
              >
                <strong className="text-eso-light">
                  {t("settings.advanced.mcp.portTitle")}
                </strong>
                <br />
                {t("settings.advanced.mcp.portDesc")}
              </label>
              <input
                id="mcp-http-port"
                type="number"
                min={1024}
                max={65535}
                className="w-28 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={portInput}
                onChange={(e) => setPortInput(e.target.value)}
                onBlur={async () => {
                  const parsed = parseInt(portInput, 10);
                  const clamped =
                    isNaN(parsed) || parsed < 1024 || parsed > 65535
                      ? 48321
                      : parsed;
                  setPortInput(String(clamped));
                  if (clamped !== (config.mcp_http_port || 48321)) {
                    await updateConfig({ mcp_http_port: clamped });
                  }
                }}
              />
            </div>

            {/* Allow AI Write Actions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="text-sm text-eso-stone">
                  <strong className="text-eso-light">
                    {t("settings.advanced.mcp.allowWritesTitle")}
                  </strong>
                  <br />
                  {t("settings.advanced.mcp.allowWritesDesc")}
                </div>
                <ToggleSwitch
                  isEnabled={Boolean(config.mcp_allow_writes)}
                  title={t("settings.advanced.mcp.allowWritesTitle")}
                  onToggle={async () => {
                    await updateConfig({
                      mcp_allow_writes: !config.mcp_allow_writes,
                    });
                  }}
                />
              </div>

              {config.mcp_allow_writes && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{t("settings.advanced.mcp.allowWritesWarning")}</span>
                </div>
              )}
            </div>

            {/* Bearer Token */}
            <div className="pt-2 border-t border-eso-charcoal/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-eso-stone">
                  <strong className="text-eso-light">
                    {t("settings.advanced.mcp.tokenTitle")}
                  </strong>
                  <br />
                  {t("settings.advanced.mcp.tokenDesc")}
                </div>
                <div className="flex items-center gap-2">
                  {config.mcp_http_token && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowToken((prev) => !prev)}
                        title={
                          showToken
                            ? t("settings.advanced.mcp.hideToken")
                            : t("settings.advanced.mcp.showToken")
                        }
                        className="px-2.5 py-1.5 rounded bg-eso-charcoal/50 hover:bg-eso-charcoal text-eso-light text-xs flex items-center gap-1 transition-colors"
                      >
                        {showToken ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("token", config.mcp_http_token || "")
                        }
                        className="px-2.5 py-1.5 rounded bg-eso-charcoal/50 hover:bg-eso-charcoal text-eso-light text-xs flex items-center gap-1 transition-colors"
                      >
                        {copiedField === "token" ? (
                          <Check className="w-3.5 h-3.5 text-green-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{t("settings.advanced.mcp.copy")}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={isRegeneratingToken}
                    onClick={async () => {
                      setIsRegeneratingToken(true);
                      try {
                        await RegenerateMCPToken();
                        await fetchConfig();
                        await refreshMCPInfo(activeClientTab);
                        toast.success(
                          t("settings.advanced.mcp.tokenRegenerated"),
                        );
                      } catch (e: any) {
                        toast.error(
                          "Failed to regenerate token: " +
                            (e?.message || String(e)),
                        );
                      } finally {
                        setIsRegeneratingToken(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded bg-eso-gold/15 hover:bg-eso-gold/25 text-eso-gold border border-eso-gold/30 text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isRegeneratingToken ? "animate-spin" : ""}`}
                    />
                    <span>{t("settings.advanced.mcp.regenerate")}</span>
                  </button>
                </div>
              </div>

              <input
                type={showToken ? "text" : "password"}
                readOnly
                value={config.mcp_http_token || ""}
                placeholder={t("settings.advanced.mcp.tokenNotGenerated")}
                className="w-full px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-xs font-mono text-eso-light focus:outline-none"
              />
            </div>

            {/* Client Quick Setup Tabs */}
            <div className="pt-3 border-t border-eso-charcoal/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-eso-light">
                    {t("settings.advanced.mcp.quickSetupTitle")}
                  </h4>
                  <p className="text-xs text-eso-stone">
                    {t("settings.advanced.mcp.quickSetupDesc")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!clientSnippet}
                  onClick={() => handleCopy("snippet", clientSnippet)}
                  className="px-3 py-1.5 rounded-lg bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {copiedField === "snippet" ? (
                    <Check className="w-3.5 h-3.5 text-green-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t("settings.advanced.mcp.copySnippet")}</span>
                </button>
              </div>

              <div className="flex gap-2 border-b border-eso-charcoal pb-2">
                {(
                  [
                    {
                      id: "claude",
                      label: t("settings.advanced.mcp.tabClaude"),
                    },
                    {
                      id: "gemini",
                      label: t("settings.advanced.mcp.tabGemini"),
                    },
                    {
                      id: "http",
                      label: t("settings.advanced.mcp.tabHttp"),
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveClientTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      activeClientTab === tab.id
                        ? "bg-eso-gold text-eso-navy"
                        : "bg-eso-charcoal/40 text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <pre className="p-3 rounded-lg bg-black/40 border border-eso-charcoal text-xs font-mono text-eso-light overflow-x-auto max-h-52">
                {clientSnippet || "{}"}
              </pre>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Troubleshooting
              </h3>
              <p className="text-sm text-eso-stone">
                Advanced destructive actions to fix broken configurations.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Reset All Addon Links</strong>
                <br />
                This will clear all manual links and custom ignores, and
                initiate a fresh scan of your directory.
              </span>

              <button
                onClick={() => setShowResetConfirm(true)}
                className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold rounded-lg border border-red-500/20 transition-colors whitespace-nowrap"
              >
                <span>Reset Links</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mt-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg
                className="w-5 h-5 text-eso-light"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Orphaned Libraries
              </h3>
              <p className="text-sm text-eso-stone">
                Uninstall libraries that are no longer required by any active
                addon.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {!graph && isChecking ? (
              <p className="text-sm text-eso-stone">Scanning libraries...</p>
            ) : orphans.length === 0 ? (
              <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg text-center">
                <p className="text-sm text-eso-stone">
                  No orphaned libraries detected. Your addons are clean!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg">
                  <p className="text-sm text-eso-light mb-2">
                    <strong>Found {orphans.length} orphaned libraries:</strong>
                  </p>
                  <ul className="list-disc list-inside text-sm text-eso-stone max-h-32 overflow-y-auto">
                    {orphans.map((o) => (
                      <li key={o.metadata.id || o.installed_path}>
                        {o.metadata.name || o.installed_path}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={async () => {
                      const ids = orphans.map(
                        (o) => o.metadata.id || o.installed_path,
                      );
                      if (
                        confirm(
                          `Are you sure you want to uninstall ${ids.length} orphaned libraries?`,
                        )
                      ) {
                        try {
                          await removeAddons(ids);
                          toast.success(
                            `Successfully removed ${ids.length} orphaned libraries.`,
                          );
                        } catch (e: any) {
                          toast.error("Failed to remove orphans: " + e);
                        }
                      }
                    }}
                    className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
                  >
                    Clean Up Orphans
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showResetConfirm}
        title="Reset All Addon Links"
        message={
          <>
            <p className="mb-2">
              Are you sure you want to reset <strong>ALL</strong> addon links?
            </p>
            <p>
              This will permanently clear all manually linked addons and custom
              update ignores, and initiate a fresh scan of your local directory.
            </p>
          </>
        }
        confirmText="Reset Links"
        isDestructive={true}
        onConfirm={async () => {
          setShowResetConfirm(false);
          try {
            await useAddonStore.getState().relinkAllAddons();
            toast.success(
              "Successfully reset all addon links and queued re-scan.",
            );
          } catch (e: any) {
            toast.error("Error resetting links: " + e);
          }
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
}
