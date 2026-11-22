import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FeedbackView } from "./FeedbackView";
import { usePrivacyService } from "../privacy/usePrivacyService";
import {
  GetFeedbackDefaults,
  PreviewFeedbackTicket,
  SubmitFeedbackTicket,
} from "../../wailsjs/go/main/App";
import { BrowserOpenURL } from "../../wailsjs/runtime/runtime";

vi.mock("../privacy/usePrivacyService", () => ({
  usePrivacyService: vi.fn(),
}));

vi.mock("../../wailsjs/go/main/App", () => ({
  GetFeedbackDefaults: vi.fn(),
  PreviewFeedbackTicket: vi.fn(),
  SubmitFeedbackTicket: vi.fn(),
}));

vi.mock("../../wailsjs/runtime/runtime", () => ({
  BrowserOpenURL: vi.fn(),
}));

describe("FeedbackView", () => {
  const defaultResponse = {
    app_version: "v0.65.3",
    submitted_at_iso: "2026-11-19T20:45:00Z",
    submitted_at_local: "2026-11-19 14:45:00 CST",
    os: "linux",
    arch: "amd64",
    os_version: "Fedora Linux 41",
    cpu_model: "AMD Ryzen 9 7950X",
    cpu_cores: 32,
    memory_gb: "64.0 GB",
    categories: [
      {
        id: "bug",
        label: "Bug Report",
        description: "Something in Mundus is broken.",
        gitlab_label: "bug",
      },
      {
        id: "issue",
        label: "Issue / Troubleshooting",
        description: "Need help with addon setup.",
        gitlab_label: "support",
      },
      {
        id: "suggestion",
        label: "Feature Suggestion",
        description: "Propose a new capability.",
        gitlab_label: "feature",
      },
    ],
    feedback_enabled: true,
    feedback_metadata_mode: "standard",
    include_version_info: true,
    include_system_info: true,
    include_diagnostics: false,
    contact_handle: "vestige",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (usePrivacyService as any).mockReturnValue(true);
    (GetFeedbackDefaults as any).mockResolvedValue(defaultResponse);
    (PreviewFeedbackTicket as any).mockImplementation(async (req: any) => ({
      formatted_title: `[${req.category}] ${req.title || "Feedback"}`,
      formatted_markdown: `Version: ${req.include_version_info ? "v0.65.3" : "Omitted"} | System: ${req.include_system_info ? "linux/amd64" : "Omitted"}`,
      gitlab_new_issue_url:
        "https://gitlab.com/bherville/apps/mundus/-/issues/new?issue%5Btitle%5D=Test",
      labels: ["user-feedback"],
      captured_fields: [],
    }));
    (SubmitFeedbackTicket as any).mockResolvedValue({
      issue_iid: 404,
      issue_url: "https://gitlab.com/bherville/apps/mundus/-/issues/404",
      title: "[Bug Report] Companion issue",
    });
  });

  it("auto-populates Mundus version, submit-time timestamp note, and hardware disclosure badges", async () => {
    render(<FeedbackView />);

    await waitFor(() => {
      expect(screen.getByText(/Version: v0\.65\.3/)).toBeInTheDocument();
      expect(
        screen.getByText(/Auto-captured on submit \(Local & UTC\)/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Platform: linux\/amd64 \(Fedora Linux 41\)/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/CPU: AMD Ryzen 9 7950X \(32 cores\)/),
      ).toBeInTheDocument();
      expect(screen.getByText(/Memory: 64\.0 GB/)).toBeInTheDocument();
    });

    expect(screen.queryByText(/Refresh Timestamp/i)).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("@vestige")).toBeInTheDocument();
  });

  it("allows unchecking local system and version info while still submitting feedback", async () => {
    render(<FeedbackView />);

    await waitFor(() => {
      expect(screen.getByText(/Version: v0\.65\.3/)).toBeInTheDocument();
    });

    const versionToggle = screen.getByTestId("toggle-include-version");
    const systemToggle = screen.getByTestId("toggle-include-system");

    fireEvent.click(systemToggle);
    fireEvent.click(versionToggle);

    expect(screen.getAllByText("Not Captured").length).toBeGreaterThanOrEqual(
      2,
    );

    fireEvent.change(screen.getByLabelText(/Summary \/ Title/i), {
      target: { value: "Search bar clears on focus" },
    });
    fireEvent.change(screen.getByLabelText(/^Details$/i), {
      target: {
        value: "Whenever I switch tabs and return, the search text disappears.",
      },
    });

    fireEvent.click(screen.getByTestId("submit-feedback-btn"));

    await waitFor(() => {
      expect(SubmitFeedbackTicket).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "bug",
          title: "Search bar clears on focus",
          include_version_info: false,
          include_system_info: false,
          app_version: "",
          submitted_at_iso: "",
          submitted_at_local: "",
          os: "",
          arch: "",
          os_version: "",
          cpu_model: "",
          cpu_cores: 0,
          memory_gb: "",
        }),
      );
      expect(screen.getByTestId("feedback-success-banner")).toBeInTheDocument();
      expect(
        screen.getByText(/Feedback Ticket #404 Created/),
      ).toBeInTheDocument();
    });
  });

  it("shows category dropdown options and toggles conditional reproduction fields", async () => {
    render(<FeedbackView />);

    await waitFor(() => {
      expect(GetFeedbackDefaults).toHaveBeenCalled();
    });

    // Initially bug -> Steps to Reproduce & Expected Behavior are visible
    expect(screen.getByLabelText(/Steps to Reproduce/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expected Behavior/i)).toBeInTheDocument();

    // Switch to suggestion -> conditional bug fields hidden
    fireEvent.change(screen.getByLabelText(/Feedback Category/i), {
      target: { value: "suggestion" },
    });

    expect(
      screen.queryByLabelText(/Steps to Reproduce/i),
    ).not.toBeInTheDocument();
  });

  it("disables direct network submission when feedback privacy service is off while preserving browser fallback", async () => {
    (usePrivacyService as any).mockReturnValue(false);
    render(<FeedbackView />);

    await waitFor(() => {
      expect(
        screen.getByTestId("feedback-privacy-disabled-notice"),
      ).toBeInTheDocument();
    });

    expect(screen.getByTestId("submit-feedback-btn")).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Summary \/ Title/i), {
      target: { value: "Offline feedback title" },
    });
    fireEvent.change(screen.getByLabelText(/^Details$/i), {
      target: { value: "Detailed offline feedback description for GitLab." },
    });

    fireEvent.click(screen.getByText(/Open Pre-Filled Ticket in GitLab/i));
    await waitFor(() => {
      expect(BrowserOpenURL).toHaveBeenCalledWith(
        expect.stringContaining(
          "https://gitlab.com/bherville/apps/mundus/-/issues/new",
        ),
      );
    });
  });

  it("displays Mundus Account and GitLab Linked attribution when available", async () => {
    vi.mocked(GetFeedbackDefaults).mockResolvedValueOnce({
      app_version: "v0.73.0",
      submitted_at_iso: "2026-11-22T18:00:00Z",
      submitted_at_local: "2026-11-22 12:00:00 CST",
      os: "linux",
      arch: "amd64",
      categories: [],
      feedback_enabled: true,
      feedback_metadata_mode: "standard",
      include_version_info: true,
      include_system_info: true,
      include_diagnostics: false,
      account_handle: "vestige",
      gitlab_linked: true,
    } as any);

    render(<FeedbackView />);

    await waitFor(() => {
      const banner = screen.getByTestId("feedback-attribution-banner");
      expect(banner).toHaveTextContent("@vestige");
      expect(banner).toHaveTextContent("GitLab Linked");
    });
  });
});
