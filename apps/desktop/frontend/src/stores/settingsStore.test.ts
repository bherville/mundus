import { describe, it, expect, vi, beforeEach } from "vitest";
import { useSettingsStore } from "./settingsStore";
import { store } from "../../wailsjs/go/models";
import {
  GetSettings,
  SaveSettings,
  GetActiveContext,
} from "../../wailsjs/go/main/App";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetSettings: vi.fn(),
  SaveSettings: vi.fn(),
  SelectAddonDir: vi.fn(),
  SelectSavedVariablesDir: vi.fn(),
  SelectBackupDir: vi.fn(),
  AuthenticateGDrive: vi.fn(),
  GetActiveContext: vi.fn(),
  SetActiveContext: vi.fn(),
  AutoDetectContexts: vi.fn(),
  GetAvailableDrives: vi.fn(),
}));

describe("settingsStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: new store.Config({
        setup_complete: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
        },
        api_keys: {},
        suppressed_prompts: {},
      }),
      activeContextName: "Live",
      isLoading: false,
      error: null,
      sessionSuppressedPrompts: {},
    });
  });

  it("merges acknowledged_privacy_services and persists config via SaveSettings", async () => {
    (SaveSettings as any).mockResolvedValue(undefined);

    await useSettingsStore.getState().updateConfig({
      feedback_enabled: true,
      feedback_metadata_mode: "version_only",
      acknowledged_privacy_services: {
        share_shortener: true,
        app_updates: true,
        feedback: true,
      },
    });

    expect(SaveSettings).toHaveBeenCalledTimes(1);
    const savedArg = (SaveSettings as any).mock.calls[0][0];
    expect(savedArg.acknowledged_privacy_services).toEqual({
      share_shortener: true,
      app_updates: true,
      feedback: true,
    });
    expect(savedArg.feedback_enabled).toBe(true);
    expect(savedArg.feedback_metadata_mode).toBe("version_only");
    expect(useSettingsStore.getState().config?.acknowledged_privacy_services?.feedback).toBe(true);
    expect(useSettingsStore.getState().error).toBeNull();
  });

  it("propagates SaveSettings errors without overwriting in-memory config", async () => {
    (SaveSettings as any).mockRejectedValue(new Error("disk write failed"));

    await expect(
      useSettingsStore.getState().updateConfig({
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
          feedback: true,
        },
      }),
    ).rejects.toThrow("disk write failed");

    const state = useSettingsStore.getState();
    expect(state.error).toBe("disk write failed");
    expect(state.isLoading).toBe(false);
    expect(state.config?.acknowledged_privacy_services?.feedback).toBeUndefined();
  });

  it("fetches config when null before updateConfig and throws if still unavailable", async () => {
    useSettingsStore.setState({ config: null });
    (GetSettings as any).mockRejectedValue(new Error("store unavailable"));

    await expect(
      useSettingsStore.getState().updateConfig({ feedback_enabled: false }),
    ).rejects.toThrow("Settings could not be loaded.");

    expect(GetSettings).toHaveBeenCalledTimes(1);
    expect(SaveSettings).not.toHaveBeenCalled();
  });

  it("prevents stale fetchConfig responses from overwriting a newer save", async () => {
    let resolveFetch!: (val: store.Config) => void;
    (GetSettings as any).mockImplementation(
      () =>
        new Promise<store.Config>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    (GetActiveContext as any).mockResolvedValue("Live");
    (SaveSettings as any).mockResolvedValue(undefined);

    const fetchPromise = useSettingsStore.getState().fetchConfig();

    await useSettingsStore.getState().updateConfig({
      acknowledged_privacy_services: {
        share_shortener: true,
        app_updates: true,
        feedback: true,
      },
    });

    resolveFetch(
      new store.Config({
        setup_complete: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
        },
      }),
    );
    await fetchPromise;

    expect(useSettingsStore.getState().config?.acknowledged_privacy_services?.feedback).toBe(true);
  });
});
