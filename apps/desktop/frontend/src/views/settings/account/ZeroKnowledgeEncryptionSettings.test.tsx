import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ZeroKnowledgeEncryptionSettings } from "./ZeroKnowledgeEncryptionSettings";
import { useSettingsStore } from "../../../stores/settingsStore";
import { useBackupStore } from "../../../stores/backupStore";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string) => defaultValue || _key,
  }),
}));

vi.mock("../../../components/help/HelpButton", () => ({
  HelpButton: ({ topicId }: { topicId: string }) => (
    <button type="button" data-testid={`help-${topicId}`}>
      Help
    </button>
  ),
}));

describe("ZeroKnowledgeEncryptionSettings", () => {
  const mockFetchConfig = vi.fn().mockResolvedValue(undefined);
  const mockSetupEncryption = vi
    .fn()
    .mockResolvedValue("mundus-key-v1:vaultkey");
  const mockDisableEncryption = vi.fn().mockResolvedValue(undefined);
  const mockUnlockEncryption = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        backup_encryption_enabled: false,
      } as any,
      fetchConfig: mockFetchConfig,
    });
    useBackupStore.setState({
      syncStatus: null,
      fetchSyncStatus: vi.fn().mockResolvedValue(null),
      setupEncryption: mockSetupEncryption,
      disableEncryption: mockDisableEncryption,
      unlockEncryption: mockUnlockEncryption,
    });
  });

  it("enables Zero-Knowledge Encryption and handles locked vault unlock", async () => {
    const { rerender } = render(<ZeroKnowledgeEncryptionSettings />);

    fireEvent.change(
      screen.getByPlaceholderText("Enter strong sync passphrase..."),
      { target: { value: "super-strong-passphrase" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /enable zero-knowledge encryption/i }),
    );

    await waitFor(() => {
      expect(mockSetupEncryption).toHaveBeenCalledWith(
        "super-strong-passphrase",
      );
    });

    useBackupStore.setState({
      syncStatus: {
        state: "encrypted_locked",
      } as any,
    });

    rerender(<ZeroKnowledgeEncryptionSettings />);
    fireEvent.change(
      screen.getByPlaceholderText("Enter Sync Passphrase or mundus-key-v1:..."),
      { target: { value: "mundus-key-v1:unlocksecret" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /unlock vault/i }));

    await waitFor(() => {
      expect(mockUnlockEncryption).toHaveBeenCalledWith(
        "mundus-key-v1:unlocksecret",
      );
    });
  });
});
