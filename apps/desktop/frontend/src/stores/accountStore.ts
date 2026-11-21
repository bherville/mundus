import { create } from "zustand";
import { account } from "../../wailsjs/go/models";
import {
  StartAccountLogin,
  StartProviderLink,
  SignOutAccount,
  GetAccountStatus,
  LinkLegacySocialHandle,
  UnlinkAccountProvider,
} from "../../wailsjs/go/main/App";
import { EventsOn, EventsOff, LogError } from "../../wailsjs/runtime/runtime";
import { useSettingsStore } from "./settingsStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";
import { toast } from "react-hot-toast";

export type AccountProviderId = "google" | "gitlab";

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
  unlinkProvider: (provider: string) => Promise<account.AccountSession | null>;
  linkLegacyHandle: () => Promise<void>;
  signOut: () => Promise<void>;
  initAccountListener: () => () => void;
  reset: () => void;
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
    set({ isSigningIn: true, error: null });
    try {
      const sess = await StartAccountLogin(provider);
      await useSettingsStore.getState().fetchConfig();
      set({ session: sess || null, isSigningIn: false });
      if (sess) {
        toast.success(`Signed in as @${sess.handle}`);
      }
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ isSigningIn: false, error: msg });
      toast.error(msg);
      return null;
    }
  },

  linkProvider: async (provider: AccountProviderId) => {
    set({ linkingProvider: provider, error: null });
    try {
      const sess = await StartProviderLink(provider);
      await useSettingsStore.getState().fetchConfig();
      set({ session: sess || null, linkingProvider: null });
      toast.success(`Linked ${provider === "gitlab" ? "GitLab" : "Google"} account`);
      return sess || null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ linkingProvider: null, error: msg });
      toast.error(msg);
      return null;
    }
  },

  unlinkProvider: async (provider: string) => {
    set({ unlinkingProvider: provider, error: null });
    try {
      const sess = await UnlinkAccountProvider(provider);
      await useSettingsStore.getState().fetchConfig();
      set({ session: sess || null, unlinkingProvider: null });
      toast.success(`Unlinked ${provider === "gitlab" ? "GitLab" : "Google"} account`);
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
