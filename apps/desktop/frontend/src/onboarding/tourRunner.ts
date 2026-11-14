import { driver, DriveStep, Config as DriverConfig } from "driver.js";
import "driver.js/dist/driver.css";
import { OnboardingTourStep } from "./types";

const ESO_TOUR_STYLES = `
.driver-popover.eso-tour-popover {
  background-color: #1F2127 !important;
  color: #E8E9F3 !important;
  border: 1px solid #C89B3C !important;
  border-radius: 0.75rem !important;
  padding: 1.25rem !important;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.7), 0 8px 10px -6px rgba(0, 0, 0, 0.7) !important;
  max-width: 360px !important;
}

.driver-popover.eso-tour-popover .driver-popover-title {
  color: #C89B3C !important;
  font-family: inherit !important;
  font-size: 1rem !important;
  font-weight: 700 !important;
  margin-bottom: 0.5rem !important;
}

.driver-popover.eso-tour-popover .driver-popover-description {
  color: #9CA3AF !important;
  font-size: 0.8125rem !important;
  line-height: 1.4 !important;
  margin-bottom: 1rem !important;
}

.driver-popover.eso-tour-popover .driver-popover-footer {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  margin-top: 0.75rem !important;
}

.driver-popover.eso-tour-popover .driver-popover-progress-text {
  font-size: 0.75rem !important;
  color: #6B7280 !important;
  font-family: monospace !important;
}

.driver-popover.eso-tour-popover button {
  border-radius: 0.375rem !important;
  padding: 0.375rem 0.75rem !important;
  font-size: 0.75rem !important;
  font-weight: 600 !important;
  transition: all 0.2s ease !important;
  cursor: pointer !important;
}

.driver-popover.eso-tour-popover .driver-popover-next-btn {
  background-color: #C89B3C !important;
  color: #1F2127 !important;
  border: none !important;
}

.driver-popover.eso-tour-popover .driver-popover-next-btn:hover {
  background-color: #A37E30 !important;
}

.driver-popover.eso-tour-popover .driver-popover-prev-btn {
  background-color: #2D3139 !important;
  color: #E8E9F3 !important;
  border: 1px solid #3F4450 !important;
}

.driver-popover.eso-tour-popover .driver-popover-close-btn {
  color: #9CA3AF !important;
}

.driver-popover.eso-tour-popover .driver-popover-close-btn:hover {
  color: #E8E9F3 !important;
}
`;

let styleElement: HTMLStyleElement | null = null;

function ensureStylesInjected() {
  if (typeof document === "undefined" || styleElement) return;
  styleElement = document.createElement("style");
  styleElement.setAttribute("data-source", "mundus-tour-styles");
  styleElement.textContent = ESO_TOUR_STYLES;
  document.head.appendChild(styleElement);
}

export function runTour(
  tourSteps: OnboardingTourStep[],
  options?: {
    onComplete?: () => void;
    onDestroyed?: () => void;
  },
) {
  ensureStylesInjected();

  const steps: DriveStep[] = tourSteps.map((step) => ({
    element: step.element,
    popover: {
      title: step.defaultTitle,
      description: step.defaultDesc,
      side: step.side || "bottom",
      align: step.align || "center",
      popoverClass: "eso-tour-popover",
    },
  }));

  const driverObj = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    steps,
    onDestroyed: () => {
      options?.onDestroyed?.();
    },
    onDestroyStarted: () => {
      options?.onComplete?.();
      driverObj.destroy();
    },
  });

  driverObj.drive();
  return driverObj;
}
