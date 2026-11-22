import { create } from "zustand";
import { social } from "../../wailsjs/go/models";
import {
  RegisterSocialProfile,
  UpdateSocialProfile,
  RequestSocialAccountRecovery,
  VerifySocialAccountRecovery,
  ImportSocialRecoveryKey,
  ExportSocialRecoveryKey,
  LogoutSocialProfile,
  RotateSocialRecoveryKey,
  RequestSocialEmailVerification,
  ConfirmSocialEmailVerification,
  RefreshSocialProfile,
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

// Keys of toasts already shown this session, so the real-time stream and the
// polling fallback never announce the same item twice.
const notifiedKeys = new Set<string>();

function toastOnce(
  key: string,
  message: string,
  options?: Parameters<typeof toast>[1],
) {
  if (notifiedKeys.has(key)) return;
  notifiedKeys.add(key);
  toast(message, options);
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
  hasLoadedNotifications: boolean;
  hasLoadedFriends: boolean;
  onboardingRequested: boolean;

  // Actions
  setInboxOpen: (open: boolean) => void;
  requestOnboarding: () => void;
  clearOnboardingRequest: () => void;
  dismissProfileResetNotice: () => Promise<void>;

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
    discoverabilityMode?: string,
    sharingMode?: string,
  ) => Promise<social.UserProfile>;
  requestRecovery: (identifier: string) => Promise<void>;
  verifyRecovery: (
    identifier: string,
    code: string,
  ) => Promise<social.UserProfile>;
  importRecoveryKey: (recoveryKey: string) => Promise<social.UserProfile>;
  exportRecoveryKey: () => Promise<string>;
  logoutProfile: () => Promise<void>;
  rotateRecoveryKey: () => Promise<string>;
  requestEmailVerification: () => Promise<void>;
  confirmEmailVerification: (code: string) => Promise<void>;
  refreshProfile: () => Promise<social.UserProfile | null>;
  updateProfile: (
    handle: string,
    displayName: string,
    email: string,
    privacyMode: string,
    discoverabilityMode?: string,
    sharingMode?: string,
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
  hasLoadedNotifications: false,
  hasLoadedFriends: false,
  onboardingRequested: false,

  setInboxOpen: (open: boolean) => set({ isInboxOpen: open }),
  requestOnboarding: () =>
    set({ onboardingRequested: true, isInboxOpen: false }),
  clearOnboardingRequest: () => set({ onboardingRequested: false }),
  dismissProfileResetNotice: async () => {
    await useSettingsStore
      .getState()
      .updateConfig({ social_profile_reset_notice: false });
  },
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

    // Background safety fallback polling (30s) in case the socket is down or reconnecting
    const intervalId = setInterval(() => {
      get().fetchNotifications();
      get().fetchFriends();
    }, 30000);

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
        toastOnce(
          `share:${event.notification.id}`,
          `@${event.notification.sender_handle} shared ${countText} with you!`,
          {
            icon: "🎁",
            duration: 5000,
          },
        );
      } else if (event.type === "friend:request") {
        const senderText = event.sender?.handle
          ? `@${event.sender.handle}`
          : "Someone";
        if (event.sender?.id) {
          toastOnce(
            `freq:${event.sender.id}`,
            `${senderText} sent you a friend request!`,
            { icon: "👋", duration: 5000 },
          );
        } else {
          toast(`${senderText} sent you a friend request!`, {
            icon: "👋",
            duration: 5000,
          });
        }
        get().fetchFriends();
      } else if (event.type === "friend:accepted") {
        const senderText = event.sender?.handle
          ? `@${event.sender.handle}`
          : "Someone";
        if (event.sender?.id) {
          toastOnce(
            `facc:${event.sender.id}`,
            `${senderText} accepted your friend request!`,
            { icon: "🎉", duration: 5000 },
          );
        } else {
          toast(`${senderText} accepted your friend request!`, {
            icon: "🎉",
            duration: 5000,
          });
        }
        get().fetchFriends();
      } else if (event.type === "account:deleted") {
        seenEventIds.clear();
        notifiedKeys.clear();
        set({
          notifications: [],
          friends: [],
          incomingRequests: [],
          outgoingRequests: [],
          blockedUsers: [],
          hasLoadedNotifications: false,
          hasLoadedFriends: false,
        });
        useSettingsStore
          .getState()
          .setSessionPromptSuppressed("social_onboarding", false);
        // The desktop backend persists social_profile_reset_notice in config, which
        // surfaces as a persistent card in the Inbox until the user acts on it.
        useSettingsStore.getState().fetchConfig();
        toast(
          "Your social profile was reset or removed. Please claim a new @handle.",
          { icon: "ℹ️", duration: 6000 },
        );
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
      set({ notifications: [], hasLoadedNotifications: false });
      return;
    }
    try {
      const wasLoaded = get().hasLoadedNotifications;
      const prevIds = new Set(get().notifications.map((n) => n.id));
      const notifications = await GetSocialNotifications();
      const list = notifications || [];
      const unread = list.filter((n) => n.status === "unread");

      if (!wasLoaded) {
        // First load of the session: summarize anything waiting for the user.
        if (unread.length > 0) {
          for (const n of unread) notifiedKeys.add(`share:${n.id}`);
          toast(
            `You have ${unread.length} unread shared ${
              unread.length === 1 ? "item" : "items"
            } in your Inbox`,
            { icon: "🎁", duration: 5000 },
          );
        }
      } else {
        // Announce each newly arrived unread item, even if the list was empty before.
        for (const notif of unread) {
          if (prevIds.has(notif.id)) continue;
          const countText =
            notif.kind === "list" && notif.addon_ids
              ? `${notif.addon_ids.length} addons`
              : "an addon";
          toastOnce(
            `share:${notif.id}`,
            `@${notif.sender_handle} shared ${countText} with you!`,
            { icon: "🎁", duration: 5000 },
          );
        }
      }
      set({ notifications: list, hasLoadedNotifications: true });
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
        hasLoadedFriends: false,
      });
      return;
    }
    try {
      const wasLoaded = get().hasLoadedFriends;
      const prevReqIds = new Set(get().incomingRequests.map((r) => r.user_id));
      const prevFriendIds = new Set(get().friends.map((f) => f.id));
      const overview = await GetSocialFriends();
      if (overview) {
        const incoming = overview.incoming_requests || [];
        const friends = overview.friends || [];

        if (!wasLoaded) {
          if (incoming.length > 0) {
            for (const req of incoming) notifiedKeys.add(`freq:${req.user_id}`);
            toast(
              `You have ${incoming.length} pending friend request${
                incoming.length === 1 ? "" : "s"
              }`,
              { icon: "👋", duration: 5000 },
            );
          }
        } else {
          for (const req of incoming) {
            if (prevReqIds.has(req.user_id)) continue;
            toastOnce(
              `freq:${req.user_id}`,
              `@${req.handle} sent you a friend request!`,
              { icon: "👋", duration: 5000 },
            );
          }
          for (const f of friends) {
            if (prevFriendIds.has(f.id)) continue;
            toastOnce(
              `facc:${f.id}`,
              `@${f.handle} accepted your friend request!`,
              { icon: "🎉", duration: 5000 },
            );
          }
        }
        set({
          friends,
          incomingRequests: incoming,
          outgoingRequests: overview.outgoing_requests || [],
          blockedUsers: overview.blocked_users || [],
          hasLoadedFriends: true,
        });
      }
    } catch (err: any) {
      LogError(`Failed to fetch friends overview: ${err}`);
    }
  },

  registerProfile: async (handle, displayName, email, privacyMode, discoverabilityMode, sharingMode) => {
    set({ isLoading: true });
    try {
      const profile = await RegisterSocialProfile(
        handle,
        displayName,
        email,
        privacyMode,
        discoverabilityMode || privacyMode,
        sharingMode || privacyMode,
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

  requestRecovery: async (identifier: string) => {
    set({ isLoading: true });
    try {
      await RequestSocialAccountRecovery(identifier);
      set({ isLoading: false });
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  verifyRecovery: async (identifier: string, code: string) => {
    set({ isLoading: true });
    try {
      const profile = await VerifySocialAccountRecovery(identifier, code);
      set({ isLoading: false });
      await useSettingsStore.getState().fetchConfig();
      get().fetchNotifications();
      get().fetchFriends();
      return profile;
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  importRecoveryKey: async (recoveryKey: string) => {
    set({ isLoading: true });
    try {
      const profile = await ImportSocialRecoveryKey(recoveryKey);
      set({ isLoading: false });
      await useSettingsStore.getState().fetchConfig();
      get().fetchNotifications();
      get().fetchFriends();
      return profile;
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  exportRecoveryKey: async () => {
    return await ExportSocialRecoveryKey();
  },

  logoutProfile: async () => {
    set({ isLoading: true });
    try {
      await LogoutSocialProfile();
      set({
        friends: [],
        incomingRequests: [],
        outgoingRequests: [],
        blockedUsers: [],
        notifications: [],
        isLoading: false,
      });
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  rotateRecoveryKey: async () => {
    return await RotateSocialRecoveryKey();
  },

  requestEmailVerification: async () => {
    set({ isLoading: true });
    try {
      await RequestSocialEmailVerification();
      set({ isLoading: false });
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  confirmEmailVerification: async (code: string) => {
    set({ isLoading: true });
    try {
      await ConfirmSocialEmailVerification(code);
      set({ isLoading: false });
      await useSettingsStore.getState().fetchConfig();
    } catch (err: any) {
      set({ isLoading: false });
      throw err;
    }
  },

  refreshProfile: async () => {
    try {
      const profile = await RefreshSocialProfile();
      await useSettingsStore.getState().fetchConfig();
      return profile;
    } catch (err: any) {
      console.warn("Failed to refresh social profile:", err);
      return null;
    }
  },

  updateProfile: async (handle, displayName, email, privacyMode, discoverabilityMode, sharingMode) => {
    set({ isLoading: true });
    try {
      const profile = await UpdateSocialProfile(
        handle,
        displayName,
        email,
        privacyMode,
        discoverabilityMode || privacyMode,
        sharingMode || privacyMode,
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
