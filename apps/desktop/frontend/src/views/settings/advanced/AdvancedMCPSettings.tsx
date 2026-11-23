import React, { useState, useEffect, useCallback } from "react";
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
import { useSettingsStore } from "../../../stores/settingsStore";
import { HelpButton } from "../../../components/help/HelpButton";
import { ToggleSwitch } from "../../../components/UIComponents";
import {
  GetMCPClientConfig,
  GetMCPStatus,
  RegenerateMCPToken,
} from "../../../../wailsjs/go/main/App";
import type { main } from "../../../../wailsjs/go/models";

type MCPClientTab = "claude" | "gemini" | "http";

export function AdvancedMCPSettings() {
  const { t } = useTranslation();
  const { config, updateConfig, fetchConfig } = useSettingsStore();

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
          <span>{t("settings.advanced.mcp.title")}</span>
          <HelpButton topicId="ai-mcp-integration" />
        </h2>
        <p className="text-eso-stone text-sm">
          {t("settings.advanced.mcp.subtitle")}
        </p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 rounded-lg">
                <Bot className="w-5 h-5 text-eso-gold" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-eso-light">
                  {t("settings.advanced.mcp.title")}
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
                        className="px-2.5 py-1.5 rounded bg-eso-charcoal/50 hover:bg-eso-charcoal text-eso-light text-xs flex items-center gap-1 transition-colors cursor-pointer"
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
                        className="px-2.5 py-1.5 rounded bg-eso-charcoal/50 hover:bg-eso-charcoal text-eso-light text-xs flex items-center gap-1 transition-colors cursor-pointer"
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
                    className="px-2.5 py-1.5 rounded bg-eso-gold/15 hover:bg-eso-gold/25 text-eso-gold border border-eso-gold/30 text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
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
                  className="px-3 py-1.5 rounded-lg bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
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
    </div>
  );
}
