import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SocialInboxDrawer } from "./SocialInboxDrawer";
import { useSocialStore } from "../../stores/socialStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAddonStore } from "../../stores/addonStore";

vi.mock("../../../wailsjs/go/main/App", () => ({
  PreviewSharedAddons: vi.fn().mockResolvedValue([
    {
      metadata: {
        id: "123",
        name: "Inventory Grid View",
        author: "AwesomeDev",
        version: "2.1.0",
        category: "Inventory",
        description: "Replaces the inventory list with a modern grid view.",
      },
      status: "Available",
    },
  ]),
}));

vi.mock("react-hot-toast", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

describe("SocialInboxDrawer", () => {
  const mockSetInboxOpen = vi.fn();
  const mockMarkStatus = vi.fn();
  const mockDeleteNotification = vi.fn();
  const mockRespondFriend = vi.fn();
  const mockRemoveFriend = vi.fn();
  const mockBlockUser = vi.fn();
  const mockUnblockUser = vi.fn();
  const mockSendFriendRequest = vi.fn();
  const mockSearchUsers = vi.fn();
  const mockOpenShareLink = vi.fn();
  const mockFetchNotifications = vi.fn();
  const mockFetchFriends = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAddonStore.setState({
      openShareLink: mockOpenShareLink,
    });
    useSocialStore.setState({
      fetchNotifications: mockFetchNotifications,
      fetchFriends: mockFetchFriends,
    });
  });

  it("renders nothing when isInboxOpen is false", () => {
    useSocialStore.setState({
      isInboxOpen: false,
      notifications: [],
    });

    const { container } = render(<SocialInboxDrawer />);
    expect(container.firstChild).toBeNull();
  });

  it("renders notifications and unread badge in inbox tab", async () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [
        {
          id: "notif-1",
          sender_id: "user-1",
          sender_handle: "alice",
          sender_display_name: "Alice",
          recipient_id: "me",
          kind: "addon",
          addon_id: "123",
          addon_ids: [],
          message: "Try this addon!",
          status: "unread",
          created_at: Date.now(),
          expires_at: Date.now() + 86400000,
        },
      ],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
      markNotificationStatus: mockMarkStatus,
      deleteNotification: mockDeleteNotification,
    });

    render(<SocialInboxDrawer />);

    expect(screen.getByRole("heading", { name: "Inbox", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("1 new")).toBeInTheDocument();
    expect(screen.getByText("@alice")).toBeInTheDocument();
    expect(screen.getByText('"Try this addon!"')).toBeInTheDocument();
    expect(screen.getByText("Inspect & Install")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Inspect & Install"));
    expect(mockMarkStatus).toHaveBeenCalledWith("notif-1", "read");
    await waitFor(() => {
      expect(mockOpenShareLink).toHaveBeenCalledWith("mundus://install/123");
    });
  });

  it("switches to friends tab and displays friend list", () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [
        {
          id: "f-1",
          handle: "bob",
          display_name: "Bob Builder",
          privacy_mode: "public",
          is_friend: true,
        },
      ],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
      respondFriendRequest: mockRespondFriend,
      removeFriend: mockRemoveFriend,
      blockUser: mockBlockUser,
      unblockUser: mockUnblockUser,
      sendFriendRequest: mockSendFriendRequest,
      searchUsers: mockSearchUsers,
    });

    render(<SocialInboxDrawer />);

    const friendsTabButton = screen.getByRole("button", { name: /Friends/i });
    fireEvent.click(friendsTabButton);

    expect(screen.getByText("Bob Builder")).toBeInTheDocument();
    expect(screen.getByText("@bob")).toBeInTheDocument();
  });

  it("closes when clicking outside the slide-out panel on the backdrop", () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
    });

    render(<SocialInboxDrawer />);

    const backdrop = screen.getByTestId("social-inbox-backdrop");
    fireEvent.click(backdrop);

    expect(mockSetInboxOpen).toHaveBeenCalledWith(false);
  });

  it("does not close when clicking inside the slide-out panel", () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
    });

    render(<SocialInboxDrawer />);

    const panelHeader = screen.getByRole("heading", { name: "Inbox", level: 2 });
    fireEvent.click(panelHeader);

    expect(mockSetInboxOpen).not.toHaveBeenCalled();
  });

  it("handles accepting a friend request with feedback", async () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [
        {
          user_id: "req-1",
          handle: "charlie",
          display_name: "Charlie Brown",
          created_at: Date.now(),
        },
      ],
      outgoingRequests: [],
      blockedUsers: [],
      respondFriendRequest: mockRespondFriend.mockResolvedValueOnce(undefined),
    });

    render(<SocialInboxDrawer />);

    const friendsTabButton = screen.getByRole("button", { name: /Friends/i });
    fireEvent.click(friendsTabButton);

    expect(screen.getByText("Charlie Brown")).toBeInTheDocument();
    expect(screen.getByText("@charlie")).toBeInTheDocument();

    const acceptButton = screen.getByRole("button", { name: /Accept/i });
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(mockRespondFriend).toHaveBeenCalledWith("req-1", true);
    });
  });

  it("shows blocked users navigation banner in Inbox tab when blocked users exist", () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [
        {
          id: "blocked-1",
          handle: "badguy",
          display_name: "Bad Guy",
          privacy_mode: "public",
          is_friend: false,
        },
      ],
    });

    render(<SocialInboxDrawer />);

    expect(screen.getByText(/1 blocked user/i)).toBeInTheDocument();
    expect(screen.getByText(/Manage in Friends tab/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Manage in Friends tab/i));
    expect(screen.getByText("Bad Guy")).toBeInTheDocument();
  });

  it("shows pending sent friend requests with a cancel action", async () => {
    mockRemoveFriend.mockResolvedValueOnce(undefined);
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [
        {
          user_id: "out-1",
          handle: "theghostlygoddess",
          display_name: "Ghostly",
          created_at: Date.now(),
        },
      ],
      blockedUsers: [],
      removeFriend: mockRemoveFriend,
    });

    render(<SocialInboxDrawer />);
    fireEvent.click(screen.getByRole("button", { name: /Friends/i }));

    const section = screen.getByTestId("pending-sent-requests");
    expect(section).toHaveTextContent("Pending Sent Requests (1)");
    expect(section).toHaveTextContent("@theghostlygoddess");
    expect(section).toHaveTextContent("Pending");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(mockRemoveFriend).toHaveBeenCalledWith("out-1");
    });
  });

  it("shows numbered badges on the Inbox and Friends tabs and the header", () => {
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [
        {
          id: "n1",
          sender_id: "u1",
          sender_handle: "alice",
          kind: "addon",
          addon_id: "1",
          status: "unread",
          created_at: Date.now(),
          expires_at: Date.now() + 1000,
        } as any,
        {
          id: "n2",
          sender_id: "u2",
          sender_handle: "bob",
          kind: "addon",
          addon_id: "2",
          status: "unread",
          created_at: Date.now(),
          expires_at: Date.now() + 1000,
        } as any,
      ],
      friends: [],
      incomingRequests: [
        { user_id: "r1", handle: "c", display_name: "C", created_at: 1 },
      ],
      outgoingRequests: [],
      blockedUsers: [],
    });

    render(<SocialInboxDrawer />);

    expect(screen.getByTestId("inbox-tab-badge")).toHaveTextContent("2");
    expect(screen.getByTestId("friends-tab-badge")).toHaveTextContent("1");
    expect(screen.getByTestId("inbox-header-badge")).toHaveTextContent("3 new");
  });

  it("shows a persistent profile-reset notice that can be claimed or dismissed", () => {
    const mockRequestOnboarding = vi.fn();
    const mockDismiss = vi.fn().mockResolvedValue(undefined);
    useSettingsStore.setState({
      config: { social_profile_reset_notice: true } as any,
    });
    useSocialStore.setState({
      isInboxOpen: true,
      setInboxOpen: mockSetInboxOpen,
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
      requestOnboarding: mockRequestOnboarding,
      dismissProfileResetNotice: mockDismiss,
    });

    render(<SocialInboxDrawer />);

    const notice = screen.getByTestId("profile-reset-notice");
    expect(notice).toHaveTextContent(
      "Your social profile was reset or removed. Please claim a new @handle.",
    );
    expect(screen.getByTestId("inbox-tab-badge")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "Claim New @Handle" }));
    expect(mockRequestOnboarding).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(mockDismiss).toHaveBeenCalled();

    useSettingsStore.setState({ config: null });
  });
});
