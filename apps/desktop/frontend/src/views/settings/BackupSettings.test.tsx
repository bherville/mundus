import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BackupSettings } from "./BackupSettings";
import { useAccountStore } from "../../stores/accountStore";
import { useSettingsStore } from "../../stores/settingsStore";

vi.mock("../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button data-testid={`help-${topicId}`}>Help</button>
  ),
}));

describe("BackupSettings Google Drive Account Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAccountStore.setState({
      session: null,
      isSigningIn: false,
      linkingProvider: null,
      signIn: vi.fn().mockResolvedValue(null),
      linkProvider: vi.fn().mockResolvedValue(null),
    } as any);
    useSettingsStore.setState({
      config: {
        cloud_provider: "gdrive",
        cloud_backup_prefix: "MundusBackups",
        mundus_account_enabled: true,
      } as any,
      updateConfig: vi.fn(),
      selectBackupDirectory: vi.fn(),
      authenticateGoogleDrive: vi.fn(),
    } as any);
  });

  it("shows connected via Mundus Account when Google is linked with drive.file scope", () => {
    useAccountStore.setState({
      session: {
        user_id: "u-1",
        email: "hero@gmail.com",
        linked_providers: [
          {
            provider: "google",
            account_id: "g-1",
            scopes: ["openid", "email", "https://www.googleapis.com/auth/drive.file"],
            has_drive_scope: true,
          },
        ],
      } as any,
    } as any);

    render(<BackupSettings />);
    expect(
      screen.getByText("Connected via Mundus Account (hero@gmail.com)"),
    ).toBeTruthy();
    expect(screen.getByText("Re-Authorize Google Drive")).toBeTruthy();
  });

  it("prompts GitLab-only user to link their Google account", () => {
    useAccountStore.setState({
      session: {
        user_id: "u-2",
        email: "hero@gitlab.example",
        linked_providers: [
          {
            provider: "gitlab",
            account_id: "gl-1",
            scopes: ["read_user"],
          },
        ],
      } as any,
    } as any);

    render(<BackupSettings />);
    const linkBtn = screen.getByText("Link Google Account");
    fireEvent.click(linkBtn);
    expect(useAccountStore.getState().linkProvider).toHaveBeenCalledWith(
      "google",
    );
  });

  it("prompts signed-out user to sign in with Google", () => {
    render(<BackupSettings />);
    const signInBtn = screen.getByText("Sign in with Google");
    fireEvent.click(signInBtn);
    expect(useAccountStore.getState().signIn).toHaveBeenCalledWith("google");
  });
});
