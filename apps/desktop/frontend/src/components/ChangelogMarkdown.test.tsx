import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ChangelogMarkdown } from "./ChangelogMarkdown";
import { useHelpStore } from "../stores/helpStore";

const { mockBrowserOpenURL } = vi.hoisted(() => ({
  mockBrowserOpenURL: vi.fn(),
}));

vi.mock("../../wailsjs/runtime/runtime", () => ({
  BrowserOpenURL: mockBrowserOpenURL,
}));

describe("ChangelogMarkdown", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders inline code with Mundus pill styling and backtick pseudo-element suppression", () => {
    render(
      <ChangelogMarkdown
        content="Run `mundus-cli diagnostics runtime` with `--view summary`."
        compact
      />,
    );

    const cmdCode = screen.getByText("mundus-cli diagnostics runtime");
    expect(cmdCode.tagName).toBe("CODE");
    expect(cmdCode).toHaveClass(
      "text-eso-gold",
      "font-mono",
      "before:content-none",
      "after:content-none",
    );

    const flagCode = screen.getByText("--view summary");
    expect(flagCode.tagName).toBe("CODE");
    expect(flagCode).toHaveClass("before:content-none", "after:content-none");
  });

  it("renders both language-tagged and untagged fenced code blocks with nested code resets", () => {
    const markdown = [
      "```bash",
      "mundus-cli sync now",
      "```",
      "",
      "```",
      "plain code block",
      "```",
    ].join("\n");

    const { container } = render(<ChangelogMarkdown content={markdown} />);

    const pres = container.querySelectorAll("pre");
    expect(pres).toHaveLength(2);
    for (const pre of pres) {
      expect(pre).toHaveClass(
        "[&_code]:bg-transparent",
        "[&_code]:border-0",
        "[&_code]:p-0",
        "[&_code]:before:content-none",
        "[&_code]:after:content-none",
      );
    }

    expect(screen.getByText("mundus-cli sync now").tagName).toBe("CODE");
    expect(screen.getByText("plain code block").tagName).toBe("CODE");
  });

  it("renders inline mode without <p> block wrappers while preserving inline code styling", () => {
    const { container } = render(
      <ChangelogMarkdown
        content="Added `mundus-cli` **parity** support"
        inline
      />,
    );

    expect(container.querySelector("p")).toBeNull();
    const codeEl = screen.getByText("mundus-cli");
    expect(codeEl.tagName).toBe("CODE");
    expect(codeEl).toHaveClass("text-eso-gold", "before:content-none");
    expect(screen.getByText("parity").tagName).toBe("STRONG");
  });

  it("opens external links via BrowserOpenURL and help:// links via useHelpStore", () => {
    const navigateSpy = vi.fn();
    useHelpStore.setState({ navigateArticle: navigateSpy } as any);

    render(
      <ChangelogMarkdown
        content="See [Docs](https://example.com/docs) or [Guide](help://cli-reference#overview)."
      />,
    );

    fireEvent.click(screen.getByRole("link", { name: /Docs/i }));
    expect(mockBrowserOpenURL).toHaveBeenCalledWith("https://example.com/docs");

    fireEvent.click(screen.getByRole("link", { name: /Guide/i }));
    expect(navigateSpy).toHaveBeenCalledWith("cli-reference#overview");
  });
});
