import { describe, it, expect } from "vitest";
import {
  normalizeTagInput,
  normalizeTagsList,
  matchesTagRule,
  parseTag,
  getTagBadgeStyle,
} from "./tagUtils";

describe("tagUtils", () => {
  it("normalizes spacing around colon, lowercases, and aliases env:", () => {
    expect(normalizeTagInput("role: tank")).toEqual({ tag: "role:tank" });
    expect(normalizeTagInput("  ENV : PvP ")).toEqual({
      tag: "environment:pvp",
    });
    expect(normalizeTagInput("Trial-Ready")).toEqual({ tag: "trial-ready" });
  });

  it("rejects invalid tags", () => {
    expect(normalizeTagInput("").error).toBeTruthy();
    expect(normalizeTagInput(":tank").error).toBeTruthy();
    expect(normalizeTagInput("role:").error).toBeTruthy();
    expect(normalizeTagInput("a:b:c").error).toBeTruthy();
    expect(normalizeTagInput("role:main tank").error).toBeTruthy();
  });

  it("sorts deterministically and deduplicates", () => {
    expect(
      normalizeTagsList([
        "crafter",
        "env:pve",
        "role: tank",
        "ROLE:TANK",
        "build:magicka",
      ]),
    ).toEqual(["role:tank", "environment:pve", "build:magicka", "crafter"]);
  });

  it("evaluates all and any tag rules", () => {
    const tags = ["role:tank", "environment:pve", "essential"];
    expect(matchesTagRule(tags, ["role:tank", "env:pve"], "all")).toBe(true);
    expect(matchesTagRule(tags, ["role:tank", "env:pvp"], "all")).toBe(false);
    expect(matchesTagRule(tags, ["role:healer", "essential"], "any")).toBe(
      true,
    );
    expect(matchesTagRule(tags, [], "all")).toBe(false);
  });

  it("parses namespaces and distinguishes source vs user styles", () => {
    expect(parseTag("role:healer")).toEqual({
      namespace: "role",
      value: "healer",
    });
    expect(parseTag("essential")).toEqual({
      namespace: "",
      value: "essential",
    });
    expect(getTagBadgeStyle("category:combat", "source")).toContain(
      "border-dashed",
    );
    expect(getTagBadgeStyle("role:tank", "user")).toContain("sky");
  });
});
