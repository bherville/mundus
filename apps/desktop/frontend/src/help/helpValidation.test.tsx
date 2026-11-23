import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import fs from "fs";
import path from "path";
import {
  getAllHelpArticles,
  getHelpArticleById,
  HELP_CATEGORIES,
  resolveHelpTopic,
  getDefaultTopicForView,
  parseFrontmatterAndHeadings,
} from "./registry";
import { searchHelpArticles, parseHelpQuery } from "./search";
import { HelpMarkdown } from "../components/help/HelpMarkdown";
import { HelpButton } from "../components/help/HelpButton";
import { HelpDrawer } from "../components/help/HelpDrawer";
import { HelpView } from "../views/HelpView";
import { useHelpStore } from "../stores/helpStore";
import { PRIVACY_SERVICES } from "../privacy/registry";

describe("Help Content Registry", () => {
  it("loads all help articles with valid schemas and unique IDs", () => {
    const articles = getAllHelpArticles();
    expect(articles.length).toBeGreaterThanOrEqual(10);

    const ids = new Set<string>();
    const validCategories = new Set(HELP_CATEGORIES.map((c) => c.id));

    for (const art of articles) {
      expect(art.id).toBeTruthy();
      expect(ids.has(art.id)).toBe(false);
      ids.add(art.id);

      expect(art.title).toBeTruthy();
      expect(validCategories.has(art.category)).toBe(true);
      expect(Array.isArray(art.tags)).toBe(true);
      expect(art.tags.length).toBeGreaterThan(0);
      expect(typeof art.summary).toBe("string");
      expect(art.content.length).toBeGreaterThan(100);
      expect(art.headings.length).toBeGreaterThan(0);
    }
  });

  it("extracts headings and assigns deterministic slug IDs", () => {
    const sample = `---
id: test-sample
title: "Test Sample"
category: getting-started
summary: "Sample guide"
tags: [test]
order: 1
---

## First Section

Some content here.

### Nested Sub-Heading

Nested content.
`;
    const parsed = parseFrontmatterAndHeadings(sample);
    expect(parsed.frontmatter.id).toBe("test-sample");
    expect(parsed.headings).toEqual([
      { id: "first-section", text: "First Section", level: 2 },
      { id: "nested-sub-heading", text: "Nested Sub-Heading", level: 3 },
    ]);
  });

  it("resolves help topics with and without section anchors", () => {
    const resolvedOverview = resolveHelpTopic("getting-started#overview");
    expect(resolvedOverview).not.toBeNull();
    expect(resolvedOverview?.article.id).toBe("getting-started");
    expect(resolvedOverview?.anchor).toBe("overview");

    const resolvedBare = resolveHelpTopic("scopes-and-profiles");
    expect(resolvedBare).not.toBeNull();
    expect(resolvedBare?.article.id).toBe("scopes-and-profiles");
    expect(resolvedBare?.anchor).toBeNull();

    const missing = resolveHelpTopic("nonexistent-topic#something");
    expect(missing).toBeNull();
  });

  it("maps views and settings tabs to appropriate default topics", () => {
    expect(getDefaultTopicForView("installed")).toBe("managing-addons#installed-addons");
    expect(getDefaultTopicForView("browse")).toBe("managing-addons#browsing-catalogs");
    expect(getDefaultTopicForView("backups")).toBe("backups-and-cloud#creating-and-restoring");
    expect(getDefaultTopicForView("profiles")).toBe("scopes-and-profiles#role-profiles");
    expect(getDefaultTopicForView("queue")).toBe("troubleshooting-and-performance#task-queue");
    expect(getDefaultTopicForView("feedback")).toBe("troubleshooting-and-performance#submitting-feedback");
    expect(getDefaultTopicForView("performance")).toBe("troubleshooting-and-performance#load-impact");
    expect(getDefaultTopicForView("settings", "privacy")).toBe("privacy-and-security#service-registry");
    expect(getDefaultTopicForView("settings", "appearance")).toBe("settings-and-configuration#appearance");
    expect(getDefaultTopicForView("settings", "general/startup")).toBe("settings-and-configuration#automation-and-prompts");
    expect(getDefaultTopicForView("settings", "general/automation")).toBe("settings-and-configuration#automation-and-prompts");
    expect(getDefaultTopicForView("settings", "general/prompts")).toBe("settings-and-configuration#automation-and-prompts");
    expect(getDefaultTopicForView("settings", "account/profile")).toBe("mundus-account#overview");
    expect(getDefaultTopicForView("settings", "account/destinations")).toBe("backups-and-cloud#cloud-destinations");
    expect(getDefaultTopicForView("settings", "account/categories")).toBe("backups-and-cloud#what-to-sync");
    expect(getDefaultTopicForView("settings", "account/encryption")).toBe("backups-and-cloud#zero-knowledge-encryption");
    expect(getDefaultTopicForView("settings", "advanced/queue")).toBe("settings-and-configuration#queue-and-rate-limits");
    expect(getDefaultTopicForView("settings", "advanced/mcp")).toBe("ai-mcp-integration");
    expect(getDefaultTopicForView("settings", "advanced/troubleshooting")).toBe("settings-and-configuration#orphaned-libraries");
  });
});

