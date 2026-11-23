import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { WhatsNewModal } from "./WhatsNewModal";
import { useSettingsStore } from "../stores/settingsStore";
import { useHelpStore } from "../stores/helpStore";
import { store } from "../../wailsjs/go/models";
import "../i18n/config";

// Mock App bindings
vi.mock("../../wailsjs/go/main/App", () => ({
  GetAppChangelog: vi.fn().mockResolvedValue(`
# Changelog

## 1.2.0

### Minor Changes

- 1234567: Added awesome new feature

### Patch Changes

- abcdef0: Fixed a minor bug
`),
  SaveSettings: vi.fn().mockResolvedValue(undefined),
  GetSettings: vi.fn().mockResolvedValue({}),
  GetActiveContext: vi.fn().mockResolvedValue("Live"),
}));

describe("WhatsNewModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: new store.Config({
        suppressed_prompts: {},
      }),
      sessionSuppressedPrompts: {},
    });
  });

  it("renders release highlights and dismissal options", async () => {
    render(<WhatsNewModal isOpen={true} version="1.2.0" onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("What's New in Mundus")).toBeInTheDocument();
      expect(screen.getByText("Added awesome new feature")).toBeInTheDocument();
    });

    const select = screen.getByLabelText(
      "After future updates:",
    ) as HTMLSelectElement;
    expect(select).toBeInTheDocument();
    expect(select.value).toBe("default");
    expect(
      screen.getByRole("option", {
        name: "Show What's New after future updates",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", {
        name: "Don't show for this current session.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", {
        name: "Don't show again. Turn off permanently.",
      }),
    ).toBeInTheDocument();
  });

  it("handles 'Don't show for this current session.' selection", async () => {
    const handleClose = vi.fn();
    render(
      <WhatsNewModal isOpen={true} version="1.2.0" onClose={handleClose} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Added awesome new feature")).toBeInTheDocument();
    });

    const select = screen.getByLabelText("After future updates:");
    fireEvent.change(select, { target: { value: "session" } });

    const gotItBtn = screen.getByRole("button", { name: "Got It!" });
    fireEvent.click(gotItBtn);

    await waitFor(() => {
      expect(
        useSettingsStore.getState().isSessionPromptSuppressed("whats_new"),
      ).toBe(true);
      expect(useSettingsStore.getState().isPromptSuppressed("whats_new")).toBe(
        false,
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("handles 'Don't show again. Turn off permanently.' selection", async () => {
    const handleClose = vi.fn();
    render(
      <WhatsNewModal isOpen={true} version="1.2.0" onClose={handleClose} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Added awesome new feature")).toBeInTheDocument();
    });

    const select = screen.getByLabelText("After future updates:");
    fireEvent.change(select, { target: { value: "permanent" } });

    const gotItBtn = screen.getByRole("button", { name: "Got It!" });
    fireEvent.click(gotItBtn);

    await waitFor(() => {
      expect(
        useSettingsStore.getState().isSessionPromptSuppressed("whats_new"),
      ).toBe(false);
      expect(useSettingsStore.getState().isPromptSuppressed("whats_new")).toBe(
        true,
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("pre-selects 'permanent' when whats_new is already suppressed in config", async () => {
    useSettingsStore.setState({
      config: new store.Config({
        suppressed_prompts: {
          whats_new: true,
        },
      }),
    });

    render(<WhatsNewModal isOpen={true} version="1.2.0" onClose={vi.fn()} />);

    await waitFor(() => {
      const select = screen.getByLabelText(
        "After future updates:",
      ) as HTMLSelectElement;
      expect(select.value).toBe("permanent");
    });
  });

  it("pre-selects 'session' when whats_new is already suppressed in session", async () => {
    useSettingsStore.setState({
      sessionSuppressedPrompts: {
        whats_new: true,
      },
    });

    render(<WhatsNewModal isOpen={true} version="1.2.0" onClose={vi.fn()} />);

    await waitFor(() => {
      const select = screen.getByLabelText(
        "After future updates:",
      ) as HTMLSelectElement;
      expect(select.value).toBe("session");
    });
  });

  it("renders hero feature highlight card and triggers help guide", async () => {
    const { GetAppChangelog } = await import("../../wailsjs/go/main/App");
    (GetAppChangelog as any).mockResolvedValueOnce(`
# desktop-backend

## 1.3.0

### Features

- **Social Sharing**: Share addon profiles directly with friends. [Help: social-sharing#overview]

### Fixes

- Fixed backup restoration issue
`);

    const openHelpSpy = vi.fn();
    useHelpStore.setState({ openHelpTopic: openHelpSpy });

    render(<WhatsNewModal isOpen={true} version="1.3.0" onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("Highlight")).toBeInTheDocument();
      expect(screen.getByText("Social Sharing")).toBeInTheDocument();
      expect(
        screen.getByText("Share addon profiles directly with friends."),
      ).toBeInTheDocument();
    });

    const guideBtn = screen.getByRole("button", { name: /View Guide/i });
    expect(guideBtn).toBeInTheDocument();
    fireEvent.click(guideBtn);

    expect(openHelpSpy).toHaveBeenCalledWith("social-sharing#overview");
  });

  it("renders multi-version tabs and switches active version when user skipped releases", async () => {
    const { GetAppChangelog } = await import("../../wailsjs/go/main/App");
    (GetAppChangelog as any).mockResolvedValueOnce(`
# desktop-backend

## 1.4.0

### Features

- **New Feature In 1.4.0**: Description 1.4.0

## 1.3.0

### Features

- **Old Feature In 1.3.0**: Description 1.3.0
`);

    render(
      <WhatsNewModal
        isOpen={true}
        version="1.4.0"
        sinceVersion="1.2.0"
        onClose={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("New Feature In 1.4.0")).toBeInTheDocument();
    });

    // Check version tabs
    expect(screen.getByRole("button", { name: /v1.4.0/i })).toBeInTheDocument();
    const tab130 = screen.getByRole("button", { name: /v1.3.0/i });
    expect(tab130).toBeInTheDocument();

    // Click 1.3.0 tab
    fireEvent.click(tab130);

    await waitFor(() => {
      expect(screen.getByText("Old Feature In 1.3.0")).toBeInTheDocument();
    });
  });

  it("renders inline code commands, flags, and fenced code blocks cleanly in hero, list items, and plain-bullet titles", async () => {
    const { GetAppChangelog } = await import("../../wailsjs/go/main/App");
    (GetAppChangelog as any).mockResolvedValueOnce(`
# desktop-backend

## 0.67.0

### Features

- **Runtime Profiler & \`mundus-cli\`**: Run \`mundus-cli diagnostics runtime\` with \`--view summary|spikes|trends\`.
- Added \`--local-only\` support to plain-bullet title.

### Improvements

- **CLI Examples**: Inspect output with:
  \`\`\`bash
  mundus-cli diagnostics runtime --json
  \`\`\`
`);

    render(<WhatsNewModal isOpen={true} version="0.67.0" onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("mundus-cli")).toBeInTheDocument();
    });

    // Hero title inline code
    const heroTitleCode = screen.getByText("mundus-cli");
    expect(heroTitleCode.tagName).toBe("CODE");
    expect(heroTitleCode).toHaveClass(
      "text-eso-gold",
      "before:content-none",
      "after:content-none",
    );

    // Hero details inline code
    const heroDetailCmd = screen.getByText("mundus-cli diagnostics runtime");
    expect(heroDetailCmd.tagName).toBe("CODE");
    expect(heroDetailCmd).toHaveClass("before:content-none", "after:content-none");

    const heroDetailFlag = screen.getByText("--view summary|spikes|trends");
    expect(heroDetailFlag.tagName).toBe("CODE");

    // Plain-bullet title inline code
    const plainBulletCode = screen.getByText("--local-only");
    expect(plainBulletCode.tagName).toBe("CODE");
    expect(plainBulletCode).toHaveClass("before:content-none", "after:content-none");

    // Fenced code block in Improvements details
    const fencedCode = screen.getByText("mundus-cli diagnostics runtime --json");
    expect(fencedCode.tagName).toBe("CODE");
    expect(fencedCode.closest("pre")).toHaveClass(
      "[&_code]:bg-transparent",
      "[&_code]:border-0",
      "[&_code]:before:content-none",
      "[&_code]:after:content-none",
    );
  });
});
