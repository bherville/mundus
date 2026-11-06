import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SocialOnboardingModal } from "./SocialOnboardingModal";
import { useSettingsStore } from "../../stores/settingsStore";
import { useSocialStore } from "../../stores/socialStore";
import "../../i18n/config";

vi.mock("../../stores/settingsStore");
vi.mock("../../stores/socialStore");

describe("SocialOnboardingModal", () => {
  const mockSetPromptSuppressed = vi.fn().mockResolvedValue(undefined);
  const mockSetSessionPromptSuppressed = vi.fn();
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);
  const mockRegisterProfile = vi.fn().mockResolvedValue({
    id: "user-1",
    handle: "dragonborn",
    display_name: "Dragonborn",
    email: "",
    privacy_mode: "public",
  });

  beforeEach(() => {
    vi.clearAllMocks();
    (useSettingsStore as any).mockReturnValue({
      config: {
        setup_complete: true,
        social_enabled: true,
        social_privacy_mode: "public",
      },
      fetchConfig: mockFetchConfig,
      setPromptSuppressed: mockSetPromptSuppressed,
      setSessionPromptSuppressed: mockSetSessionPromptSuppressed,
    });
    (useSocialStore as any).mockReturnValue({
      registerProfile: mockRegisterProfile,
    });
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <SocialOnboardingModal isOpen={false} onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("claims handle and registers profile", async () => {
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    expect(screen.getByText("Welcome to Mundus Social")).toBeInTheDocument();
    expect(
      screen.getByText("Choose your public @handle"),
    ).toBeInTheDocument();

    const handleInput = screen.getByPlaceholderText("e.g. dragonborn");
    fireEvent.change(handleInput, { target: { value: "dragonborn" } });

    const submitBtn = screen.getByText("Claim Handle & Join");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockRegisterProfile).toHaveBeenCalledWith(
        "dragonborn",
        "dragonborn",
        "",
        "public",
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("dismisses without registering and saves neverShowAgain if checked", async () => {
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    const checkbox = screen.getByLabelText(
      "Don't show this prompt again on startup",
    );
    fireEvent.click(checkbox);

    const skipBtn = screen.getByText("Skip for Now");
    fireEvent.click(skipBtn);

    await waitFor(() => {
      expect(mockSetSessionPromptSuppressed).toHaveBeenCalledWith(
        "social_onboarding",
        true,
      );
      expect(mockSetPromptSuppressed).toHaveBeenCalledWith(
        "social_onboarding",
        true,
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("suppresses prompt for current session when Skip for Now is clicked without neverShowAgain", async () => {
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    const skipBtn = screen.getByText("Skip for Now");
    fireEvent.click(skipBtn);

    await waitFor(() => {
      expect(mockSetSessionPromptSuppressed).toHaveBeenCalledWith(
        "social_onboarding",
        true,
      );
      expect(mockSetPromptSuppressed).not.toHaveBeenCalled();
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
