import React, { useState, useEffect, useCallback } from "react";
import {
  MessageSquarePlus,
  Send,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Lock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  GetFeedbackDefaults,
  PreviewFeedbackTicket,
  SubmitFeedbackTicket,
} from "../../wailsjs/go/main/App";
import { feedback } from "../../wailsjs/go/models";
import { BrowserOpenURL } from "../../wailsjs/runtime/runtime";
import { HelpButton } from "../components/help/HelpButton";
import { usePrivacyService } from "../privacy/usePrivacyService";

const FALLBACK_CATEGORIES: feedback.CategoryOption[] = [
  new feedback.CategoryOption({
    id: "bug",
    label: "Bug Report",
    description:
      "Something in Mundus is broken, crashing, or behaving unexpectedly.",
    gitlab_label: "bug",
  }),
  new feedback.CategoryOption({
    id: "issue",
    label: "Issue / Troubleshooting",
    description:
      "Need help with addon setup, scopes, backups, or configuration.",
    gitlab_label: "support",
  }),
  new feedback.CategoryOption({
    id: "suggestion",
    label: "Feature Suggestion",
    description: "Propose a new capability, integration, or workflow addition.",
    gitlab_label: "feature",
  }),
  new feedback.CategoryOption({
    id: "ui_ux",
    label: "UI / UX Improvement",
    description:
      "Visual polish, layout, readability, accessibility, or usability feedback.",
    gitlab_label: "enhancement",
  }),
  new feedback.CategoryOption({
    id: "other",
    label: "Other Feedback",
    description: "General comments, documentation feedback, or questions.",
    gitlab_label: "user-feedback",
  }),
];

