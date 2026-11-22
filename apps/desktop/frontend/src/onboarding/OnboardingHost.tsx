import React, { useEffect, useRef } from "react";
import { useOnboardingStore } from "./useOnboardingStore";
import { getFlowDefinition } from "./registry";
import { useSettingsStore } from "../stores/settingsStore";
import { getUnacknowledgedPrivacyServices } from "../privacy/registry";
import { SetupWizardView } from "../views/SetupWizardView";
import { PrivacyFeatureModal } from "../components/privacy/PrivacyFeatureModal";
import { StartPagePromptModal } from "../components/StartPagePromptModal";
import { SocialOnboardingModal } from "../components/social/SocialOnboardingModal";
import { UpdateConsentModal } from "../components/UpdateConsentModal";

interface OnboardingHostProps {
  appVersion?: string;
  paused?: boolean;
}

export const OnboardingHost: React.FC<OnboardingHostProps> = ({
  appVersion = "",
  paused = false,
}) => {
  const {
    activeFlowId,
    activeStepIndex,
    evaluateFlows,
    completeActiveFlow,
    dismissActiveFlow,
  } = useOnboardingStore();

  const { config, isPromptSuppressed, isSessionPromptSuppressed } =
    useSettingsStore();

  const hasEvaluatedInitial = useRef(false);

  useEffect(() => {
    if (!config || paused) return;

    evaluateFlows({
      config,
      appVersion,
      isPromptSuppressed,
      isSessionPromptSuppressed,
    });
  }, [
    config,
    paused,
    appVersion,
    isPromptSuppressed,
    isSessionPromptSuppressed,
    evaluateFlows,
  ]);

  const unacknowledged =
    activeFlowId === "privacy_consent" && config
      ? getUnacknowledgedPrivacyServices(config)
      : [];

  useEffect(() => {
    if (
      activeFlowId === "privacy_consent" &&
      config &&
      unacknowledged.length === 0
    ) {
      void completeActiveFlow();
    }
  }, [activeFlowId, config, unacknowledged.length, completeActiveFlow]);

  if (paused || !activeFlowId) return null;

  const flow = getFlowDefinition(activeFlowId);
  if (!flow) return null;

  // If the flow is an interactive tour, driver.js handles the DOM directly
  if (flow.mode === "tour") {
    return null;
  }

  // Handle Initial Setup Wizard
  if (flow.id === "initial_setup") {
    return (
      <SetupWizardView
        onCompleted={async () => {
          await completeActiveFlow();
        }}
      />
    );
  }

  // Handle Privacy Review
  if (flow.id === "privacy_consent" && config) {
    if (unacknowledged.length === 0) {
      return null;
    }

    return (
      <PrivacyFeatureModal
        unacknowledgedServices={unacknowledged}
        onComplete={async () => {
          await completeActiveFlow();
        }}
        onDeferSession={async () => {
          await dismissActiveFlow("session");
        }}
      />
    );
  }

  // Handle Starting Page Selection Prompt
  if (flow.id === "start_page_selection") {
    return (
      <StartPagePromptModal
        isOpen={true}
        onClose={async () => {
          await completeActiveFlow();
        }}
      />
    );
  }

  // Handle Social Claim Handle Modal
  if (flow.id === "social_claim_handle") {
    return (
      <SocialOnboardingModal
        isOpen={true}
        onClose={async () => {
          await dismissActiveFlow("session");
        }}
      />
    );
  }

  // Handle Update Check Consent Modal
  if (flow.id === "update_consent") {
    return (
      <UpdateConsentModal
        onComplete={async () => {
          await completeActiveFlow();
        }}
      />
    );
  }

  return null;
};
