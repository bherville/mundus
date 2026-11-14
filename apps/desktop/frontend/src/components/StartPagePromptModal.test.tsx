import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { StartPagePromptModal } from "./StartPagePromptModal";
import { useSettingsStore } from "../stores/settingsStore";
import "../i18n/config";

vi.mock("../stores/settingsStore");

describe("StartPagePromptModal", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    window.location.hash = "#/dashboard";
    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        default_start_page: "dashboard",
        has_seen_dashboard: false,
      },
      updateConfig: mockUpdateConfig,
    });
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <StartPagePromptModal isOpen={false} onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders when isOpen is true and displays start page options", () => {
    render(<StartPagePromptModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText("Choose Your Starting Page")).toBeInTheDocument();
    expect(screen.getByText("New Version")).toBeInTheDocument();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Recommended")).toBeInTheDocument();
    expect(screen.getByText("My Addons")).toBeInTheDocument();
    expect(screen.getByText("Classic")).toBeInTheDocument();
    expect(screen.getByText("Browse Catalog")).toBeInTheDocument();
  });

  it("allows selecting My Addons and saving starting page", async () => {
    const handleClose = vi.fn();
    render(<StartPagePromptModal isOpen={true} onClose={handleClose} />);

    // Click My Addons card
    const myAddonsTitle = screen.getByText("My Addons");
    fireEvent.click(myAddonsTitle);

    // Click Set Starting Page
    const saveBtn = screen.getByText("Set Starting Page");
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        default_start_page: "installed",
        has_seen_dashboard: true,
      });
      expect(window.location.hash).toBe("#/installed");
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  it("allows expanding and selecting secondary starting options", async () => {
    const handleClose = vi.fn();
    render(<StartPagePromptModal isOpen={true} onClose={handleClose} />);

    // Expand other views
    const toggleOtherBtn = screen.getByText("Show other starting views");
    fireEvent.click(toggleOtherBtn);

    expect(screen.getByText("Impact Analysis")).toBeInTheDocument();
    expect(screen.getByText("Profiles")).toBeInTheDocument();
    expect(screen.getByText("Backups")).toBeInTheDocument();

    // Select Impact Analysis
    fireEvent.click(screen.getByText("Impact Analysis"));

    // Save
    fireEvent.click(screen.getByText("Set Starting Page"));

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        default_start_page: "performance",
        has_seen_dashboard: true,
      });
      expect(window.location.hash).toBe("#/performance");
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("dismisses modal and records has_seen_dashboard when skip is clicked", async () => {
    const handleClose = vi.fn();
    render(<StartPagePromptModal isOpen={true} onClose={handleClose} />);

    const skipBtn = screen.getByText("Keep Current & Continue");
    fireEvent.click(skipBtn);

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        has_seen_dashboard: true,
      });
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("closes and saves has_seen_dashboard when close X button is clicked", async () => {
    const handleClose = vi.fn();
    render(<StartPagePromptModal isOpen={true} onClose={handleClose} />);

    const closeBtn = screen.getByLabelText("Close");
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith({
        has_seen_dashboard: true,
      });
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
