import { useState } from "react";
import { toast } from "react-hot-toast";
import { store } from "../../wailsjs/go/models";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { useSettingsStore } from "../stores/settingsStore";
import {
  getCloudProviderDescriptor,
  getProviderMeta,
} from "../utils/cloudDestinations";

interface UseCloudDestinationActionsOptions {
  isAccountEnabled: boolean;
  ensureCloudBackupsEnabled?: () => Promise<void>;
  onMutated?: () => void;
}

export function useCloudDestinationActions({
  isAccountEnabled,
  ensureCloudBackupsEnabled,
  onMutated,
}: UseCloudDestinationActionsOptions) {
  const { fetchConfig } = useSettingsStore();
  const { session, signIn, linkProvider } = useAccountStore();
  const {
    upsertDestination,
    removeDestination,
    testDestination,
    authenticateDestination,
    disconnectDestination,
  } = useBackupStore();

  const [testingDestId, setTestingDestId] = useState<string | null>(null);
  const [authingDestId, setAuthingDestId] = useState<string | null>(null);

  const handleSaveDestination = async (dest: store.CloudDestination) => {
    await upsertDestination(dest);
    await fetchConfig();
    onMutated?.();
  };

  const handleToggleEnabled = async (
    dest: store.CloudDestination,
    enabled: boolean,
  ) => {
    await upsertDestination(
      store.CloudDestination.createFrom({ ...dest, enabled }),
    );
    await fetchConfig();
    onMutated?.();
  };

  const handleToggleSyncEnabled = async (
    dest: store.CloudDestination,
    syncEnabled: boolean,
  ) => {
    await upsertDestination(
      store.CloudDestination.createFrom({ ...dest, sync_enabled: syncEnabled }),
    );
    await fetchConfig();
    onMutated?.();
  };

  const handleAuthenticateDestination = async (
    dest: store.CloudDestination,
  ) => {
    const descriptor = getCloudProviderDescriptor(dest.provider);
    setAuthingDestId(dest.id);
    try {
      await ensureCloudBackupsEnabled?.();
      if (
        descriptor.accountProvider &&
        isAccountEnabled &&
        dest.use_account !== false
      ) {
        if (session) {
          await linkProvider(descriptor.accountProvider);
        } else {
          await signIn(descriptor.accountProvider);
        }
      } else {
        await authenticateDestination(dest.id);
        await fetchConfig();
        toast.success(`Connected ${dest.name || descriptor.label}!`);
      }
      onMutated?.();
    } catch (err: any) {
      toast.error(err?.message || "Authentication failed");
    } finally {
      setAuthingDestId(null);
    }
  };

  const handleDisconnectDestination = async (dest: store.CloudDestination) => {
    const meta = getProviderMeta(dest.provider);
    await disconnectDestination(dest.id);
    await fetchConfig();
    toast.success(`${meta.label} disconnected`);
    onMutated?.();
  };

  const handleTestDestination = async (dest: store.CloudDestination) => {
    const meta = getProviderMeta(dest.provider);
    setTestingDestId(dest.id);
    try {
      await ensureCloudBackupsEnabled?.();
      await testDestination(dest);
      toast.success(`${dest.name || meta.label} connection verified!`);
    } catch (err: any) {
      toast.error(err?.message || "Connection test failed");
    } finally {
      setTestingDestId(null);
    }
  };

  const handleRemoveDestination = async (dest: store.CloudDestination) => {
    const meta = getProviderMeta(dest.provider);
    await removeDestination(dest.id);
    await fetchConfig();
    toast.success(`Removed ${dest.name || meta.label}`);
    onMutated?.();
  };

  return {
    testingDestId,
    authingDestId,
    handleSaveDestination,
    handleToggleEnabled,
    handleToggleSyncEnabled,
    handleAuthenticateDestination,
    handleDisconnectDestination,
    handleTestDestination,
    handleRemoveDestination,
  };
}
