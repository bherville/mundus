import { useCallback } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import {
  PRIVACY_SERVICES,
  PrivacyServiceId,
  PrivacyServiceDefinition,
  isPrivacyServiceEnabled,
} from "./registry";

export interface UsePrivacyServiceResult {
  isEnabled: boolean;
  toggle: () => Promise<void>;
  setOption: (key: string, value: any) => Promise<void>;
  configValue: any;
  definition?: PrivacyServiceDefinition;
}

export function usePrivacyService(
  serviceId: PrivacyServiceId,
): UsePrivacyServiceResult {
  const { config, updateConfig } = useSettingsStore();
  const definition = PRIVACY_SERVICES.find((s) => s.id === serviceId);

  const isEnabled = isPrivacyServiceEnabled(config, serviceId);
  const configValue =
    definition && config ? (config as any)[definition.configKey] : undefined;

  const toggle = useCallback(async () => {
    if (!definition) return;
    const nextVal = !isEnabled;
    await updateConfig({ [definition.configKey]: nextVal });
  }, [definition, isEnabled, updateConfig]);

  const setOption = useCallback(
    async (key: string, value: any) => {
      await updateConfig({ [key]: value });
    },
    [updateConfig],
  );

  return {
    isEnabled,
    toggle,
    setOption,
    configValue,
    definition,
  };
}
