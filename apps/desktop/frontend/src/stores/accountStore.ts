import { create } from "zustand";
import { account } from "../../wailsjs/go/models";
import {
  StartAccountLogin,
  StartProviderLink,
  CancelAccountAuth,
  SignOutAccount,
  GetAccountStatus,
  LinkLegacySocialHandle,
  UnlinkAccountProvider,
} from "../../wailsjs/go/main/App";
import { EventsOn, EventsOff, LogError } from "../../wailsjs/runtime/runtime";
import { useSettingsStore } from "./settingsStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";
import { toast } from "react-hot-toast";

export type AccountProviderId = "google" | "gitlab" | "microsoft";

function formatAccountProviderName(provider: string): string {
  switch (provider.toLowerCase()) {
    case "gitlab":
      return "GitLab";
    case "microsoft":
      return "Microsoft";
    default:
      return "Google";
  }
}

interface AccountState {
  session: account.AccountSession | null;
  isLoading: boolean;
  isSigningIn: boolean;
  linkingProvider: string | null;
  unlinkingProvider: string | null;
  isLinkingLegacy: boolean;
  error: string | null;

  fetchStatus: () => Promise<account.AccountSession | null>;
  signIn: (provider: AccountProviderId) => Promise<account.AccountSession | null>;
  linkProvider: (
    provider: AccountProviderId,
  ) => Promise<account.AccountSession | null>;
  cancelAuth: () => Promise<void>;
  unlinkProvider: (provider: string) => Promise<account.AccountSession | null>;
  linkLegacyHandle: () => Promise<void>;
  signOut: () => Promise<void>;
  initAccountListener: () => () => void;
  reset: () => void;
}

let activeAuthFlowSeq = 0;

function isAuthCancelledError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("context canceled") ||
    lower.includes("authentication cancelled") ||
    lower.includes("authentication canceled")
  );
}

export const useAccountStore = create<AccountState>((set) => ({
  session: null,
  isLoading: false,
  isSigningIn: false,
  linkingProvider: null,
  unlinkingProvider: null,
  isLinkingLegacy: false,
  error: null,

  fetchStatus: async () => {
    const cfg = useSettingsStore.getState().config;
    if (!isPrivacyServiceEnabled(cfg, "mundus_account")) {
      set({ session: null, isLoading: false, error: null });
      return null;
    }

    set({ isLoading: true, error: null });
    try {
      const sess = await GetAccountStatus();
      set({ session: sess || null, isLoading: false });
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      LogError(`Failed to fetch Mundus Account status: ${msg}`);
      set({ isLoading: false, error: msg });
      return null;
    }
  },

  signIn: async (provider: AccountProviderId) => {
    const flowSeq = ++activeAuthFlowSeq;
    set({ isSigningIn: true, error: null });
    try {
      const sess = await StartAccountLogin(provider);
      if (flowSeq !== activeAuthFlowSeq) {
        return null;
      }
      await useSettingsStore.getState().fetchConfig();
      if (flowSeq !== activeAuthFlowSeq) {
        return null;
      }
      set({ session: sess || null, isSigningIn: false });
      if (sess) {
        toast.success(`Signed in as @${sess.handle}`);
      }
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (flowSeq !== activeAuthFlowSeq || isAuthCancelledError(msg)) {
        if (flowSeq === activeAuthFlowSeq) {
          set({ isSigningIn: false, error: null });
        }
        return null;
      }
      set({ isSigningIn: false, error: msg });
      toast.error(msg);
      return null;
    }
  },

  linkProvider: async (provider: AccountProviderId) => {
    const flowSeq = ++activeAuthFlowSeq;
    set({ linkingProvider: provider, error: null });
    try {
      const sess = await StartProviderLink(provider);
      if (flowSeq !== activeAuthFlowSeq) {
        return null;
      }
      await useSettingsStore.getState().fetchConfig();
      if (flowSeq !== activeAuthFlowSeq) {
        return null;
      }
      set({ session: sess || null, linkingProvider: null });
      toast.success(`Linked ${formatAccountProviderName(provider)} account`);
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (flowSeq !== activeAuthFlowSeq || isAuthCancelledError(msg)) {
        if (flowSeq === activeAuthFlowSeq) {
          set({ linkingProvider: null, error: null });
        }
        return null;
      }
      set({ linkingProvider: null, error: msg });
      toast.error(msg);
      return null;
    }
  },

  cancelAuth: async () => {
    activeAuthFlowSeq++;
    set({ isSigningIn: false, linkingProvider: null, error: null });
    try {
      await CancelAccountAuth();
    } catch (err: any) {
      const msg = err?.message || String(err);
      LogError(`Failed to cancel Mundus Account auth flow: ${msg}`);
    }
  },

  unlinkProvider: async (provider: string) => {
    set({ unlinkingProvider: provider, error: null });
    try {
      const sess = await UnlinkAccountProvider(provider);
      await useSettingsStore.getState().fetchConfig();
      set({ session: sess || null, unlinkingProvider: null });
      toast.success(`Unlinked ${formatAccountProviderName(provider)} account`);
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ unlinkingProvider: null, error: msg });
      toast.error(msg);
      return null;
    }
  },

  linkLegacyHandle: async () => {
    set({ isLinkingLegacy: true, error: null });
    try {
      const res = await LinkLegacySocialHandle();
      const sess = await GetAccountStatus();
      await useSettingsStore.getState().fetchConfig();
      set({ session: sess || null, isLinkingLegacy: false });
      if (res?.handle) {
        toast.success(`Linked legacy handle @${res.handle}`);
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ isLinkingLegacy: false, error: msg });
      toast.error(msg);
    }
  },

  signOut: async () => {
    try {
      await SignOutAccount();
      await useSettingsStore.getState().fetchConfig();
      set({ session: null, error: null });
      toast.success("Signed out of Mundus Account");
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ error: msg });
      toast.error(msg);
    }
  },

  initAccountListener: () => {
    EventsOn("account-updated", (payload: any) => {
      set({ session: payload || null, error: null });
    });
    return () => {
      EventsOff("account-updated");
    };
  },

  reset: () => {
    activeAuthFlowSeq++;
    set({
      session: null,
      isLoading: false,
      isSigningIn: false,
      linkingProvider: null,
      unlinkingProvider: null,
      isLinkingLegacy: false,
      error: null,
    });
  },
}));
