import { create } from "zustand";
import { social } from "../../wailsjs/go/models";
import {
  RegisterSocialProfile,
  UpdateSocialProfile,
  SearchSocialUsers,
  SendSocialShare,
  GetSocialNotifications,
  UpdateSocialNotificationStatus,
  DeleteSocialNotification,
  GetSocialFriends,
  SendSocialFriendRequest,
  RespondSocialFriendRequest,
  RemoveSocialFriend,
  BlockSocialUser,
  UnblockSocialUser,
} from "../../wailsjs/go/main/App";
import { EventsOn, EventsOff, LogError } from "../../wailsjs/runtime/runtime";
import { toast } from "react-hot-toast";
import { useSettingsStore } from "./settingsStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";

export interface ShareTarget {
  kind: "addon" | "list";
  addonId?: string;
  addonName?: string;
  addonIds?: string[];
  listTitle?: string;
}

interface SocialState {
  notifications: social.SocialNotification[];
  friends: social.UserSearchResult[];
  incomingRequests: social.FriendRequest[];
  outgoingRequests: social.FriendRequest[];
  blockedUsers: social.UserSearchResult[];
  isLoading: boolean;
  isInboxOpen: boolean;
  shareModalTarget: ShareTarget | null;

  // Actions
  setInboxOpen: (open: boolean) => void;
  openShareModal: (target: ShareTarget) => void;
  closeShareModal: () => void;
  initSocialListener: () => () => void;
  fetchNotifications: () => Promise<void>;
  fetchFriends: () => Promise<void>;
  registerProfile: (
    handle: string,
    displayName: string,
    email: string,
    privacyMode: string,
  ) => Promise<social.UserProfile>;
  updateProfile: (
    handle: string,
    displayName: string,
    email: string,
    privacyMode: string,
  ) => Promise<social.UserProfile>;
  searchUsers: (query: string) => Promise<social.UserSearchResult[]>;
  sendShare: (
    recipientId: string,
    kind: string,
    addonId: string,
    addonIds: string[],
    message: string,
  ) => Promise<social.SocialNotification>;
  markNotificationStatus: (id: string, status: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  sendFriendRequest: (targetUserId: string) => Promise<void>;
  respondFriendRequest: (requesterId: string, accept: boolean) => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  blockUser: (targetUserId: string) => Promise<void>;
  unblockUser: (targetUserId: string) => Promise<void>;
}

export const useSocialStore = create<SocialState>((set, get) => ({
  notifications: [],
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  blockedUsers: [],
  isLoading: false,
  isInboxOpen: false,
  shareModalTarget: null,

  setInboxOpen: (open: boolean) => set({ isInboxOpen: open }),
  openShareModal: (target: ShareTarget) => set({ shareModalTarget: target }),
  closeShareModal: () => set({ shareModalTarget: null }),

  initSocialListener: () => {
    const config = useSettingsStore.getState().config;
    if (
      !isPrivacyServiceEnabled(config, "social_sharing") ||
      !config?.social_token
    ) {
      return () => {};
    }

    get().fetchNotifications();
    get().fetchFriends();

    // Background safety fallback polling (120s) in case socket reconnects during network sleep
    const intervalId = setInterval(() => {
      get().fetchNotifications();
      get().fetchFriends();
    }, 120000);

    const seenEventIds = new Set<string>();

    const handleSocialEvent = (event: any) => {
      if (event.id && seenEventIds.has(event.id)) {
        return;
      }
      if (event.id) {
        seenEventIds.add(event.id);
      }

      if (event.type === "share:received" && event.notification) {
        set((state) => {
          const exists = state.notifications.some(
            (n) => n.id === event.notification.id,
          );
          if (exists) return state;
          return {
            notifications: [event.notification, ...state.notifications],
          };
        });
        const countText =
          event.notification.kind === "list" && event.notification.addon_ids
            ? `${event.notification.addon_ids.length} addons`
            : "an addon";
        toast(
          `@${event.notification.sender_handle} shared ${countText} with you!`,
          {
            icon: "🎁",
            duration: 5000,
          },
        );
      } else if (event.type === "friend:request") {
        get().fetchFriends();
        const senderText = event.sender?.handle
          ? `@${event.sender.handle}`
          : "Someone";
        toast(`${senderText} sent you a friend request!`, {
          icon: "👋",
          duration: 5000,
        });
      } else if (event.type === "friend:accepted") {
        get().fetchFriends();
        const senderText = event.sender?.handle
          ? `@${event.sender.handle}`
          : "Someone";
        toast(`${senderText} accepted your friend request!`, {
          icon: "🎉",
          duration: 5000,
        });
      } else if (event.type === "account:deleted") {
        seenEventIds.clear();
        set({
          notifications: [],
          friends: [],
          incomingRequests: [],
          outgoingRequests: [],
          blockedUsers: [],
        });
        useSettingsStore.getState().setSessionPromptSuppressed("social_onboarding", false);
        useSettingsStore.getState().fetchConfig();
        toast("Your social profile was reset or removed. Please claim a new @handle.", {
          icon: "ℹ️",
          duration: 6000,
        });
      }
    };

    EventsOn("social-event", handleSocialEvent);
    return () => {
      clearInterval(intervalId);
      EventsOff("social-event");
    };
  },

  fetchNotifications: async () => {
    const config = useSettingsStore.getState().config;
    if (
      !isPrivacyServiceEnabled(config, "social_sharing") ||
      !config?.social_token
    ) {
      set({ notifications: [] });
      return;
    }
    try {
      const prevIds = new Set(get().notifications.map((n) => n.id));
      const notifications = await GetSocialNotifications();
      const list = notifications || [];
      // If we had existing notifications, notify user of newly arrived unread items
      if (prevIds.size > 0) {
        for (const notif of list) {
          if (!prevIds.has(notif.id) && notif.status === "unread") {
            const countText =
              notif.kind === "list" && notif.addon_ids
                ? `${notif.addon_ids.length} addons`
                : "an addon";
            toast(`@${notif.sender_handle} shared ${countText} with you!`, {
              icon: "🎁",
              duration: 5000,
            });
          }
        }
      }
      set({ notifications: list });
    } catch (err: any) {
      LogError(`Failed to fetch social notifications: ${err}`);
    }
  },

  fetchFriends: async () => {
    const config = useSettingsStore.getState().config;
    if (
      !isPrivacyServiceEnabled(config, "social_sharing") ||
      !config?.social_token
    ) {
      set({
        friends: [],
        incomingRequests: [],
        outgoingRequests: [],
        blockedUsers: [],
      });
      return;
    }
    try {
      const prevReqIds = new Set(
        get().incomingRequests.map((r) => r.user_id),
      );
      const overview = await GetSocialFriends();
      if (overview) {
        const incoming = overview.incoming_requests || [];
        if (prevReqIds.size > 0) {
          for (const req of incoming) {
            if (!prevReqIds.has(req.user_id)) {
              toast(`@${req.handle} sent you a friend request!`, {
                icon: "👋",
                duration: 5000,
              });
            }
          }
        }
        set({
          friends: overview.friends || [],
          incomingRequests: incoming,
          outgoingRequests: overview.outgoing_requests || [],
          blockedUsers: overview.blocked_users || [],
        });
      }
    } catch (err: any) {
      LogError(`Failed to fetch friends overview: ${err}`);
    }
  },

  registerProfile: async (handle, displayName, email, privacyMode) => {
    set({ isLoading: true });
    try {
      const profile = await RegisterSocialProfile(
        handle,
        displayName,
        email,
        privacyMode,
      );
      set({ isLoading: false });
      // Ensure local settings store has refreshed config with token before fetching social data
      await useSettingsStore.getState().fetchConfig();
      get().fetchNotifications();
      get().fetchFriends();
      return profile;
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  updateProfile: async (handle, displayName, email, privacyMode) => {
    set({ isLoading: true });
    try {
      const profile = await UpdateSocialProfile(
        handle,
        displayName,
        email,
        privacyMode,
      );
      set({ isLoading: false });
      await useSettingsStore.getState().fetchConfig();
      return profile;
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  searchUsers: async (query: string) => {
    try {
      const results = await SearchSocialUsers(query);
      return results || [];
    } catch (err: any) {
      LogError(`Failed to search users: ${err}`);
      return [];
    }
  },

  sendShare: async (recipientId, kind, addonId, addonIds, message) => {
    set({ isLoading: true });
    try {
      const notif = await SendSocialShare(
        recipientId,
        kind,
        addonId,
        addonIds,
        message,
      );
      set({ isLoading: false });
      return notif;
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  markNotificationStatus: async (id: string, status: string) => {
    try {
      await UpdateSocialNotificationStatus(id, status);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, status } : n,
        ),
      }));
    } catch (err: any) {
      LogError(`Failed to mark notification status: ${err}`);
    }
  },

  deleteNotification: async (id: string) => {
    try {
      await DeleteSocialNotification(id);
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
      }));
    } catch (err: any) {
      LogError(`Failed to delete notification: ${err}`);
    }
  },

  sendFriendRequest: async (targetUserId: string) => {
    try {
      await SendSocialFriendRequest(targetUserId);
      await get().fetchFriends();
    } catch (err: any) {
      throw err;
    }
  },

  respondFriendRequest: async (requesterId: string, accept: boolean) => {
    const prevIncoming = get().incomingRequests;
    const prevFriends = get().friends;
    const targetRequest = prevIncoming.find((r) => r.user_id === requesterId);

    // Optimistic UI update
    set((state) => ({
      incomingRequests: state.incomingRequests.filter(
        (r) => r.user_id !== requesterId,
      ),
      friends:
        accept && targetRequest
          ? [
              ...state.friends,
              {
                id: targetRequest.user_id,
                handle: targetRequest.handle,
                display_name: targetRequest.display_name,
                privacy_mode: "public",
                is_friend: true,
              },
            ]
          : state.friends,
    }));

    try {
      await RespondSocialFriendRequest(requesterId, accept);
      await get().fetchFriends();
    } catch (err: any) {
      // Rollback on failure
      set({
        incomingRequests: prevIncoming,
        friends: prevFriends,
      });
      throw err;
    }
  },

  removeFriend: async (friendId: string) => {
    try {
      await RemoveSocialFriend(friendId);
      await get().fetchFriends();
    } catch (err: any) {
      throw err;
    }
  },

  blockUser: async (targetUserId: string) => {
    try {
      // Optimistically remove any inbox notifications from the blocked user
      set((state) => ({
        notifications: state.notifications.filter(
          (n) => n.sender_id !== targetUserId,
        ),
      }));
      await BlockSocialUser(targetUserId);
      await Promise.all([get().fetchFriends(), get().fetchNotifications()]);
    } catch (err: any) {
      throw err;
    }
  },

  unblockUser: async (targetUserId: string) => {
    try {
      await UnblockSocialUser(targetUserId);
      await get().fetchFriends();
    } catch (err: any) {
      throw err;
    }
  },
}));