describe("Help Search Engine", () => {
  it("parses queries and filters by tag and category", () => {
    const parsed = parseHelpQuery("category:scopes-profiles tag:copy-from loadout");
    expect(parsed.tags).toEqual([
      { key: "category", value: "scopes-profiles", negated: false },
      { key: "tag", value: "copy-from", negated: false },
    ]);
    expect(parsed.text).toBe("loadout");
  });

  it("returns fuzzy matched results with headings and snippets", () => {
    const results = searchHelpArticles("copy-from");
    expect(results.length).toBeGreaterThan(0);
    const top = results[0];
    expect(top.article.id).toBe("scopes-and-profiles");
  });

  it("supports category filtering via tag syntax", () => {
    const results = searchHelpArticles("cat:backups-cloud");
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.article.category).toBe("backups-cloud");
    }
  });
});

describe("Static Verification: Broken topicId Detection Across Frontend Source", () => {
  it("verifies all <HelpButton topicId='...' /> and openHelpTopic('...') references resolve to valid articles and anchors", () => {
    const articles = getAllHelpArticles();
    const articleMap = new Map<string, Set<string>>();

    for (const a of articles) {
      const anchors = new Set<string>();
      for (const h of a.headings) {
        anchors.add(h.id);
      }
      articleMap.set(a.id, anchors);
    }

    // Recursively scan src directory for .tsx and .ts files
    const srcDir = path.resolve(__dirname, "..");
    const topicIdRegex = /topicId=["']([^"']+)["']/g;
    const openTopicRegex = /openHelpTopic\(["']([^"']+)["']\)/g;

    const referencedTopics: { file: string; topicId: string }[] = [];

    function scanDir(dir: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (/\.(tsx|ts)$/.test(entry.name) && !entry.name.includes("test")) {
          const content = fs.readFileSync(fullPath, "utf-8");
          let m: RegExpExecArray | null;
          while ((m = topicIdRegex.exec(content)) !== null) {
            referencedTopics.push({ file: path.relative(srcDir, fullPath), topicId: m[1] });
          }
          while ((m = openTopicRegex.exec(content)) !== null) {
            referencedTopics.push({ file: path.relative(srcDir, fullPath), topicId: m[1] });
          }
        }
      }
    }

    scanDir(srcDir);
    for (const svc of PRIVACY_SERVICES) {
      if (svc.helpTopicId) {
        referencedTopics.push({
          file: `privacy/registry.ts (${svc.id})`,
          topicId: svc.helpTopicId,
        });
      }
      for (const ctrl of [
        ...(svc.subControl ? [svc.subControl] : []),
        ...(svc.subControls || []),
      ]) {
        if (ctrl.helpTopicId) {
          referencedTopics.push({
            file: `privacy/registry.ts (${svc.id}.${ctrl.id})`,
            topicId: ctrl.helpTopicId,
          });
        }
      }
    }
    expect(referencedTopics.length).toBeGreaterThan(15);

    const brokenReferences: string[] = [];
    for (const { file, topicId } of referencedTopics) {
      const [artId, anchor] = topicId.split("#");
      const anchors = articleMap.get(artId);
      if (!anchors) {
        brokenReferences.push(`${file} -> missing article "${artId}" in topic "${topicId}"`);
        continue;
      }
      if (anchor && !anchors.has(anchor)) {
        brokenReferences.push(`${file} -> missing anchor "#${anchor}" in article "${artId}"`);
      }
    }

    expect(brokenReferences).toEqual([]);
  });
});

