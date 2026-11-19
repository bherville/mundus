import {
  Sparkles,
  Shield,
  LayoutDashboard,
  Users,
  ShieldCheck,
  CalendarClock,
  Compass,
} from "lucide-react";
import { OnboardingFlowDefinition } from "./types";
import { getUnacknowledgedPrivacyServices, isPrivacyServiceEnabled } from "../privacy/registry";

export const BUILTIN_FLOWS: OnboardingFlowDefinition[] = [
  // 1. Initial Setup Wizard (Full-screen for new installs)
  {
    id: "initial_setup",
    priority: 10,
    mode: "fullscreen",
    titleKey: "onboarding.setup.title",
    defaultTitle: "Mundus Setup",
    defaultSubtitle: "Welcome to your Elder Scrolls Online Addon Manager",
    icon: Sparkles,
    dismissible: false,
    shouldTrigger: (ctx) => !ctx.config?.setup_complete,
    markCompletedPatch: () => ({
      setup_complete: true,
      has_seen_dashboard: true,
    }),
  },

  // 2. Privacy Review Modal (Prompted when new network services are introduced)
  {
    id: "privacy_consent",
    priority: 20,
    mode: "modal",
    titleKey: "onboarding.privacy.title",
    defaultTitle: "Privacy & Network Review",
    defaultSubtitle: "Review new external network capabilities and opt-in preferences.",
    badgeText: "Review",
    icon: Shield,
    dismissible: false,
    suppressionKey: "privacy_consent",
    shouldTrigger: (ctx) =>
      Boolean(ctx.config?.setup_complete) &&
      !ctx.isSessionPromptSuppressed("privacy_consent") &&
      getUnacknowledgedPrivacyServices(ctx.config).length > 0,
  },

  // 3. Start Page Selection Modal (For existing users who haven't seen the Dashboard yet)
  {
    id: "start_page_selection",
    priority: 30,
    mode: "modal",
    titleKey: "onboarding.startPage.title",
    defaultTitle: "Choose Your Starting Page",
    defaultSubtitle: "Mundus now features a customizable Dashboard! Choose where to start on launch.",
    badgeText: "New Feature",
    icon: LayoutDashboard,
    dismissible: true,
    suppressionKey: "start_page_prompt",
    helpTopicId: "dashboard-and-vendors#choosing-your-starting-page",
    shouldTrigger: (ctx) =>
      Boolean(ctx.config?.setup_complete) &&
      !ctx.config?.has_seen_dashboard &&
      !ctx.isPromptSuppressed("start_page_prompt") &&
      !ctx.isSessionPromptSuppressed("start_page_prompt"),
    markCompletedPatch: () => ({
      has_seen_dashboard: true,
    }),
  },

  // 4. Social Handle Claim Modal
  {
    id: "social_claim_handle",
    priority: 50,
    mode: "modal",
    titleKey: "onboarding.social.title",
    defaultTitle: "Claim Your Social Handle",
    defaultSubtitle: "Share addons and sync loadouts with friends across Tamriel.",
    badgeText: "Social",
    icon: Users,
    dismissible: true,
    suppressionKey: "social_onboarding",
    helpTopicId: "social-and-sharing#overview",
    shouldTrigger: (ctx) => {
      if (!ctx.config?.setup_complete) return false;
      const isSocialEnabled = isPrivacyServiceEnabled(ctx.config, "social_sharing");
      const hasHandle = Boolean(ctx.config?.social_handle && ctx.config?.social_token);
      const isSuppressed =
        ctx.isPromptSuppressed("social_onboarding") ||
        ctx.isSessionPromptSuppressed("social_onboarding");
      return isSocialEnabled && !hasHandle && !isSuppressed;
    },
  },

  // 5. Update Check Consent Modal
  {
    id: "update_consent",
    priority: 60,
    mode: "modal",
    titleKey: "onboarding.updates.title",
    defaultTitle: "Enable Automatic Update Checks",
    defaultSubtitle: "Allow Mundus to check for the latest versions of your installed addons.",
    badgeText: "Recommended",
    icon: ShieldCheck,
    dismissible: true,
    shouldTrigger: (ctx) => {
      if (!ctx.config?.setup_complete) return false;
      const shouldCheck =
        isPrivacyServiceEnabled(ctx.config, "addon_updates") ||
        isPrivacyServiceEnabled(ctx.config, "app_updates");
      return !shouldCheck && !ctx.config?.update_check_prompted;
    },
    markCompletedPatch: () => ({
      update_check_prompted: true,
    }),
  },

  // 6. Interactive Spotlight Tour: Dashboard
  {
    id: "dashboard_tour",
    priority: 100,
    mode: "tour",
    titleKey: "onboarding.dashboardTour.title",
    defaultTitle: "Dashboard Command Center Tour",
    defaultSubtitle: "Discover widgets, customization, and weekly reset countdowns.",
    dismissible: true,
    suppressionKey: "dashboard_tour",
    shouldTrigger: (ctx) => false, // Manually triggered or opt-in
    tourSteps: [
      {
        element: '[data-tour="dashboard-header"]',
        defaultTitle: "Command Center Overview",
        defaultDesc: "Welcome to your new default landing page! Here you can check addon status, environment loadouts, and reset timers at a glance.",
        side: "bottom",
        align: "start",
      },
      {
        element: '[data-tour="customize-widgets"]',
        defaultTitle: "Customizable Widgets",
        defaultDesc: "Click here anytime to toggle, resize (1x, 2x, Full), or reorder widgets using drag-and-drop or up/down controls.",
        side: "bottom",
        align: "end",
      },
      {
        element: '[data-tour="dashboard-grid"]',
        defaultTitle: "Modular Grid",
        defaultDesc: "All overview cards are fully modular and responsive. Offline cards work with zero network requests, while weekly reset data is guarded by your privacy preferences.",
        side: "top",
        align: "center",
      },
    ],
  },

  // 7. Interactive Spotlight Tour: Backups
  {
    id: "backups_tour",
    priority: 110,
    mode: "tour",
    titleKey: "onboarding.backupsTour.title",
    defaultTitle: "Data Protection Tour",
    defaultSubtitle: "Explore SavedVariables snapshots and cloud backup options.",
    dismissible: true,
    suppressionKey: "backups_tour",
    shouldTrigger: (ctx) => false, // Manually triggered or opt-in
    tourSteps: [
      {
        element: '[data-tour="backups-header"]',
        defaultTitle: "SavedVariables Safety",
        defaultDesc: "Protect your addon settings, auction history, and character loadouts with automated or manual snapshots.",
        side: "bottom",
        align: "start",
      },
      {
        element: '[data-tour="backups-create"]',
        defaultTitle: "Create Snapshots",
        defaultDesc: "Take an instant snapshot before installing or updating addons so you can revert any unintended changes with one click.",
        side: "bottom",
        align: "end",
      },
      {
        element: '[data-tour="backups-customize"]',
        defaultTitle: "Configure Widgets",
        defaultDesc: "Just like the Dashboard, Backups uses the universal widget framework! Customize cloud storage cards and snapshot tables to fit your workflow.",
        side: "bottom",
        align: "center",
      },
    ],
  },
];

const customFlows: OnboardingFlowDefinition[] = [];

export function registerFlow(flow: OnboardingFlowDefinition) {
  const idx = customFlows.findIndex((f) => f.id === flow.id);
  if (idx >= 0) {
    customFlows[idx] = flow;
  } else {
    customFlows.push(flow);
  }
}

export function getAllFlows(): OnboardingFlowDefinition[] {
  return [...BUILTIN_FLOWS, ...customFlows];
}

export function getFlowDefinition(id: string): OnboardingFlowDefinition | undefined {
  return getAllFlows().find((f) => f.id === id);
}
