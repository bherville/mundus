import { create } from "zustand";
import { OnboardingContext, OnboardingFlowDefinition } from "./types";
import { getAllFlows, getFlowDefinition } from "./registry";
import { useSettingsStore } from "../stores/settingsStore";
import { runTour } from "./tourRunner";

interface OnboardingStoreState {
  activeFlowId: string | null;
  activeStepIndex: number;
  queuedFlowIds: string[];
  activeTourDriver: any | null;

  evaluateFlows: (ctx: OnboardingContext) => void;
  triggerFlow: (flowId: string) => void;
  nextStep: () => void;
  prevStep: () => void;
  completeActiveFlow: (patch?: Record<string, any>) => Promise<void>;
  dismissActiveFlow: (mode?: "session" | "permanent") => Promise<void>;
}

let inFlightCompletion: { flowId: string; promise: Promise<void> } | null = null;

function scheduleTourIfActive(
  flowId: string,
  tourSteps: OnboardingFlowDefinition["tourSteps"],
  get: () => OnboardingStoreState,
  set: (partial: Partial<OnboardingStoreState>) => void,
) {
  if (!tourSteps) return;
  setTimeout(() => {
    if (get().activeFlowId !== flowId) return;
    const driver = runTour(tourSteps, {
      onComplete: () => {
        void get().completeActiveFlow();
      },
      onDestroyed: () => {
        set({ activeTourDriver: null });
      },
    });
    set({ activeTourDriver: driver });
  }, 300);
}

function advanceQueue(
  get: () => OnboardingStoreState,
  set: (partial: Partial<OnboardingStoreState>) => void,
) {
  const { queuedFlowIds } = get();
  if (queuedFlowIds.length > 0) {
    const [nextFlowId, ...remaining] = queuedFlowIds;
    set({
      activeFlowId: nextFlowId,
      activeStepIndex: 0,
      queuedFlowIds: remaining,
      activeTourDriver: null,
    });

    const nextFlow = getFlowDefinition(nextFlowId);
    if (nextFlow?.mode === "tour" && nextFlow.tourSteps) {
      scheduleTourIfActive(nextFlowId, nextFlow.tourSteps, get, set);
    }
  } else {
    set({
      activeFlowId: null,
      activeStepIndex: 0,
      queuedFlowIds: [],
      activeTourDriver: null,
    });
  }
}

export const useOnboardingStore = create<OnboardingStoreState>((set, get) => ({
  activeFlowId: null,
  activeStepIndex: 0,
  queuedFlowIds: [],
  activeTourDriver: null,

  evaluateFlows: (ctx: OnboardingContext) => {
    // If a flow is currently active, don't interrupt
    if (get().activeFlowId) return;

    const allFlows = getAllFlows();
    const triggered = allFlows
      .filter((flow) => flow.shouldTrigger(ctx))
      .sort((a, b) => a.priority - b.priority);

    if (triggered.length === 0) return;

    const [first, ...rest] = triggered;
    set({
      activeFlowId: first.id,
      activeStepIndex: 0,
      queuedFlowIds: rest.map((f) => f.id),
    });

    // If it's a tour, launch it immediately
    if (first.mode === "tour" && first.tourSteps) {
      scheduleTourIfActive(first.id, first.tourSteps, get, set);
    }
  },

  triggerFlow: (flowId: string) => {
    const flow = getFlowDefinition(flowId);
    if (!flow) return;

    // Terminate existing tour if running
    get().activeTourDriver?.destroy?.();

    set({
      activeFlowId: flow.id,
      activeStepIndex: 0,
      activeTourDriver: null,
    });

    if (flow.mode === "tour" && flow.tourSteps) {
      scheduleTourIfActive(flow.id, flow.tourSteps, get, set);
    }
  },

  nextStep: () => {
    const { activeFlowId, activeStepIndex } = get();
    if (!activeFlowId) return;
    const flow = getFlowDefinition(activeFlowId);
    const totalSteps = flow?.steps?.length || 1;
    if (activeStepIndex < totalSteps - 1) {
      set({ activeStepIndex: activeStepIndex + 1 });
    }
  },

  prevStep: () => {
    const { activeStepIndex } = get();
    if (activeStepIndex > 0) {
      set({ activeStepIndex: activeStepIndex - 1 });
    }
  },

  completeActiveFlow: async (patch?: Record<string, any>) => {
    const { activeFlowId, activeTourDriver } = get();
    activeTourDriver?.destroy?.();

    if (!activeFlowId) return;
    if (inFlightCompletion && inFlightCompletion.flowId === activeFlowId) {
      return inFlightCompletion.promise;
    }

    const flowId = activeFlowId;
    const run = (async () => {
      const flow = getFlowDefinition(flowId);
      const { config, updateConfig } = useSettingsStore.getState();
      const completedOnboarding = {
        ...(config?.completed_onboarding || {}),
        [flowId]: new Date().toISOString(),
      };

      const finalPatch: Record<string, any> = {
        completed_onboarding: completedOnboarding,
        ...(patch || {}),
      };

      if (config && flow?.markCompletedPatch) {
        Object.assign(
          finalPatch,
          flow.markCompletedPatch({
            config,
            appVersion: "",
            isPromptSuppressed: (k) => Boolean(config.suppressed_prompts?.[k]),
            isSessionPromptSuppressed: () => false,
          }),
        );
      }

      try {
        await updateConfig(finalPatch);
      } catch (err) {
        if (patch && Object.keys(patch).length > 0) {
          throw err;
        }
        // Secondary completed_onboarding timestamp write failed; still advance if flow was already saved
      }

      if (get().activeFlowId === flowId) {
        advanceQueue(get, set);
      }
    })();

    inFlightCompletion = { flowId, promise: run };
    try {
      await run;
    } finally {
      if (inFlightCompletion?.promise === run) {
        inFlightCompletion = null;
      }
    }
  },

  dismissActiveFlow: async (mode: "session" | "permanent" = "session") => {
    const { activeFlowId, activeTourDriver } = get();
    activeTourDriver?.destroy?.();

    if (!activeFlowId) return;
    const flow = getFlowDefinition(activeFlowId);

    const { setPromptSuppressed, setSessionPromptSuppressed } =
      useSettingsStore.getState();

    const key = flow?.suppressionKey || activeFlowId;
    if (mode === "permanent") {
      await setPromptSuppressed(key, true);
    } else {
      setSessionPromptSuppressed(key, true);
    }

    advanceQueue(get, set);
  },
}));