describe("Help UI Components", () => {
  it("renders HelpButton and triggers openHelpTopic on click", () => {
    const openSpy = vi.fn();
    useHelpStore.setState({ openHelpTopic: openSpy });

    render(<HelpButton topicId="scopes-and-profiles#copy-from" />);
    const btn = screen.getByRole("button");
    fireEvent.click(btn);

    expect(openSpy).toHaveBeenCalledWith("scopes-and-profiles#copy-from");
  });

  it("renders HelpDrawer and navigates topics", () => {
    useHelpStore.setState({
      isDrawerOpen: true,
      activeArticleId: "getting-started",
      activeAnchor: "overview",
      activeTopicId: "getting-started#overview",
    });

    render(<HelpDrawer />);
    expect(screen.getByRole("complementary", { name: /help & user guide drawer/i })).toBeInTheDocument();
  });

  it("renders HelpView and displays sidebar categories and content", () => {
    render(<HelpView />);
    expect(screen.getByText("Help & User Guides")).toBeInTheDocument();
    expect(screen.getByText("Documentation Topics")).toBeInTheDocument();
  });

  it("renders blockquote alerts and cleanly strips leading [!TAG] markers", () => {
    const markdown = `
> [!NOTE]
> This is a note with **formatting**.

> [!TIP]
> Pro-tip: save often.

> [!IMPORTANT]
> Keep your recovery key private!

> [!WARNING]
> Ensure ESO is completely closed before applying loadouts.

> [!CAUTION]
> High-risk operation.
`;
    render(<HelpMarkdown content={markdown} />);

    // Alert titles should be rendered
    expect(screen.getByText("NOTE")).toBeInTheDocument();
    expect(screen.getByText("TIP")).toBeInTheDocument();
    expect(screen.getByText("IMPORTANT")).toBeInTheDocument();
    expect(screen.getByText("WARNING")).toBeInTheDocument();
    expect(screen.getByText("CAUTION")).toBeInTheDocument();

    // The raw marker tags should be completely removed from the DOM
    expect(screen.queryByText(/\[!NOTE\]/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[!TIP\]/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[!IMPORTANT\]/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[!WARNING\]/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[!CAUTION\]/i)).not.toBeInTheDocument();

    // Actual content should be present without prefix
    expect(screen.getByText(/Ensure ESO is completely closed before applying loadouts\./i)).toBeInTheDocument();
  });

  it("strips HTML comments and formats kbd keycaps and table breaks cleanly", () => {
    const markdown = `
<!-- AUTO-GENERATED-SEARCH:START -->
Press <kbd>Ctrl</kbd>+<kbd>,</kbd> to open settings.
<!-- AUTO-GENERATED-SEARCH:END -->

| Keyword | Aliases | Expected Values | Description | Example Query |
| :--- | :--- | :--- | :--- | :--- |
| \`has:\` | - | \`update\`, \`missing\`, \`conflict\` | Filter addons by state | \`has:update\` |
| \`service\` | - | Line 1<br>Line 2 | Multi-line desc | \`service:addon\` |
`;
    render(<HelpMarkdown content={markdown} />);

    // HTML comments must never be visible in rendered DOM
    expect(screen.queryByText(/AUTO-GENERATED-SEARCH/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/<!--/)).not.toBeInTheDocument();

    // Keycaps should render without raw <kbd> tags
    expect(screen.queryByText(/<kbd>/i)).not.toBeInTheDocument();
    expect(screen.getByText("Ctrl")).toBeInTheDocument();
    expect(screen.getByText(",")).toBeInTheDocument();

    // Table cells should not be corrupted or split by unescaped characters
    expect(screen.getByText("update")).toBeInTheDocument();
    expect(screen.getByText("missing")).toBeInTheDocument();
    expect(screen.getByText("conflict")).toBeInTheDocument();
    expect(screen.getByText("Filter addons by state")).toBeInTheDocument();
    expect(screen.getByText("has:update")).toBeInTheDocument();
  });

  it("renders inline code, untagged code blocks, and headings with inline code cleanly", () => {
    const markdown = [
      "## `mundus-cli account`",
      "",
      "Run `mundus-cli account login` or press <kbd>Ctrl</kbd>.",
      "",
      "```bash",
      "mundus-cli sync now",
      "```",
      "",
      "```",
      "untagged block",
      "```",
    ].join("\n");

    const { container } = render(<HelpMarkdown content={markdown} />);

    // Heading with inline code gets proper slugified ID
    const heading = container.querySelector("h2");
    expect(heading).toHaveAttribute("id", "mundus-cli-account");

    // Inline code and <kbd> get backtick pseudo-element suppression
    const inlineCmd = screen.getByText("mundus-cli account login");
    expect(inlineCmd).toHaveClass("before:content-none", "after:content-none");
    const kbdEl = screen.getByText("Ctrl");
    expect(kbdEl).toHaveClass("before:content-none", "after:content-none");

    // Both tagged and untagged <pre> blocks reset nested <code> styling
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
  });

  it("strips inline markdown from TOC headings and ignores headings inside code fences", () => {
    const raw = [
      "---",
      "id: test-toc",
      "title: Test TOC",
      "category: cli-reference",
      "summary: Test summary",
      "---",
      "",
      "## `mundus-cli account`",
      "",
      "```bash",
      "## Comment inside code block",
      "mundus-cli account",
      "```",
      "",
      "### **Sub** Section",
    ].join("\n");

    const { headings } = parseFrontmatterAndHeadings(raw);
    expect(headings).toEqual([
      { id: "mundus-cli-account", text: "mundus-cli account", level: 2 },
      { id: "sub-section", text: "Sub Section", level: 3 },
    ]);
  });
});
