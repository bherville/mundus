import { describe, it, expect } from "vitest";
import {
  normalizeDependencyName,
  buildInstalledDependencyKeys,
  isDependencySatisfied,
} from "./dependencies";

describe("normalizeDependencyName", () => {
  it("strips a trailing api-version suffix and lowercases", () => {
    expect(normalizeDependencyName("LibMediaProvider-1.0")).toBe(
      "libmediaprovider",
    );
  });

  it("strips a two-component version", () => {
    expect(normalizeDependencyName("LibAddonMenu-2.0")).toBe("libaddonmenu");
  });

  it("strips an integer-only suffix", () => {
    expect(normalizeDependencyName("SomeLib-100")).toBe("somelib");
  });

  it("leaves names without a trailing version unchanged (lowercased)", () => {
    expect(normalizeDependencyName("LibMediaProvider")).toBe(
      "libmediaprovider",
    );
  });

  it("does not strip an internal hyphen", () => {
    expect(normalizeDependencyName("Lib-Stub")).toBe("lib-stub");
  });
});

describe("isDependencySatisfied", () => {
  const installed = buildInstalledDependencyKeys([
    { installed_path: "C:/AddOns/LibMediaProvider" },
    {
      metadata: { name: "LibAddonMenu-2.0" },
      installed_path: "C:/AddOns/LibAddonMenu-2.0",
    },
  ]);

  it("matches a versioned dependency against an unversioned folder", () => {
    // The core bug: declared "LibMediaProvider-1.0" vs folder "LibMediaProvider".
    expect(isDependencySatisfied("LibMediaProvider-1.0", installed)).toBe(true);
  });

  it("matches a dependency whose folder includes the version suffix", () => {
    expect(isDependencySatisfied("LibAddonMenu-2.0", installed)).toBe(true);
  });

  it("matches a versioned dependency against a versioned folder via normalization", () => {
    expect(isDependencySatisfied("LibAddonMenu-1.0", installed)).toBe(true);
  });

  it("reports a genuinely missing dependency", () => {
    expect(isDependencySatisfied("LibSomethingElse", installed)).toBe(false);
  });
});
