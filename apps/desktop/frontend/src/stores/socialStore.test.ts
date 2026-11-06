import { describe, it, expect, vi, beforeEach } from "vitest";
import { useSocialStore } from "./socialStore";
import { useSettingsStore } from "./settingsStore";
import {
  GetSocialNotifications,
  GetSocialFriends,
  RegisterSocialProfile,
} from "../../wailsjs/go/main/App";
import { EventsOn, EventsOff } from "../../wailsjs/runtime/runtime";
import { toast } from "react-hot-toast";

vi.mock("../../wailsjs/go/main/App", () => ({
  GetSocialNotifications: vi.fn(),
  GetSocialFriends: vi.fn(),
  RegisterSocialProfile: vi.fn(),
  UpdateSocialProfile: vi.fn(),
  SearchSocialUsers: vi.fn(),
  SendSocialShare: vi.fn(),
  UpdateSocialNotificationStatus: vi.fn(),
  DeleteSocialNotification: vi.fn(),
  SendSocialFriendRequest: vi.fn(),
  RespondSocialFriendRequest: vi.fn(),
  RemoveSocialFriend: vi.fn(),
  BlockSocialUser: vi.fn(),
  UnblockSocialUser: vi.fn(),
}));

vi.mock("../../wailsjs/runtime/runtime", () => ({
  EventsOn: vi.fn(),
  EventsOff: vi.fn(),
  LogError: vi.fn(),
}));

vi.mock("react-hot-toast", () => ({
  toast: vi.fn(),
}));

describe("socialStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        social_token: "mock-token",
        privacy_services: {
          social_sharing: "enabled",
        },
      } as any,
    });
    useSocialStore.setState({
      notifications: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUsers: [],
    });
  });

  it("initSocialListener registers event listener and fetches data", () => {
    let capturedHandler: any = null;
    vi.mocked(EventsOn).mockImplementation((event: string, handler: any) => {
      if (event === "social-event") {
        capturedHandler = handler;
      }
      return () => {};
    });
    vi.mocked(GetSocialNotifications).mockResolvedValueOnce([
      { id: "notif-1", status: "unread" } as any,
    ]);
    vi.mocked(GetSocialFriends).mockResolvedValueOnce({
      friends: [],
      incoming_requests: [],
      outgoing_requests: [],
      blocked_users: [],
    } as any);

    const cleanup = useSocialStore.getState().initSocialListener();

    expect(EventsOn).toHaveBeenCalledWith("social-event", expect.any(Function));
    expect(GetSocialNotifications).toHaveBeenCalled();
    expect(GetSocialFriends).toHaveBeenCalled();

    // Verify handleSocialEvent for friend:request
    capturedHandler({
      type: "friend:request",
      sender: { handle: "bob" },
    });
    expect(toast).toHaveBeenCalledWith(
      expect.stringContaining("@bob sent you a friend request!"),
      expect.objectContaining({ icon: "👋" }),
    );

    // Verify handleSocialEvent for friend:accepted
    capturedHandler({
      type: "friend:accepted",
      sender: { handle: "bob" },
    });
    expect(toast).toHaveBeenCalledWith(
      expect.stringContaining("@bob accepted your friend request!"),
      expect.objectContaining({ icon: "🎉" }),
    );

    // Verify handleSocialEvent for share:received deduplicates
    capturedHandler({
      type: "share:received",
      notification: { id: "notif-new", sender_handle: "alice", kind: "addon" },
    });
    expect(toast).toHaveBeenCalledWith(
      expect.stringContaining("@alice shared an addon with you!"),
      expect.objectContaining({ icon: "🎁" }),
    );
    expect(useSocialStore.getState().notifications.length).toBe(1);

    // Sending same notification ID does not duplicate
    capturedHandler({
      type: "share:received",
      notification: { id: "notif-new", sender_handle: "alice", kind: "addon" },
    });
    expect(useSocialStore.getState().notifications.length).toBe(1);

    cleanup();
    expect(EventsOff).toHaveBeenCalledWith("social-event");
  });

  it("registerProfile fetches notifications and friends after successful registration", async () => {
    vi.mocked(RegisterSocialProfile).mockResolvedValueOnce({
      id: "u-1",
      handle: "alice",
    } as any);
    vi.mocked(GetSocialNotifications).mockResolvedValueOnce([]);
    vi.mocked(GetSocialFriends).mockResolvedValueOnce({
      friends: [],
      incoming_requests: [],
      outgoing_requests: [],
      blocked_users: [],
    } as any);

    await useSocialStore
      .getState()
      .registerProfile("alice", "Alice", "alice@example.com", "public");

    expect(RegisterSocialProfile).toHaveBeenCalledWith(
      "alice",
      "Alice",
      "alice@example.com",
      "public",
    );
    expect(GetSocialNotifications).toHaveBeenCalled();
    expect(GetSocialFriends).toHaveBeenCalled();
  });
});
