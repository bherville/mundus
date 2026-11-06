import React from "react";
import { PrivacyServiceId } from "./registry";
import { usePrivacyService } from "./usePrivacyService";

export interface PrivacyGateProps {
  service: PrivacyServiceId;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PrivacyGate({
  service,
  fallback = null,
  children,
}: PrivacyGateProps) {
  const { isEnabled } = usePrivacyService(service);

  if (!isEnabled) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
