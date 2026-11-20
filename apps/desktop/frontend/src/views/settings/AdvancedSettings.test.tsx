import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AdvancedSettings } from "./AdvancedSettings";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAddonStore } from "../../stores/addonStore";
import "../../i18n/config";

describe("AdvancedSettings - AI / MCP Integration", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // @ts-ignore
    window.go = {
      main: {
        App: {
          GetMCPStatus: vi.fn().mockResolvedValue({
            running: true,
            endpoint: "http://127.0.0.1:48321/mcp",
            port: 48321,
            allow_writes: false,
            cli_path: "mundus-cli",
            tool_count: 13,
            last_error: "",
          }),
          GetMCPClientConfig: vi.fn().mockImplementation((client: string) =>
            Promise.resolve(
              JSON.stringify({
                mcpServers: {
                  mundus: { client },
                },
              }),
            ),
          ),
          RegenerateMCPToken: vi.fn().mockResolvedValue("new-rotated-token"),
          SaveSettings: vi.fn().mockResolvedValue(undefined),
          GetSettings: vi.fn().mockResolvedValue({
            mcp_http_enabled: true,
            mcp_http_port: 48321,
            mcp_http_token: "initial-token",
            mcp_allow_writes: false,
          }),
          GetActiveContext: vi.fn().mockResolvedValue("Live"),
        },
      },
    };

    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    useAddonStore.setState({
      dependencyGraph: { nodes: {}, orphans: [] } as any,
      isLoading: false,
      fetchDependencyGraph: vi.fn(),
    });

    useSettingsStore.setState({
      config: {
        mcp_http_enabled: true,
        mcp_http_port: 48321,
        mcp_http_token: "initial-token",
        mcp_allow_writes: false,
        queue_concurrent_downloads: 3,
        queue_concurrent_update_checks: 3,
        queue_concurrent_auto_links: 3,
        queue_update_check_delay_ms: 1000,
      } as any,
    });
  });

  it("renders MCP status, client setup tabs, and write-mode warning", async () => {
    render(<AdvancedSettings />);

    expect(screen.getByText("AI / MCP Integration")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Running on 127\.0\.0\.1:48321/i)).toBeInTheDocument();
    });
    expect(screen.getByText("13 tools exposed")).toBeInTheDocument();

    // Switch to Gemini tab and verify GetMCPClientConfig("gemini") is invoked
    fireEvent.click(screen.getByText("Gemini CLI"));
    await waitFor(() => {
      expect((window as any).go.main.App.GetMCPClientConfig).toHaveBeenCalledWith("gemini");
    });

    // Enable write mode and verify warning banner appears
    useSettingsStore.setState({
      config: {
        ...useSettingsStore.getState().config!,
        mcp_allow_writes: true,
      } as any,
    });
    await waitFor(() => {
      expect(screen.getByText(/Write Mode Enabled/i)).toBeInTheDocument();
    });
  });

  it("displays port conflict error inline when last_error is reported", async () => {
    // @ts-ignore
    window.go.main.App.GetMCPStatus.mockResolvedValue({
      running: false,
      endpoint: "",
      port: 48321,
      allow_writes: false,
      cli_path: "mundus-cli",
      tool_count: 13,
      last_error: "listen tcp 127.0.0.1:48321: bind: address already in use",
    });

    render(<AdvancedSettings />);
    await waitFor(() => {
      expect(
        screen.getByText(/bind: address already in use/i),
      ).toBeInTheDocument();
    });
  });
});
