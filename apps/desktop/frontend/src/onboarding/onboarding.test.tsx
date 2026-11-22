import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import {
  getAllFlows,
  getFlowDefinition,
  registerFlow,
} from "./registry";
import { useOnboardingStore } from "./useOnboardingStore";
import { OnboardingWizardShell } from "./OnboardingWizardShell";
import { OnboardingHost } from "./OnboardingHost";
import { useSettingsStore } from "../stores/settingsStore";
import { runTour } from "./tourRunner";
import "../i18n/config";

vi.mock("../stores/settingsStore");
vi.mock("driver.js", () => {
  const driverMock = vi.fn().mockReturnValue({
    drive: vi.fn(),
    destroy: vi.fn(),
  });
  return {
    driver: driverMock,
  };
});

describe("Onboarding Framework", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);
  const mockSetPromptSuppressed = vi.fn().mockResolvedValue(undefined);
  const mockSetSessionPromptSuppressed = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useOnboardingStore.setState({
      activeFlowId: null,
      activeStepIndex: 0,
      queuedFlowIds: [],
      activeTourDriver: null,
    });

    (useSettingsStore as any).getState = vi.fn().mockReturnValue({
      config: {
        setup_complete: true,
        has_seen_dashboard: true,
        acknowledged_privacy_services: {
          weekly_vendors: true,
        },
        completed_onboarding: {},
        suppressed_prompts: {},
      },
      isPromptSuppressed: vi.fn().mockReturnValue(false),
      isSessionPromptSuppressed: vi.fn().mockReturnValue(false),
      updateConfig: mockUpdateConfig,
      setPromptSuppressed: mockSetPromptSuppressed,
      setSessionPromptSuppressed: mockSetSessionPromptSuppressed,
    });
  });

  describe("Flow Registry & Priorities", () => {
    it("orders built-in flows with setup, privacy, and start-page having top priorities", () => {
      const flows = getAllFlows();
      const setup = flows.find((f) => f.id === "initial_setup")!;
      const privacy = flows.find((f) => f.id === "privacy_consent")!;
      const startPage = flows.find((f) => f.id === "start_page_selection")!;
      const tour = flows.find((f) => f.id === "dashboard_tour")!;

      expect(setup.priority).toBeLessThan(privacy.priority);
      expect(privacy.priority).toBeLessThan(startPage.priority);
      expect(startPage.priority).toBeLessThan(tour.priority);
    });

    it("triggers initial_setup when setup_complete is false", () => {
      const setupFlow = getFlowDefinition("initial_setup")!;
      const result = setupFlow.shouldTrigger({
        config: { setup_complete: false } as any,
        appVersion: "1.0.0",
        isPromptSuppressed: () => false,
        isSessionPromptSuppressed: () => false,
      });

      expect(result).toBe(true);
    });

    it("triggers start_page_selection when setup_complete is true but has_seen_dashboard is false", () => {
      const startPageFlow = getFlowDefinition("start_page_selection")!;
      const result = startPageFlow.shouldTrigger({
        config: { setup_complete: true, has_seen_dashboard: false } as any,
        appVersion: "1.0.0",
        isPromptSuppressed: () => false,
        isSessionPromptSuppressed: () => false,
      });

      expect(result).toBe(true);
    });

    it("does not auto-trigger social_claim_handle after setup wizard completion", () => {
      const socialFlow = getFlowDefinition("social_claim_handle")!;
      const result = socialFlow.shouldTrigger({
        config: {
          setup_complete: true,
          has_seen_dashboard: true,
          social_enabled: true,
          social_handle: "",
        } as any,
        appVersion: "1.0.0",
        isPromptSuppressed: () => false,
        isSessionPromptSuppressed: () => false,
      });

      expect(result).toBe(false);
    });
  });

  describe("useOnboardingStore Orchestration", () => {
    it("evaluates and queues flows based on priority", () => {
      const { evaluateFlows } = useOnboardingStore.getState();

      evaluateFlows({
        config: {
          setup_complete: false,
          has_seen_dashboard: false,
        } as any,
        appVersion: "1.0.0",
        isPromptSuppressed: () => false,
        isSessionPromptSuppressed: () => false,
      });

      const state = useOnboardingStore.getState();
      expect(state.activeFlowId).toBe("initial_setup");
    });

    it("allows triggering a flow on demand", () => {
      const { triggerFlow } = useOnboardingStore.getState();

      triggerFlow("dashboard_tour");

      const state = useOnboardingStore.getState();
      expect(state.activeFlowId).toBe("dashboard_tour");
    });

    it("completes active flow and records completion in config", async () => {
      const { triggerFlow, completeActiveFlow } = useOnboardingStore.getState();

      triggerFlow("start_page_selection");
      await completeActiveFlow({ default_start_page: "installed" });

      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          completed_onboarding: expect.objectContaining({
            start_page_selection: expect.any(String),
          }),
          default_start_page: "installed",
          has_seen_dashboard: true,
        }),
      );
      expect(useOnboardingStore.getState().activeFlowId).toBeNull();
    });

    it("dismisses active flow and records suppression", async () => {
      const { triggerFlow, dismissActiveFlow } = useOnboardingStore.getState();

      triggerFlow("start_page_selection");
      await dismissActiveFlow("permanent");

      expect(mockSetPromptSuppressed).toHaveBeenCalledWith(
        "start_page_prompt",
        true,
      );
      expect(useOnboardingStore.getState().activeFlowId).toBeNull();
    });
  });

  describe("OnboardingWizardShell Component", () => {
    it("renders title, step indicators, and navigation controls", () => {
      const handleNext = vi.fn();
      const handleBack = vi.fn();
      const handleComplete = vi.fn();
      const handleSkip = vi.fn();

      const flow = {
        id: "test_flow",
        priority: 10,
        mode: "modal" as const,
        titleKey: "test",
        defaultTitle: "Test Wizard Flow",
        steps: [
          { id: "s1", titleKey: "s1", defaultTitle: "Step 1", component: () => <div /> },
          { id: "s2", titleKey: "s2", defaultTitle: "Step 2", component: () => <div /> },
        ],
        shouldTrigger: () => true,
      };

      render(
        <OnboardingWizardShell
          flow={flow}
          stepIndex={0}
          totalSteps={2}
          onNext={handleNext}
          onBack={handleBack}
          onComplete={handleComplete}
          onSkip={handleSkip}
        >
          <div>Step 1 Content</div>
        </OnboardingWizardShell>,
      );

      expect(screen.getByText("Test Wizard Flow")).toBeInTheDocument();
      expect(screen.getByText("Step 1 Content")).toBeInTheDocument();
      expect(screen.getByText("Next")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Next"));
      expect(handleNext).toHaveBeenCalled();
    });
  });

  describe("Tour Runner", () => {
    it("invokes driver.js with configured tour steps", () => {
      const tourSteps = [
        {
          element: "#target",
          defaultTitle: "Target Tour Step",
          defaultDesc: "Description for target",
        },
      ];

      const driverInstance = runTour(tourSteps);
      expect(driverInstance).toBeDefined();
    });
  });

  describe("OnboardingHost Privacy Consent Lifecycle", () => {
    it("renders PrivacyFeatureModal for unacknowledged feedback service and dismisses cleanly on save", async () => {
      const initialConfig: any = {
        setup_complete: true,
        has_seen_dashboard: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
          addon_updates: true,
          remote_media: true,
          social_sharing: true,
          weekly_vendors: true,
        },
        social_handle: "dragonborn",
        social_token: "tok",
        completed_onboarding: {},
        suppressed_prompts: {},
      };

      let currentConfig = { ...initialConfig };
      const updateConfigImpl = vi.fn().mockImplementation(async (updates: any) => {
        currentConfig = { ...currentConfig, ...updates };
        (useSettingsStore as any).mockReturnValue({
          config: currentConfig,
          isPromptSuppressed: vi.fn().mockReturnValue(false),
          isSessionPromptSuppressed: vi.fn().mockReturnValue(false),
          updateConfig: updateConfigImpl,
        });
      });

      (useSettingsStore as any).mockReturnValue({
        config: currentConfig,
        isPromptSuppressed: vi.fn().mockReturnValue(false),
        isSessionPromptSuppressed: vi.fn().mockReturnValue(false),
        updateConfig: updateConfigImpl,
      });
      (useSettingsStore as any).getState = vi.fn().mockImplementation(() => ({
        config: currentConfig,
        isPromptSuppressed: vi.fn().mockReturnValue(false),
        isSessionPromptSuppressed: vi.fn().mockReturnValue(false),
        updateConfig: updateConfigImpl,
        setPromptSuppressed: mockSetPromptSuppressed,
        setSessionPromptSuppressed: mockSetSessionPromptSuppressed,
      }));

      const { rerender } = render(<OnboardingHost appVersion="0.66.0" />);

      await waitFor(() => {
        expect(
          screen.getByText("New Connected Features & Privacy Review"),
        ).toBeInTheDocument();
      });
      expect(
        screen.getByText("In-App Feedback & Bug Ticket Submission"),
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: /save privacy preferences/i }),
      );

      await waitFor(() => {
        expect(useOnboardingStore.getState().activeFlowId).toBeNull();
      });

      rerender(<OnboardingHost appVersion="0.66.0" />);

      expect(
        screen.queryByText("New Connected Features & Privacy Review"),
      ).not.toBeInTheDocument();
      expect(currentConfig.acknowledged_privacy_services.feedback).toBe(true);
    });

    it("suppresses privacy_consent for the session when user defers after save failure", async () => {
      const initialConfig: any = {
        setup_complete: true,
        has_seen_dashboard: true,
        acknowledged_privacy_services: {
          share_shortener: true,
          app_updates: true,
          addon_updates: true,
          remote_media: true,
          social_sharing: true,
          weekly_vendors: true,
        },
        social_handle: "dragonborn",
        social_token: "tok",
        completed_onboarding: {},
        suppressed_prompts: {},
      };

      const sessionSuppressed: Record<string, boolean> = {};
      const failingUpdateConfig = vi
        .fn()
        .mockRejectedValue(new Error("SaveSettings failed"));
      const isSessionSuppressed = (k: string) => Boolean(sessionSuppressed[k]);
      const setSessionSuppressed = vi
        .fn()
        .mockImplementation((k: string, v: boolean) => {
          sessionSuppressed[k] = v;
        });

      (useSettingsStore as any).mockReturnValue({
        config: initialConfig,
        isPromptSuppressed: vi.fn().mockReturnValue(false),
        isSessionPromptSuppressed: isSessionSuppressed,
        updateConfig: failingUpdateConfig,
      });
      (useSettingsStore as any).getState = vi.fn().mockReturnValue({
        config: initialConfig,
        isPromptSuppressed: vi.fn().mockReturnValue(false),
        isSessionPromptSuppressed: isSessionSuppressed,
        updateConfig: failingUpdateConfig,
        setPromptSuppressed: mockSetPromptSuppressed,
        setSessionPromptSuppressed: setSessionSuppressed,
      });

      const { rerender } = render(<OnboardingHost appVersion="0.66.0" />);

      await waitFor(() => {
        expect(
          screen.getByText("New Connected Features & Privacy Review"),
        ).toBeInTheDocument();
      });

      fireEvent.click(
        screen.getByRole("button", { name: /save privacy preferences/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("SaveSettings failed");
      });
      expect(useOnboardingStore.getState().activeFlowId).toBe("privacy_consent");

      fireEvent.click(
        screen.getByRole("button", { name: /continue for this session/i }),
      );

      await waitFor(() => {
        expect(useOnboardingStore.getState().activeFlowId).toBeNull();
      });
      expect(setSessionSuppressed).toHaveBeenCalledWith("privacy_consent", true);

      rerender(<OnboardingHost appVersion="0.66.0" />);
      expect(
        screen.queryByText("New Connected Features & Privacy Review"),
      ).not.toBeInTheDocument();

      // Re-evaluating in the same session does not re-open
      useOnboardingStore.getState().evaluateFlows({
        config: initialConfig,
        appVersion: "0.66.0",
        isPromptSuppressed: () => false,
        isSessionPromptSuppressed: isSessionSuppressed,
      });
      expect(useOnboardingStore.getState().activeFlowId).toBeNull();
    });
  });
});
