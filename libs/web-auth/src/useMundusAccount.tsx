import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  MundusWebClient,
  getDefaultPreferences,
  mergePreferencesPatch,
  readLocalPreferences,
  writeLocalPreferences,
} from "./client";
import type {
  MundusAccountSession,
  SocialAuthProvider,
  UserPreferencesPatch,
  UserPreferencesPayload,
} from "./types";

export interface MundusAccountContextValue {
  account: MundusAccountSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  preferences: UserPreferencesPayload;
  error: string | null;
  refresh: () => Promise<void>;
  signInWithProvider: (
    provider: SocialAuthProvider,
    callbackURL?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  updatePreferences: (
    patch: UserPreferencesPatch,
  ) => Promise<UserPreferencesPayload>;
}

const MundusAccountContext = createContext<MundusAccountContextValue | null>(
  null,
);

export interface MundusAccountProviderProps {
  children: React.ReactNode;
  apiBaseUrl?: string;
  client?: MundusWebClient;
}

export const MundusAccountProvider: React.FC<MundusAccountProviderProps> = ({
  children,
  apiBaseUrl,
  client: injectedClient,
}) => {
  const client = useMemo(
    () => injectedClient ?? new MundusWebClient({ apiBaseUrl }),
    [injectedClient, apiBaseUrl],
  );

  const [account, setAccount] = useState<MundusAccountSession | null>(null);
  const [preferences, setPreferences] = useState<UserPreferencesPayload>(() =>
    readLocalPreferences(),
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const session = await client.getSession();
      setAccount(session);
      if (session) {
        const remotePrefs = await client.getPreferences();
        setPreferences(remotePrefs);
        writeLocalPreferences(remotePrefs);
      } else {
        setPreferences(readLocalPreferences());
      }
    } catch (err) {
      // Fall back to local preferences when worker/network is unavailable.
      setAccount(null);
      setPreferences(readLocalPreferences());
      setError(err instanceof Error ? err.message : "Failed to load account");
    } finally {
      setIsLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signInWithProvider = useCallback(
    async (provider: SocialAuthProvider, callbackURL?: string) => {
      setError(null);
      await client.signInWithProvider(provider, callbackURL);
    },
    [client],
  );

  const signOut = useCallback(async () => {
    setError(null);
    await client.signOut();
    setAccount(null);
    setPreferences(readLocalPreferences());
  }, [client]);

  const updatePreferences = useCallback(
    async (patch: UserPreferencesPatch): Promise<UserPreferencesPayload> => {
      setError(null);
      const optimistic = mergePreferencesPatch(preferences, patch);
      setPreferences(optimistic);
      writeLocalPreferences(optimistic);

      if (!account) {
        return optimistic;
      }

      try {
        const saved = await client.updatePreferences(patch);
        setPreferences(saved);
        writeLocalPreferences(saved);
        return saved;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to save preferences";
        setError(msg);
        throw err;
      }
    },
    [account, client, preferences],
  );

  const value = useMemo<MundusAccountContextValue>(
    () => ({
      account,
      isAuthenticated: Boolean(account),
      isLoading,
      preferences,
      error,
      refresh,
      signInWithProvider,
      signOut,
      updatePreferences,
    }),
    [
      account,
      error,
      isLoading,
      preferences,
      refresh,
      signInWithProvider,
      signOut,
      updatePreferences,
    ],
  );

  return React.createElement(
    MundusAccountContext.Provider,
    { value },
    children,
  );
};

export function useMundusAccount(): MundusAccountContextValue {
  const ctx = useContext(MundusAccountContext);
  if (!ctx) {
    // Graceful fallback when used outside provider in isolated tests.
    return {
      account: null,
      isAuthenticated: false,
      isLoading: false,
      preferences: getDefaultPreferences(),
      error: null,
      refresh: async () => {},
      signInWithProvider: async () => {},
      signOut: async () => {},
      updatePreferences: async (patch) =>
        mergePreferencesPatch(readLocalPreferences(), patch),
    };
  }
  return ctx;
}