export function FeedbackView() {
  const isFeedbackNetworkEnabled = usePrivacyService("feedback");

  const [defaults, setDefaults] = useState<feedback.DefaultsResponse | null>(
    null,
  );
  const [categories, setCategories] =
    useState<feedback.CategoryOption[]>(FALLBACK_CATEGORIES);

  // Form fields
  const [category, setCategory] = useState<string>("bug");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [stepsToReproduce, setStepsToReproduce] = useState<string>("");
  const [expectedBehavior, setExpectedBehavior] = useState<string>("");
  const [contactHandle, setContactHandle] = useState<string>("");

  // Granular privacy capture toggles
  const [includeVersionInfo, setIncludeVersionInfo] = useState<boolean>(true);
  const [includeSystemInfo, setIncludeSystemInfo] = useState<boolean>(true);
  const [includeDiagnostics, setIncludeDiagnostics] = useState<boolean>(false);

  // Preview & submission state
  const [preview, setPreview] = useState<feedback.TicketPreview | null>(null);
  const [showMarkdownPreview, setShowMarkdownPreview] =
    useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState<boolean>(false);
  const [submittedTicket, setSubmittedTicket] =
    useState<feedback.SubmitResponse | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const displaySpec =
    typeof window !== "undefined" &&
    window.screen?.width &&
    window.screen?.height
      ? `${window.screen.width}x${window.screen.height} (${window.devicePixelRatio || 1}x)`
      : "";

  const loadDefaults = useCallback(async (preserveToggles = false) => {
    try {
      const def = await GetFeedbackDefaults();
      setDefaults(def);
      if (def.categories && def.categories.length > 0) {
        setCategories(def.categories);
      }
      if (!preserveToggles) {
        setIncludeVersionInfo(def.include_version_info);
        setIncludeSystemInfo(def.include_system_info);
        setIncludeDiagnostics(def.include_diagnostics);
        if (def.contact_handle) {
          setContactHandle(`@${def.contact_handle.replace(/^@/, "")}`);
        }
      }
    } catch (err: any) {
      toast.error(
        `Failed to load feedback metadata: ${err?.message || String(err)}`,
      );
    }
  }, []);

  useEffect(() => {
    loadDefaults(false);
  }, [loadDefaults]);

  const buildRequestPayload = useCallback((): feedback.TicketRequest => {
    return new feedback.TicketRequest({
      category,
      title: title.trim(),
      description: description.trim(),
      steps_to_reproduce: stepsToReproduce.trim(),
      expected_behavior: expectedBehavior.trim(),
      contact_handle: contactHandle.trim(),
      include_version_info: includeVersionInfo,
      include_system_info: includeSystemInfo,
      include_diagnostics: includeDiagnostics,
      app_version: includeVersionInfo ? defaults?.app_version || "" : "",
      submitted_at_iso: "",
      submitted_at_local: "",
      os: includeSystemInfo ? defaults?.os || "" : "",
      arch: includeSystemInfo ? defaults?.arch || "" : "",
      os_version: includeSystemInfo ? defaults?.os_version || "" : "",
      cpu_model: includeSystemInfo ? defaults?.cpu_model || "" : "",
      cpu_cores: includeSystemInfo ? defaults?.cpu_cores || 0 : 0,
      memory_gb: includeSystemInfo ? defaults?.memory_gb || "" : "",
      display: includeSystemInfo ? displaySpec : "",
    });
  }, [
    category,
    title,
    description,
    stepsToReproduce,
    expectedBehavior,
    contactHandle,
    includeVersionInfo,
    includeSystemInfo,
    includeDiagnostics,
    defaults,
    displaySpec,
  ]);

  useEffect(() => {
    let cancelled = false;
    const req = buildRequestPayload();
    PreviewFeedbackTicket(req)
      .then((res) => {
        if (!cancelled) {
          setPreview(res);
        }
      })
      .catch(() => {
        // Non-blocking preview error
      });
    return () => {
      cancelled = true;
    };
  }, [buildRequestPayload]);

  const selectedCategoryObj =
    categories.find((c) => c.id === category) || categories[0];

  const isBugOrIssue = category === "bug" || category === "issue";

  const validateForm = (): string | null => {
    if (title.trim().length < 3) {
      return "Please enter a summary title (at least 3 characters).";
    }
    if (description.trim().length < 10) {
      return "Please provide a detailed description (at least 10 characters).";
    }
    return null;
  };

  const handleSubmitDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validationErr = validateForm();
    if (validationErr) {
      setSubmitError(validationErr);
      toast.error(validationErr);
      return;
    }

    if (!isFeedbackNetworkEnabled) {
      const msg =
        "Direct feedback submission is disabled in Privacy Settings. Use 'Open Pre-Filled Ticket in GitHub' or 'Copy Ticket Markdown' below.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await SubmitFeedbackTicket(buildRequestPayload());
      setSubmittedTicket(res);
      toast.success(`Feedback ticket #${res.issue_iid} submitted!`);
    } catch (err: any) {
      const msg = err?.message || String(err);
      setSubmitError(msg);
      toast.error(`Failed to submit ticket: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenGitLab = async () => {
    const validationErr = validateForm();
    if (validationErr) {
      setSubmitError(validationErr);
      toast.error(validationErr);
      return;
    }
    const fresh = await PreviewFeedbackTicket(buildRequestPayload());
    if (fresh?.gitlab_new_issue_url) {
      BrowserOpenURL(fresh.gitlab_new_issue_url);
    }
  };

  const handleCopyMarkdown = async () => {
    const fresh = await PreviewFeedbackTicket(buildRequestPayload());
    const md = fresh?.formatted_markdown || preview?.formatted_markdown;
    if (md) {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      toast.success("Formatted feedback Markdown copied to clipboard");
      setTimeout(() => setCopiedMarkdown(false), 2000);
    }
  };

  const handleResetAfterSuccess = () => {
    setSubmittedTicket(null);
    setTitle("");
    setDescription("");
    setStepsToReproduce("");
    setExpectedBehavior("");
    setSubmitError(null);
    loadDefaults(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-eso-charcoal">
        <div>
          <h1 className="text-3xl font-display text-eso-light flex items-center gap-3">
            <MessageSquarePlus className="w-8 h-8 text-eso-gold" />
            <span>Feedback & Bug Reports</span>
            <HelpButton topicId="troubleshooting-and-performance#submitting-feedback" />
          </h1>
          <p className="text-eso-stone text-sm mt-1">
            Submit bugs, troubleshooting issues, or feature suggestions directly
            from Mundus with transparent privacy controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            window.location.hash = "#/settings/privacy";
          }}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-eso-charcoal/60 hover:bg-eso-charcoal text-xs font-medium text-eso-light border border-eso-charcoal-light/40 hover:border-eso-gold/50 transition-colors cursor-pointer self-start"
        >
          <Lock className="w-3.5 h-3.5 text-eso-gold" />
          <span>Privacy Preferences</span>
        </button>
      </div>

      {/* Submitted Confirmation Banner */}
      {submittedTicket && (
        <div
          data-testid="feedback-success-banner"
          className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-emerald-300">
                Feedback Ticket #{submittedTicket.issue_iid} Created
              </h2>
              <p className="text-xs text-emerald-100/80 mt-1">
                {submittedTicket.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {submittedTicket.issue_url && (
              <button
                type="button"
                onClick={() => BrowserOpenURL(submittedTicket.issue_url)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>View Ticket on GitHub</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleResetAfterSuccess}
              className="px-3 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-medium transition-colors cursor-pointer"
            >
              Submit Another
            </button>
          </div>
        </div>
      )}

      {/* Privacy Opt-Out Notice when direct network submission is disabled */}
      {!isFeedbackNetworkEnabled && (
        <div
          data-testid="feedback-privacy-disabled-notice"
          className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-200">
                Direct In-App Submission Disabled in Privacy Settings
              </h3>
              <p className="text-xs text-amber-100/70 mt-0.5">
                Mundus will not transmit feedback over the network while{" "}
                <code className="text-amber-300">feedback_enabled</code> is off.
                You can still prepare a ticket below and open it in your browser
                or copy the Markdown.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/settings/privacy";
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold shrink-0 cursor-pointer"
          >
            Open Privacy Settings
          </button>
        </div>
      )}

      {/* Reporter Attribution Banner */}
      {defaults && (
        <div
          data-testid="feedback-attribution-banner"
          className="bg-eso-navy/60 border border-eso-charcoal rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-xs text-eso-stone">
            {defaults.account_handle ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Submitting as{" "}
                  <strong className="text-eso-light font-mono">
                    @{defaults.account_handle}
                  </strong>
                </span>
                {defaults.gitlab_linked ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-700/50 text-[11px] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    GitLab Linked
                  </span>
                ) : (
                  <span className="text-eso-stone/80">
                    (Link GitLab in Account &amp; Sync to attach your GitLab
                    profile)
                  </span>
                )}
              </div>
            ) : (
              <span>
                Submitting anonymously. Sign in with your Mundus Account (or
                link GitLab) in <strong>Account &amp; Sync</strong> to attach
                your identity.
              </span>
            )}
          </div>
          {!defaults.gitlab_linked && (
            <button
              type="button"
              onClick={() => {
                window.location.hash = "#/settings/account";
              }}
              className="px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold border border-eso-charcoal-light/40 text-xs font-semibold shrink-0 cursor-pointer"
            >
              {defaults.account_handle ? "Link GitLab" : "Account & Sync"}
            </button>
          )}
        </div>
      )}

      {/* Captured Information & Privacy Disclosure Card */}
      <section
        aria-label="Captured Information and Privacy Controls"
        className="bg-eso-navy/70 border border-eso-charcoal rounded-xl overflow-hidden shadow-lg"
      >
        <div className="p-5 border-b border-eso-charcoal flex items-start gap-3">
          <div className="p-2 bg-eso-charcoal rounded-lg shrink-0">
            <ShieldCheck className="w-5 h-5 text-eso-gold" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-eso-light">
              What Information Is Captured &amp; Submitted
            </h2>
            <p className="text-xs text-eso-stone mt-0.5">
              Mundus automatically inserts your app version and captures the
              exact date and time when you submit so you don&apos;t get asked
              for it later. Uncheck any item below to omit local information and
              still submit feedback.
            </p>
          </div>
        </div>

        <div className="p-5 space-y-3">
          {/* Toggle 1: Mundus Version & Date/Time */}
          <label className="flex items-start justify-between gap-4 p-3.5 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal hover:border-eso-charcoal-light/60 transition-colors cursor-pointer">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={includeVersionInfo}
                onChange={(e) => setIncludeVersionInfo(e.target.checked)}
                data-testid="toggle-include-version"
                className="mt-1 h-4 w-4 accent-eso-gold rounded cursor-pointer"
              />
              <div>
                <div className="text-sm font-semibold text-eso-light">
                  Include Mundus Version &amp; Submission Date/Time
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  Automatically inserts your current app version and records the
                  submission timestamp (local &amp; UTC) when you click submit.
                </p>
                <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-gold">
                    Version: {defaults?.app_version || "..."}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-light">
                    Date &amp; Time: Auto-captured on submit (Local &amp; UTC)
                  </span>
                </div>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                includeVersionInfo
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-eso-charcoal text-eso-stone border border-eso-charcoal-light/30"
              }`}
            >
              {includeVersionInfo ? "Included" : "Not Captured"}
            </span>
          </label>

          {/* Toggle 2: Local Platform & Hardware Info */}
          <label className="flex items-start justify-between gap-4 p-3.5 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal hover:border-eso-charcoal-light/60 transition-colors cursor-pointer">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={includeSystemInfo}
                onChange={(e) => setIncludeSystemInfo(e.target.checked)}
                data-testid="toggle-include-system"
                className="mt-1 h-4 w-4 accent-eso-gold rounded cursor-pointer"
              />
              <div>
                <div className="text-sm font-semibold text-eso-light">
                  Include Local Platform &amp; Hardware Info
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  Helps diagnose OS-specific, performance, and scaling issues.
                  Uncheck if you prefer not to share local system or hardware
                  details.
                </p>
                <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-light">
                    Platform:{" "}
                    {defaults
                      ? `${defaults.os}/${defaults.arch}${defaults.os_version ? ` (${defaults.os_version})` : ""}`
                      : "..."}
                  </span>
                  {defaults?.cpu_cores ? (
                    <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-light">
                      CPU:{" "}
                      {defaults.cpu_model
                        ? `${defaults.cpu_model} (${defaults.cpu_cores} cores)`
                        : `${defaults.cpu_cores} cores`}
                    </span>
                  ) : null}
                  {defaults?.memory_gb ? (
                    <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-light">
                      Memory: {defaults.memory_gb}
                    </span>
                  ) : null}
                  {displaySpec ? (
                    <span className="px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal text-eso-stone">
                      Display: {displaySpec}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                includeSystemInfo
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-eso-charcoal text-eso-stone border border-eso-charcoal-light/30"
              }`}
            >
              {includeSystemInfo ? "Included" : "Not Captured"}
            </span>
          </label>

          {/* Toggle 3: Redacted Diagnostics Summary */}
          <label className="flex items-start justify-between gap-4 p-3.5 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal hover:border-eso-charcoal-light/60 transition-colors cursor-pointer">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={includeDiagnostics}
                onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                data-testid="toggle-include-diagnostics"
                className="mt-1 h-4 w-4 accent-eso-gold rounded cursor-pointer"
              />
              <div>
                <div className="text-sm font-semibold text-eso-light">
                  Attach Redacted Addon &amp; Diagnostic Summary (Optional)
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  Attaches installed/enabled addon counts, companion addon
                  status, load impact score, and up to 3 recent Lua error
                  previews. Local usernames and file paths are automatically
                  redacted.
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                includeDiagnostics
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-eso-charcoal text-eso-stone border border-eso-charcoal-light/30"
              }`}
            >
              {includeDiagnostics ? "Included" : "Not Captured"}
            </span>
          </label>
        </div>
      </section>

      {/* Main Feedback Form */}
      <form
        onSubmit={handleSubmitDirect}
        className="bg-eso-navy/70 border border-eso-charcoal rounded-xl p-6 space-y-5 shadow-lg"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Category Dropdown */}
          <div>
            <label
              htmlFor="feedback-category"
              className="block text-sm font-semibold text-eso-light mb-1.5"
            >
              Feedback Category
            </label>
            <div className="relative">
              <select
                id="feedback-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full appearance-none bg-eso-charcoal border border-eso-charcoal-light rounded-lg pl-3.5 pr-9 py-2.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold cursor-pointer"
              >
                {categories.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-eso-charcoal text-eso-light"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-eso-stone absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {selectedCategoryObj && (
              <p className="text-xs text-eso-stone mt-1.5">
                {selectedCategoryObj.description}
              </p>
            )}
          </div>

          {/* Optional Contact / Handle */}
          <div>
            <label
              htmlFor="feedback-contact"
              className="block text-sm font-semibold text-eso-light mb-1.5"
            >
              Contact / @Handle{" "}
              <span className="text-xs font-normal text-eso-stone">
                (Optional)
              </span>
            </label>
            <input
              id="feedback-contact"
              type="text"
              maxLength={64}
              value={contactHandle}
              onChange={(e) => setContactHandle(e.target.value)}
              placeholder="@handle or GitLab username if you'd like follow-up"
              className="w-full bg-eso-charcoal/70 border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold"
            />
          </div>
        </div>

        {/* Summary Title */}
        <div>
          <label
            htmlFor="feedback-title"
            className="block text-sm font-semibold text-eso-light mb-1.5"
          >
            Summary / Title
          </label>
          <input
            id="feedback-title"
            type="text"
            maxLength={200}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Brief one-line summary of the bug, issue, or suggestion"
            className="w-full bg-eso-charcoal/70 border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold"
          />
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="feedback-description"
            className="block text-sm font-semibold text-eso-light mb-1.5"
          >
            Details
          </label>
          <textarea
            id="feedback-description"
            rows={5}
            maxLength={10000}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, what you were trying to do, or your idea in detail..."
            className="w-full bg-eso-charcoal/70 border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold resize-y"
          />
        </div>

        {/* Conditional Bug / Issue fields */}
        {isBugOrIssue && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label
                htmlFor="feedback-steps"
                className="block text-sm font-semibold text-eso-light mb-1.5"
              >
                Steps to Reproduce{" "}
                <span className="text-xs font-normal text-eso-stone">
                  (Optional)
                </span>
              </label>
              <textarea
                id="feedback-steps"
                rows={3}
                maxLength={4000}
                value={stepsToReproduce}
                onChange={(e) => setStepsToReproduce(e.target.value)}
                placeholder="1. Open Addon Profiles&#10;2. Click Apply..."
                className="w-full bg-eso-charcoal/70 border border-eso-charcoal-light rounded-lg px-3.5 py-2 text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold resize-y"
              />
            </div>
            <div>
              <label
                htmlFor="feedback-expected"
                className="block text-sm font-semibold text-eso-light mb-1.5"
              >
                Expected Behavior{" "}
                <span className="text-xs font-normal text-eso-stone">
                  (Optional)
                </span>
              </label>
              <textarea
                id="feedback-expected"
                rows={3}
                maxLength={4000}
                value={expectedBehavior}
                onChange={(e) => setExpectedBehavior(e.target.value)}
                placeholder="Describe what you expected to happen instead..."
                className="w-full bg-eso-charcoal/70 border border-eso-charcoal-light rounded-lg px-3.5 py-2 text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold resize-y"
              />
            </div>
          </div>
        )}

        {/* Live Ticket Payload Preview Accordion */}
        <div className="border border-eso-charcoal rounded-xl overflow-hidden bg-eso-charcoal/20">
          <button
            type="button"
            onClick={() => setShowMarkdownPreview((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-eso-light hover:bg-eso-charcoal/40 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {showMarkdownPreview ? (
                <EyeOff className="w-4 h-4 text-eso-gold" />
              ) : (
                <Eye className="w-4 h-4 text-eso-gold" />
              )}
              <span>Preview Exact Submitted Ticket Payload</span>
            </span>
            {showMarkdownPreview ? (
              <ChevronUp className="w-4 h-4 text-eso-stone" />
            ) : (
              <ChevronDown className="w-4 h-4 text-eso-stone" />
            )}
          </button>
          {showMarkdownPreview && (
            <div className="p-4 border-t border-eso-charcoal bg-eso-navy/80 space-y-2">
              <div className="text-xs text-eso-stone">
                <strong className="text-eso-light">Ticket Title:</strong>{" "}
                {preview?.formatted_title ||
                  `[${selectedCategoryObj?.label || "Feedback"}] ${title || "Feedback"}`}
              </div>
              <pre
                data-testid="feedback-markdown-preview"
                className="text-xs font-mono text-eso-light whitespace-pre-wrap bg-eso-charcoal/60 p-3 rounded-lg border border-eso-charcoal overflow-x-auto"
              >
                {preview?.formatted_markdown || "Building preview..."}
              </pre>
            </div>
          )}
        </div>

        {/* Inline Error Message */}
        {submitError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-eso-charcoal">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold border border-eso-charcoal-light/40 transition-colors cursor-pointer"
            >
              {copiedMarkdown ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4 text-eso-gold" />
              )}
              <span>
                {copiedMarkdown ? "Copied Markdown" : "Copy Ticket Markdown"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenGitLab}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold border border-eso-charcoal-light/40 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-eso-gold" />
              <span>Open Pre-Filled Ticket in GitHub</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !isFeedbackNetworkEnabled}
            data-testid="submit-feedback-btn"
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-sm font-bold transition-colors shadow-lg shadow-eso-gold/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {isSubmitting ? "Submitting..." : "Submit Feedback Ticket"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
