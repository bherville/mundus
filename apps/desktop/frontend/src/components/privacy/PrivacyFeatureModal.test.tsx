import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PrivacyFeatureModal } from "./PrivacyFeatureModal";
import { PRIVACY_SERVICES } from "../../privacy/registry";
import { useSettingsStore } from "../../stores/settingsStore";
import "../../i18n/config";

vi.mock("../../stores/settingsStore");

describe("PrivacyFeatureModal", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const socialService = PRIVACY_SERVICES.find((s) => s.id === "social_sharing")!;

  beforeEach(() => {
    vi.clearAllMocks();
    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
          addon_updates: true,
          remote_media: true,
        },
      },
      updateConfig: mockUpdateConfig,
    });
  });

  it("renders unacknowledged privacy services and saves preferences", async () => {
    const handleComplete = vi.fn();

    render(
      <PrivacyFeatureModal
        unacknowledgedServices={[socialService]}
        onComplete={handleComplete}
      />,
    );

    // Modal title & service title
    expect(
      screen.getByText("New Connected Features & Privacy Review"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enable In-App Social Sharing"),
    ).toBeInTheDocument();

    // Endpoints are displayed
    expect(
      screen.getByText("https://apps.bherville.com/mundus/api/*"),
    ).toBeInTheDocument();

    // Toggle switch off
    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBe(1);
    fireEvent.click(switches[0]);

    // Click Save Privacy Preferences
    const saveButton = screen.getByText("Save Privacy Preferences");
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          social_enabled: false,
          acknowledged_privacy_services: expect.objectContaining({
            social_sharing: true,
          }),
        }),
      );
      expect(handleComplete).toHaveBeenCalled();
    });
  });
});
