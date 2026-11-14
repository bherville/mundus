import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { BackupsView } from "./BackupsView";
import { useSettingsStore } from "../stores/settingsStore";
import { useBackupStore } from "../stores/backupStore";
import { useOnboardingStore } from "../onboarding/useOnboardingStore";
import "../i18n/config";

vi.mock("driver.js", () => {
  return {
    driver: vi.fn().mockReturnValue({
      drive: vi.fn(),
      destroy: vi.fn(),
    }),
  };
});

describe("BackupsView", () => {
  const mockFetchBackups = vi.fn();
  const mockCreateBackup = vi.fn().mockResolvedValue(undefined);
  const mockOpenBackupFolder = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    useSettingsStore.setState({
      config: {
        setup_complete: true,
        cloud_provider: "local",
        cloud_backup_prefix: "ESO_Backups",
        widget_layouts: {},
      } as any,
      updateConfig: vi.fn().mockResolvedValue(undefined),
    });

    useBackupStore.setState({
      backups: [
        {
          filename: "SavedVariables-2026-11-14.zip",
          created_at: 1731580800,
          size: 2048576,
        } as any,
      ],
      isLoading: false,
      isOperating: false,
      fetchBackups: mockFetchBackups,
      createBackup: mockCreateBackup,
      openBackupFolder: mockOpenBackupFolder,
    });
  });

  it("renders data management header and backup widgets", () => {
    render(<BackupsView />);

    expect(screen.getByText("Data Management")).toBeInTheDocument();
    expect(screen.getByText("Cloud Sync Provider")).toBeInTheDocument();
    expect(screen.getByText("Storage & Retention")).toBeInTheDocument();
    expect(screen.getByText("Filename")).toBeInTheDocument();
    expect(screen.getByText("SavedVariables-2026-11-14.zip")).toBeInTheDocument();
  });

  it("toggles widget customizer drawer when Customize button is clicked", () => {
    render(<BackupsView />);

    const customizeBtn = screen.getByText("Customize");
    fireEvent.click(customizeBtn);

    expect(screen.getByText("Customize Visible Widgets")).toBeInTheDocument();
  });

  it("triggers backups spotlight tour when Tour button is clicked", () => {
    const triggerSpy = vi.spyOn(useOnboardingStore.getState(), "triggerFlow");

    render(<BackupsView />);

    const tourBtn = screen.getByText("Tour");
    fireEvent.click(tourBtn);

    expect(triggerSpy).toHaveBeenCalledWith("backups_tour");
  });
});
