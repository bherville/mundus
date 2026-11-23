import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AdvancedMCPSettings } from "./AdvancedMCPSettings";
import { useSettingsStore } from "../../../stores/settingsStore";
import "../../../i18n/config";

describe("AdvancedMCPSettings", () => {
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

    useSettingsStore.setState({
      config: {
        mcp_http_enabled: true,
        mcp_http_port: 48321,
        mcp_http_token: "initial-token",
        mcp_allow_writes: false,
      } as any,
    });
  });

  it("renders MCP status, client setup tabs, and write-mode warning", async () => {
    render(<AdvancedMCPSettings />);

    expect(
      screen.getByRole("heading", { level: 2, name: "AI / MCP Integration" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Running on 127\.0\.0\.1:48321/i)).toBeInTheDocument();
    });
    expect(screen.getByText("13 tools exposed")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Gemini CLI"));
    await waitFor(() => {
      expect((window as any).go.main.App.GetMCPClientConfig).toHaveBeenCalledWith("gemini");
    });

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

    render(<AdvancedMCPSettings />);
    await waitFor(() => {
      expect(
        screen.getByText(/bind: address already in use/i),
      ).toBeInTheDocument();
    });
  });
});
