import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("renders installed status", () => {
    render(<StatusBadge status="installed" />);
    const badge = screen.getByText("Installed");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")?.className).toContain("text-emerald-400");
  });

  it("renders update_ready status", () => {
    render(<StatusBadge status="update_ready" />);
    const badge = screen.getByText("Update Available");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")?.className).toContain("text-eso-gold");
  });

  it("renders available status", () => {
    render(<StatusBadge status="available" />);
    const badge = screen.getByText("Not Installed");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")?.className).toContain("text-blue-400");
  });

  it("renders upgrading status with bright green color styles", () => {
    render(<StatusBadge status="upgrading" />);
    const badge = screen.getByText("Upgrading");
    expect(badge).toBeInTheDocument();
    const span = badge.closest("span");
    expect(span?.className).toContain("bg-green-500/15");
    expect(span?.className).toContain("text-green-300");
    expect(span?.className).toContain("border-green-500/30");
    expect(span?.className).not.toContain("purple");

    const spinner = span?.querySelector(".animate-spin");
    expect(spinner).toBeInTheDocument();
    expect(spinner?.getAttribute("class")).toContain("text-green-400");
  });

  it("renders queued status", () => {
    render(<StatusBadge status="queued" />);
    const badge = screen.getByText("Queued");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")?.className).toContain("text-blue-400");
  });

  it("renders Unmanaged status", () => {
    render(<StatusBadge status="Unmanaged" />);
    const badge = screen.getByText("Unmanaged");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")?.className).toContain("text-gray-400");
  });

  it("returns null for unknown status", () => {
    const { container } = render(<StatusBadge status="unknown" />);
    expect(container.firstChild).toBeNull();
  });
});
