import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { AccountSettings } from "./AccountSettings";
import { useAccountStore } from "../../stores/accountStore";
import { useSettingsStore } from "../../stores/settingsStore";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: any, opts?: any) => {
      if (typeof defaultOrOpts === "string") return defaultOrOpts;
      if (defaultOrOpts && typeof defaultOrOpts === "object") {
        let out = defaultOrOpts.defaultValue || key;
        if (defaultOrOpts.handle) out = out.replace("{{handle}}", defaultOrOpts.handle);
        if (defaultOrOpts.provider) out = out.replace("{{provider}}", defaultOrOpts.provider);
        return out;
      }
      return key;
    },
  }),
}));

vi.mock("../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button data-testid={`help-${topicId}`}>Help</button>
  ),
}));

describe("AccountSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAccountStore.setState({
      session: null,
      isLoading: false,
      isSigningIn: false,
      linkingProvider: null,
      unlinkingProvider: null,
      isLinkingLegacy: false,
      error: null,
      fetchStatus: vi.fn().mockResolvedValue(null),
      signIn: vi.fn().mockResolvedValue(null),
      linkProvider: vi.fn().mockResolvedValue(null),
      cancelAuth: vi.fn().mockResolvedValue(undefined),
      unlinkProvider: vi.fn().mockResolvedValue(null),
      linkLegacyHandle: vi.fn().mockResolvedValue(undefined),
      signOut: vi.fn().mockResolvedValue(undefined),
    } as any);
    useSettingsStore.setState({
      config: {
        mundus_account_enabled: true,
      } as any,
    } as any);
  });

  it("renders PrivacyGate fallback when mundus_account is disabled", () => {
    useSettingsStore.setState({
      config: { mundus_account_enabled: false } as any,
    } as any);

    render(<AccountSettings />);
    expect(
      screen.getByText("Mundus Account is disabled in Privacy Settings"),
    ).toBeTruthy();
    expect(screen.queryByText("Sign in with Google")).toBeNull();
  });

  it("renders Google and GitLab sign-in CTAs when signed out", () => {
    render(<AccountSettings />);
    const googleBtn = screen.getByText("Sign in with Google");
    const gitlabBtn = screen.getByText("Sign in with GitLab");
    fireEvent.click(googleBtn);
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("google");
    fireEvent.click(gitlabBtn);
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("gitlab");
  });

  it("renders session, legacy handle link card, and linked providers when signed in", () => {
    useSettingsStore.setState({
      config: {
        mundus_account_enabled: true,
        social_token: "legacy-tok",
        social_handle: "old_hero",
      } as any,
    } as any);

    useAccountStore.setState({
      session: {
        user_id: "u-1",
        auth_user_id: "ba-1",
        handle: "new_hero",
        display_name: "New Hero",
        email: "hero@example.com",
        email_verified: true,
        image: "",
        auth_method: "better_auth",
        linked_providers: [
          { provider: "google", account_id: "g-1", scopes: ["email"], linked_at: "" },
        ],
      } as any,
    } as any);

    render(<AccountSettings />);
    expect(screen.getByText("@new_hero")).toBeTruthy();
    expect(screen.getByTestId("legacy-handle-link-card")).toBeTruthy();

    fireEvent.click(screen.getByText("Link @old_hero"));
    expect(useAccountStore.getState().linkLegacyHandle).toHaveBeenCalled();

    const unlinkBtn = screen.getByText("Unlink").closest("button")!;
    expect(unlinkBtn.disabled).toBe(true);

    const linkGitLabBtn = screen.getByText("Link GitLab");
    expect(linkGitLabBtn).toBeTruthy();

    // Since google provider only had ["email"] scope, Drive permission CTA renders
    expect(screen.getByText("Drive Backups: Permission Needed")).toBeTruthy();
    fireEvent.click(screen.getByText("Grant Drive Access"));
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith("google");
  });

  it("prompts to connect existing legacy Google Drive token when Google is not linked", () => {
    useSettingsStore.setState({
      config: {
        mundus_account_enabled: true,
        gdrive_token: '{"access_token":"legacy"}',
      } as any,
    } as any);

    useAccountStore.setState({
      session: {
        user_id: "u-2",
        auth_user_id: "ba-2",
        handle: "gl_hero",
        display_name: "GitLab Hero",
        email: "gl@example.com",
        email_verified: true,
        image: "",
        auth_method: "better_auth",
        linked_providers: [
          { provider: "gitlab", account_id: "gl-1", scopes: ["read_user"], linked_at: "" },
        ],
      } as any,
    } as any);

    render(<AccountSettings />);
    const banner = screen.getByTestId("legacy-gdrive-link-card");
    expect(banner).toBeTruthy();
    fireEvent.click(within(banner).getByText("Link Google"));
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith("google");
  });

  it("shows Cancel button during sign-in and provider linking", () => {
    useAccountStore.setState({ isSigningIn: true });
    const { rerender } = render(<AccountSettings />);

    fireEvent.click(screen.getByTestId("cancel-account-signin-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(1);

    useAccountStore.setState({
      isSigningIn: false,
      linkingProvider: "google",
      session: {
        user_id: "u-3",
        auth_user_id: "ba-3",
        handle: "cancel_hero",
        display_name: "Cancel Hero",
        email: "hero@example.com",
        email_verified: true,
        image: "",
        auth_method: "better_auth",
        linked_providers: [
          { provider: "gitlab", account_id: "gl-1", scopes: ["read_user"], linked_at: "" },
        ],
      } as any,
    });

    rerender(<AccountSettings />);
    fireEvent.click(screen.getByTestId("cancel-link-google-btn"));
    expect(useAccountStore.getState().cancelAuth).toHaveBeenCalledTimes(2);
  });
});
