import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PrivacyControls, PrivacyValues } from "./PrivacyControls";
import { PRIVACY_SERVICES } from "../../privacy/registry";
import { useSettingsStore } from "../../stores/settingsStore";
import { useSocialStore } from "../../stores/socialStore";
import "../../i18n/config";

describe("PrivacyControls", () => {
  const initialValues: PrivacyValues = {
    share_shortener_enabled: true,
    auto_check_updates: true,
    auto_check_addon_updates: true,
    load_remote_media: true,
    weekly_vendors_enabled: true,
    feedback_enabled: true,
    feedback_metadata_mode: "standard",
    social_enabled: true,
    social_privacy_mode: "public",
    mundus_account_enabled: true,
  };

  it("renders all privacy sections and disclosure cards", () => {
    render(
      <PrivacyControls
        variant="settings"
        values={initialValues}
        onChange={vi.fn()}
      />,
    );

    // Section headings & items
    expect(screen.getByText("Sharing & Link Privacy")).toBeInTheDocument();
    expect(
      screen.getByText("Use URL Shortener for Shared Links"),
    ).toBeInTheDocument();

    expect(screen.getByText("Network & Updates")).toBeInTheDocument();
    expect(
      screen.getByText("Automatically Check for Application Updates"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Automatically Check for Addon Updates"),
    ).toBeInTheDocument();

    expect(screen.getByText("Media & Content")).toBeInTheDocument();
    expect(screen.getByText("Load Remote Addon Media")).toBeInTheDocument();

    expect(
      screen.getByText("Social Sharing & In-App Discovery"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enable In-App Social Sharing"),
    ).toBeInTheDocument();

    // Disclosure cards
    expect(screen.getByText("Privacy & Data Disclosure")).toBeInTheDocument();
    expect(
      screen.getByText("100% Local Companion Storage"),
    ).toBeInTheDocument();
    expect(screen.getByText("Zero Telemetry Guarantee")).toBeInTheDocument();
  });

  it("calls onChange when toggling switches in controlled mode", () => {
    const handleChange = vi.fn();
    render(
      <PrivacyControls
        variant="wizard"
        values={initialValues}
        onChange={handleChange}
      />,
    );

    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBe(8);

    // Toggle shortener
    fireEvent.click(switches[0]);
    expect(handleChange).toHaveBeenCalledWith("share_shortener_enabled", false);

    // Toggle app updates
    fireEvent.click(switches[1]);
    expect(handleChange).toHaveBeenCalledWith("auto_check_updates", false);

    // Toggle addon updates
    fireEvent.click(switches[2]);
    expect(handleChange).toHaveBeenCalledWith(
      "auto_check_addon_updates",
      false,
    );

    // Toggle weekly vendors
    fireEvent.click(switches[3]);
    expect(handleChange).toHaveBeenCalledWith("weekly_vendors_enabled", false);

    // Toggle feedback
    fireEvent.click(switches[4]);
    expect(handleChange).toHaveBeenCalledWith("feedback_enabled", false);

    // Toggle remote media
    fireEvent.click(switches[5]);
    expect(handleChange).toHaveBeenCalledWith("load_remote_media", false);

    // Toggle social
    fireEvent.click(switches[6]);
    expect(handleChange).toHaveBeenCalledWith("social_enabled", false);

    // Toggle mundus account
    fireEvent.click(switches[7]);
    expect(handleChange).toHaveBeenCalledWith("mundus_account_enabled", false);
  });

  it("renders properly with disabled states", () => {
    const customValues: PrivacyValues = {
      share_shortener_enabled: false,
      auto_check_updates: false,
      auto_check_addon_updates: false,
      load_remote_media: false,
      weekly_vendors_enabled: false,
      feedback_enabled: false,
      feedback_metadata_mode: "none",
      social_enabled: false,
      social_privacy_mode: "private",
      mundus_account_enabled: false,
    };

    render(
      <PrivacyControls
        variant="settings"
        values={customValues}
        onChange={vi.fn()}
      />,
    );

    const switches = screen.getAllByRole("switch");
    switches.forEach((sw) => {
      expect(sw).toHaveAttribute("aria-checked", "false");
    });

    const selects = screen.getAllByRole("combobox");
    expect(selects).toHaveLength(3);
    selects.forEach((select) => expect(select).toBeDisabled());
  });

  it("automatically renders an opt-out switch and endpoint disclosures for every service in PRIVACY_SERVICES", () => {
    const handleChange = vi.fn();
    render(
      <PrivacyControls
        variant="settings"
        values={initialValues}
        onChange={handleChange}
      />,
    );

    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBe(PRIVACY_SERVICES.length);

    PRIVACY_SERVICES.forEach((service, index) => {
      // Every governed endpoint must be disclosed in the UI
      service.endpoints.forEach((ep) => {
        expect(screen.getByText(ep)).toBeInTheDocument();
      });

      // Clicking the service's switch must toggle its configKey
      fireEvent.click(switches[index]);
      expect(handleChange).toHaveBeenCalledWith(service.configKey, false);
    });
  });

  it("renders claim and recover buttons when social profile does not exist", () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        social_enabled: true,
        social_handle: "",
      } as any,
    });
    const requestOnboardingMock = vi.fn();
    useSocialStore.setState({
      requestOnboarding: requestOnboardingMock,
    });

    render(<PrivacyControls variant="settings" />);

    expect(
      screen.getByText("Social Profile & Account Recovery"),
    ).toBeInTheDocument();

    const claimBtn = screen.getByText("Claim @Handle");
    const recoverBtn = screen.getByText("Recover Account");

    fireEvent.click(claimBtn);
    expect(requestOnboardingMock).toHaveBeenCalledTimes(1);

    fireEvent.click(recoverBtn);
    expect(requestOnboardingMock).toHaveBeenCalledTimes(2);
  });

  it("renders social profile editor with recovery key and email verification controls", async () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        social_enabled: true,
        social_handle: "dragonborn",
        social_display_name: "The Dragonborn",
        social_email: "dragonborn@tamriel.org",
        social_email_verified: false,
      } as any,
    });

    const exportRecoveryKeyMock = vi
      .fn()
      .mockResolvedValue("mundus-key-v1:testtoken12345");
    const requestEmailVerificationMock = vi.fn().mockResolvedValue(undefined);
    const confirmEmailVerificationMock = vi.fn().mockResolvedValue(undefined);
    const refreshProfileMock = vi.fn().mockResolvedValue(null);

    useSocialStore.setState({
      blockedUsers: [],
      fetchFriends: vi.fn(),
      exportRecoveryKey: exportRecoveryKeyMock,
      requestEmailVerification: requestEmailVerificationMock,
      confirmEmailVerification: confirmEmailVerificationMock,
      refreshProfile: refreshProfileMock,
    });

    render(<PrivacyControls variant="settings" />);

    expect(screen.getByDisplayValue("@dragonborn")).toBeInTheDocument();
    expect(screen.getByDisplayValue("The Dragonborn")).toBeInTheDocument();

    // Unverified badge and Resend Verification Email button are present
    expect(screen.getByText("Unverified")).toBeInTheDocument();
    const resendEmailBtn = screen.getByText("Resend Verification Email");
    expect(resendEmailBtn).toBeInTheDocument();

    fireEvent.click(resendEmailBtn);
    await waitFor(() => {
      expect(requestEmailVerificationMock).toHaveBeenCalled();
      expect(screen.getByPlaceholderText("123456")).toBeInTheDocument();
      expect(screen.getByText(/Resend in \d+s/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText("123456"), {
      target: { value: "112233" },
    });
    fireEvent.click(screen.getByText("Confirm"));

    await waitFor(() => {
      expect(confirmEmailVerificationMock).toHaveBeenCalledWith("112233");
    });

    // Recovery key export
    const exportKeyBtn = screen.getByText("Export Key");
    fireEvent.click(exportKeyBtn);

    await waitFor(() => {
      expect(exportRecoveryKeyMock).toHaveBeenCalled();
      expect(
        screen.getByText("mundus-key-v1:testtoken12345"),
      ).toBeInTheDocument();
    });
  });

  it("automatically opens OTP verification input when saving profile with a new email address", async () => {
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        social_enabled: true,
        social_handle: "dragonborn",
        social_display_name: "The Dragonborn",
        social_email: "",
        social_email_verified: false,
      } as any,
    });

    const updateProfileMock = vi.fn().mockResolvedValue({
      handle: "dragonborn",
      display_name: "The Dragonborn",
      email: "newdragonborn@tamriel.org",
      email_verified: false,
    });

    useSocialStore.setState({
      blockedUsers: [],
      fetchFriends: vi.fn(),
      updateProfile: updateProfileMock,
      exportRecoveryKey: vi.fn(),
      requestEmailVerification: vi.fn(),
      confirmEmailVerification: vi.fn(),
      refreshProfile: vi.fn(),
    });

    render(<PrivacyControls variant="settings" />);

    const emailInput = screen.getByPlaceholderText(
      "e.g. dragonborn@tamriel.org",
    );
    fireEvent.change(emailInput, {
      target: { value: "newdragonborn@tamriel.org" },
    });

    const saveBtn = screen.getByRole("button", { name: /save profile/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledWith(
        "dragonborn",
        "The Dragonborn",
        "newdragonborn@tamriel.org",
        "public",
        "public",
        "public",
      );
      expect(screen.getByPlaceholderText("123456")).toBeInTheDocument();
      expect(
        screen.getByText(/Enter the 6-digit code sent to/i),
      ).toBeInTheDocument();
    });
  });
});
