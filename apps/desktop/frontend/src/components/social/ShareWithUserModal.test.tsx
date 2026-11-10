import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ShareWithUserModal } from "./ShareWithUserModal";
import { useSocialStore } from "../../stores/socialStore";
import { useSettingsStore } from "../../stores/settingsStore";

vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../../../wailsjs/go/main/App", () => ({
  GetAddonShareLinks: vi.fn().mockResolvedValue({ web: "https://mundus.app/a/123" }),
  GetInstalledShareLinks: vi.fn().mockResolvedValue({ web: "https://mundus.app/list/xyz" }),
}));

describe("ShareWithUserModal", () => {
  const mockClose = vi.fn();
  const mockSearch = vi.fn();
  const mockSend = vi.fn();
  const mockRegister = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing when shareModalTarget is null", () => {
    useSocialStore.setState({
      shareModalTarget: null,
      closeShareModal: mockClose,
      searchUsers: mockSearch,
      sendShare: mockSend,
      registerProfile: mockRegister,
      friends: [],
    });

    const { container } = render(<ShareWithUserModal />);
    expect(container.firstChild).toBeNull();
  });

  it("prompts user to claim handle if no profile exists", async () => {
    useSettingsStore.setState({
      config: {
        social_handle: "",
        social_token: "",
      } as any,
      fetchConfig: vi.fn(),
    });

    useSocialStore.setState({
      shareModalTarget: {
        kind: "addon",
        addonId: "123",
        addonName: "AlphaGear",
      },
      closeShareModal: mockClose,
      searchUsers: mockSearch,
      sendShare: mockSend,
      registerProfile: mockRegister,
      friends: [],
    });

    render(<ShareWithUserModal />);

    expect(screen.getByText("Share with User")).toBeInTheDocument();
    expect(screen.getByText("Claim your @handle to start sharing")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("e.g. dragonborn")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("e.g. dragonborn"), {
      target: { value: "hero" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Claim & Continue/i }));

    expect(mockRegister).toHaveBeenCalledWith(
      "hero", "hero", "", "public", "public", "public",
    );
  });

  it("allows searching for users and sending share when profile exists", async () => {
    useSettingsStore.setState({
      config: {
        social_handle: "dragonborn",
        social_token: "secret-token",
      } as any,
      fetchConfig: vi.fn(),
    });

    mockSearch.mockResolvedValue([
      {
        id: "target-user-id",
        handle: "recipient",
        display_name: "Recipient User",
        privacy_mode: "public",
      },
    ]);

    useSocialStore.setState({
      shareModalTarget: {
        kind: "addon",
        addonId: "456",
        addonName: "MasterMerchant",
      },
      closeShareModal: mockClose,
      searchUsers: mockSearch,
      sendShare: mockSend,
      registerProfile: mockRegister,
      friends: [],
    });

    render(<ShareWithUserModal />);

    expect(screen.getByText("Share with User")).toBeInTheDocument();
    expect(screen.getByText("Sharing MasterMerchant")).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(
      "Search by @handle, email, or user ID...",
    );
    fireEvent.change(searchInput, { target: { value: "recip" } });

    await waitFor(() => {
      expect(mockSearch).toHaveBeenCalledWith("recip");
    });

    await waitFor(() => {
      expect(screen.getByText("@recipient")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("@recipient"));

    const noteInput = screen.getByPlaceholderText("e.g. Try this UI pack out!");
    fireEvent.change(noteInput, { target: { value: "Check this out!" } });

    const sendButton = screen.getByRole("button", { name: /Send Share/i });
    fireEvent.click(sendButton);

    expect(mockSend).toHaveBeenCalledWith(
      "target-user-id",
      "addon",
      "456",
      [],
      "Check this out!",
    );
  });
});
