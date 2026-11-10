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
  const mockRequestRecovery = vi.fn().mockResolvedValue(undefined);
  const mockVerifyRecovery = vi.fn().mockResolvedValue({
    id: "user-1",
    handle: "dragonborn",
    display_name: "Dragonborn",
    email: "dragonborn@tamriel.org",
    privacy_mode: "public",
  });
  const mockImportRecoveryKey = vi.fn().mockResolvedValue({
    id: "user-1",
    handle: "dragonborn",
    display_name: "Dragonborn",
    email: "",
    privacy_mode: "public",
  });
  const mockExportRecoveryKey = vi.fn().mockResolvedValue(null);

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
      requestRecovery: mockRequestRecovery,
      verifyRecovery: mockVerifyRecovery,
      importRecoveryKey: mockImportRecoveryKey,
      exportRecoveryKey: mockExportRecoveryKey,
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
    expect(screen.getByText("Choose your public @handle")).toBeInTheDocument();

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
        "public",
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

  it("switches to recover mode and requests email code", async () => {
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    // Switch to "Recover Existing Account"
    const recoverTab = screen.getByText("Recover Existing Account");
    fireEvent.click(recoverTab);

    expect(screen.getByText("Email Recovery Code")).toBeInTheDocument();

    const input = screen.getByPlaceholderText(
      "e.g. @dragonborn or dragonborn@tamriel.org",
    );
    fireEvent.change(input, { target: { value: "dragonborn" } });

    const sendBtn = screen.getByText("Send Code");
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(mockRequestRecovery).toHaveBeenCalledWith("dragonborn");
      expect(screen.getByText("Resend Code")).toBeInTheDocument();
    });

    const codeInput = screen.getByPlaceholderText("123456");
    fireEvent.change(codeInput, { target: { value: "654321" } });

    const verifyBtn = screen.getByText("Recover Account");
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(mockVerifyRecovery).toHaveBeenCalledWith("dragonborn", "654321");
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("recovers account using portable recovery key", async () => {
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    // Switch to recover mode
    fireEvent.click(screen.getByText("Recover Existing Account"));

    // Switch to Recovery Key method
    const keyTab = screen.getByText("Recovery Key");
    fireEvent.click(keyTab);

    expect(
      screen.getByPlaceholderText("mundus-key-v1:..."),
    ).toBeInTheDocument();

    const keyInput = screen.getByPlaceholderText("mundus-key-v1:...");
    fireEvent.change(keyInput, {
      target: { value: "mundus-key-v1:abcdef1234567890abcdef1234567890" },
    });

    const restoreBtn = screen.getByText("Restore Account");
    fireEvent.click(restoreBtn);

    await waitFor(() => {
      expect(mockImportRecoveryKey).toHaveBeenCalledWith(
        "mundus-key-v1:abcdef1234567890abcdef1234567890",
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("displays portable recovery key after successful claim", async () => {
    mockExportRecoveryKey.mockResolvedValue(
      "mundus-key-v1:testtoken1234567890",
    );
    const handleClose = vi.fn();

    render(<SocialOnboardingModal isOpen={true} onClose={handleClose} />);

    const handleInput = screen.getByPlaceholderText("e.g. dragonborn");
    fireEvent.change(handleInput, { target: { value: "dragonborn" } });

    const submitBtn = screen.getByText("Claim Handle & Join");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText("Account Created & Handle Claimed!"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("mundus-key-v1:testtoken1234567890"),
      ).toBeInTheDocument();
    });

    const doneBtn = screen.getByText("Done");
    fireEvent.click(doneBtn);

    expect(handleClose).toHaveBeenCalled();
  });
});
