import React from "react";
import {
  Dialog,
  DialogPanel,
  DialogBackdrop,
} from "@headlessui/react";
import { X, ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { OnboardingFlowDefinition, OnboardingStepDefinition } from "./types";
import { HelpButton } from "../components/help/HelpButton";

interface OnboardingWizardShellProps {
  flow: OnboardingFlowDefinition;
  stepIndex: number;
  totalSteps: number;
  currentStepDef?: OnboardingStepDefinition;
  canProceed?: boolean;
  isSubmitting?: boolean;
  onNext: () => void;
  onBack: () => void;
  onComplete: () => void;
  onSkip: () => void;
  children: React.ReactNode;
}

export const OnboardingWizardShell: React.FC<OnboardingWizardShellProps> = ({
  flow,
  stepIndex,
  totalSteps,
  currentStepDef,
  canProceed = true,
  isSubmitting = false,
  onNext,
  onBack,
  onComplete,
  onSkip,
  children,
}) => {
  const isFullScreen = flow.mode === "fullscreen";
  const isLastStep = stepIndex >= totalSteps - 1;

  const Icon = currentStepDef?.icon || flow.icon || Sparkles;
  const helpTopicId = currentStepDef?.helpTopicId || flow.helpTopicId;

  const content = (
    <div
      className={`bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden relative flex flex-col ${
        isFullScreen ? "max-w-3xl w-full my-auto" : "max-w-2xl w-full my-auto"
      }`}
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />

      {/* Header */}
      <div className="p-6 border-b border-eso-charcoal flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-eso-charcoal rounded-xl text-eso-gold border border-eso-gold/20 flex-shrink-0">
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-display text-eso-light">
                {currentStepDef?.defaultTitle || flow.defaultTitle}
              </h2>
              {flow.badgeText && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-eso-gold/20 text-eso-gold font-semibold uppercase tracking-wider">
                  {flow.badgeText}
                </span>
              )}
            </div>
            <p className="text-xs text-eso-stone mt-0.5">
              {currentStepDef?.defaultSubtitle || flow.defaultSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {helpTopicId && <HelpButton topicId={helpTopicId} />}
          {flow.dismissible !== false && (
            <button
              type="button"
              onClick={onSkip}
              disabled={isSubmitting}
              aria-label="Close"
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Stepper Progress Indicator (for multi-step flows) */}
      {totalSteps > 1 && (
        <div className="px-6 py-2.5 bg-eso-charcoal/30 border-b border-eso-charcoal/50 flex items-center justify-center gap-2">
          {flow.steps?.map((step, idx) => {
            const isActive = idx === stepIndex;
            const isCompleted = idx < stepIndex;

            return (
              <React.Fragment key={step.id}>
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-eso-gold text-eso-navy shadow-sm"
                      : isCompleted
                        ? "bg-eso-charcoal text-eso-light"
                        : "bg-eso-charcoal/40 text-eso-stone/60"
                  }`}
                >
                  <span>{idx + 1}</span>
                  <span className="hidden sm:inline">{step.defaultTitle}</span>
                </div>
                {idx < totalSteps - 1 && (
                  <div className="w-4 h-0.5 bg-eso-charcoal/80" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Body Area */}
      <div className="p-6 overflow-y-auto max-h-[65vh]">{children}</div>

      {/* Footer Controls */}
      <div className="p-6 border-t border-eso-charcoal bg-eso-navy/60 flex items-center justify-between gap-3">
        {stepIndex > 0 ? (
          <button
            type="button"
            onClick={onBack}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-eso-charcoal"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        ) : flow.dismissible !== false ? (
          <button
            type="button"
            onClick={onSkip}
            disabled={isSubmitting}
            className="text-xs text-eso-stone hover:text-eso-light transition-colors font-medium px-2 py-1.5 cursor-pointer"
          >
            Skip for Now
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          {isLastStep ? (
            <button
              type="button"
              onClick={onComplete}
              disabled={!canProceed || isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-semibold rounded-xl shadow transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? "Completing..." : "Finish"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onNext}
              disabled={!canProceed || isSubmitting}
              className="flex items-center gap-2 px-5 py-2.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-semibold rounded-xl shadow transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (isFullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-eso-charcoal p-8 overflow-y-auto">
        {content}
      </div>
    );
  }

  return (
    <Dialog
      open={true}
      onClose={() => {
        if (flow.dismissible !== false) onSkip();
      }}
      className="relative z-50"
    >
      <DialogBackdrop className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        <DialogPanel as={React.Fragment}>{content}</DialogPanel>
      </div>
    </Dialog>
  );
};
