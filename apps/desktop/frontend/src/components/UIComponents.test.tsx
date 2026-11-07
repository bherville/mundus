import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  LoadingView,
  ErrorBox,
  EmptyState,
  ToggleSwitch,
} from "./UIComponents";
import { Search } from "lucide-react"; // Some icon for testing

describe("UIComponents", () => {
  describe("LoadingView", () => {
    it("renders without message", () => {
      render(<LoadingView />);
      // We check for the presence of the div wrapping the loader, but it's easier to use a test id or role if added.
      // Since it's just visual, let's just make sure it renders without crashing.
      const el = document.querySelector(".animate-spin");
      expect(el).toBeInTheDocument();
    });

    it("renders with message", () => {
      render(<LoadingView message="Loading addons..." />);
      expect(screen.getByText("Loading addons...")).toBeInTheDocument();
    });
  });

  describe("ErrorBox", () => {
    it("renders error without prefix", () => {
      render(<ErrorBox error="Failed to load" />);
      expect(screen.getByText("Failed to load")).toBeInTheDocument();
    });

    it("renders error with prefix", () => {
      render(<ErrorBox error="Network error" prefix="Error" />);
      expect(screen.getByText("Error: Network error")).toBeInTheDocument();
    });
  });

  describe("EmptyState", () => {
    it("renders title, message, and icon", () => {
      render(
        <EmptyState
          icon={Search}
          title="No results"
          message="Try a different search."
        />,
      );
      expect(screen.getByText("No results")).toBeInTheDocument();
      expect(screen.getByText("Try a different search.")).toBeInTheDocument();
      // Icon check
      expect(document.querySelector(".lucide-search")).toBeInTheDocument();
    });

    it("renders children", () => {
      render(
        <EmptyState icon={Search} title="Title" message="Message">
          <button>Action</button>
        </EmptyState>,
      );
      expect(
        screen.getByRole("button", { name: "Action" }),
      ).toBeInTheDocument();
    });
  });

  describe("ToggleSwitch", () => {
    it("renders enabled (active) state with green background", () => {
      const handleToggle = () => {};
      render(
        <ToggleSwitch
          isEnabled={true}
          isToggling={false}
          onToggle={handleToggle}
        />,
      );
      const btn = screen.getByRole("button");
      expect(btn).toBeInTheDocument();
      expect(btn.className).toContain("bg-green-500");
    });

    it("renders disabled (not active) state with red background", () => {
      const handleToggle = () => {};
      render(
        <ToggleSwitch
          isEnabled={false}
          isToggling={false}
          onToggle={handleToggle}
        />,
      );
      const btn = screen.getByRole("button");
      expect(btn).toBeInTheDocument();
      expect(btn.className).toContain("bg-red-500");
    });

    it("applies optional custom className and default isToggling false", () => {
      const handleToggle = () => {};
      render(
        <ToggleSwitch
          isEnabled={true}
          onToggle={handleToggle}
          className="custom-class"
        />,
      );
      const btn = screen.getByRole("button");
      expect(btn.className).toContain("custom-class");
      expect(btn.hasAttribute("disabled")).toBe(false);
    });

    it("calls onToggle on click", () => {
      let clicked = false;
      const handleToggle = () => {
        clicked = true;
      };
      render(
        <ToggleSwitch
          isEnabled={true}
          isToggling={false}
          onToggle={handleToggle}
        />,
      );
      screen.getByRole("button").click();
      expect(clicked).toBe(true);
    });

    it("renders loading state when toggling", () => {
      const handleToggle = () => {};
      render(
        <ToggleSwitch
          isEnabled={true}
          isToggling={true}
          onToggle={handleToggle}
        />,
      );
      const btn = screen.getByRole("button");
      expect(btn.hasAttribute("disabled")).toBe(true);
      expect(document.querySelector(".animate-spin")).toBeInTheDocument();
    });
  });
});
