import React from "react";
import { LucideIcon } from "lucide-react";
import { store } from "../../wailsjs/go/models";

export type OnboardingFlowMode = "fullscreen" | "modal" | "tour";

export interface OnboardingContext {
  config: store.Config | null;
  appVersion: string;
  isPromptSuppressed: (key: string) => boolean;
  isSessionPromptSuppressed: (key: string) => boolean;
}

export interface OnboardingStepProps {
  onNext: () => void;
  onBack: () => void;
  onComplete: (configPatch?: Partial<store.Config>) => Promise<void>;
  onSkip: (suppressMode?: "session" | "permanent") => Promise<void>;
  stepIndex: number;
  totalSteps: number;
}

export interface OnboardingStepDefinition {
  id: string;
  titleKey: string;
  defaultTitle: string;
  subtitleKey?: string;
  defaultSubtitle?: string;
  icon?: LucideIcon;
  helpTopicId?: string;
  component: React.ComponentType<OnboardingStepProps>;
  canProceed?: (context: OnboardingContext) => boolean;
}

export interface OnboardingTourStep {
  element: string; // CSS selector e.g. '[data-tour="dashboard-header"]'
  titleKey?: string;
  defaultTitle: string;
  descKey?: string;
  defaultDesc: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
}

export interface OnboardingFlowDefinition {
  id: string;
  priority: number; // 10 = setup, 20 = privacy, 30 = start_page, 40 = whats_new, 50 = social, 60 = update_consent, 100+ = tours
  mode: OnboardingFlowMode;
  titleKey: string;
  defaultTitle: string;
  subtitleKey?: string;
  defaultSubtitle?: string;
  badgeText?: string;
  icon?: LucideIcon;
  helpTopicId?: string;
  dismissible?: boolean;
  suppressionKey?: string;
  shouldTrigger: (ctx: OnboardingContext) => boolean;
  markCompletedPatch?: (ctx: OnboardingContext) => Partial<store.Config>;
  steps?: OnboardingStepDefinition[];
  component?: React.ComponentType<OnboardingStepProps>;
  tourSteps?: OnboardingTourStep[];
}
