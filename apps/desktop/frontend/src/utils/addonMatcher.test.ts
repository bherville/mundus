import { describe, it, expect } from "vitest";
import { domain } from "../../wailsjs/go/models";
import {
  getAddonFolderName,
  extractAddonFolderFromLine,
  isIgnoredAddonIdentifier,
  buildInstalledAddonLookup,
  resolveInstalledAddon,
  findInstalledAddon,
  buildUpdatesByIdMap,
  getAvailableAddonUpdate,
} from "./addonMatcher";

function makeAddon(overrides: {
  id?: string;
  name?: string;
  version?: string;
  installed_path: string;
  manifest_name?: string;
  is_enabled?: boolean;
  status?: string;
}): domain.Addon {
  return domain.Addon.createFrom({
    installed_path: overrides.installed_path,
    is_enabled: overrides.is_enabled ?? true,
    status: overrides.status ?? "installed",
    manifest_name: overrides.manifest_name,
    metadata: domain.AddonMetadata.createFrom({
      id: overrides.id ?? "",
      name: overrides.name ?? "",
      version: overrides.version ?? "1.0.0",
    }),
  });
}

describe("addonMatcher", () => {
  describe("getAddonFolderName", () => {
    it("extracts folder name from POSIX and Windows paths", () => {
      expect(getAddonFolderName("/home/user/ESO/live/AddOns/TestAddon")).toBe(
        "TestAddon",
      );
      expect(
        getAddonFolderName(
          "C:\\Users\\Player\\Documents\\Elder Scrolls Online\\live\\AddOns\\AwesomeGuildStore",
        ),
      ).toBe("AwesomeGuildStore");
    });

    it("strips trailing slashes before extracting folder name", () => {
      expect(getAddonFolderName("/AddOns/TestAddon/")).toBe("TestAddon");
      expect(getAddonFolderName("C:\\AddOns\\TestAddon\\\\")).toBe(
        "TestAddon",
      );
    });

    it("supports InstalledAddonRecord objects and empty inputs", () => {
      const addon = makeAddon({ installed_path: "/AddOns/LootLog" });
      expect(getAddonFolderName(addon)).toBe("LootLog");
      expect(getAddonFolderName(null)).toBe("");
      expect(getAddonFolderName("")).toBe("");
    });
  });

  describe("extractAddonFolderFromLine", () => {
    it("extracts folder from ESO user:/AddOns and addons/ paths", () => {
      expect(
        extractAddonFolderFromLine("user:/AddOns/TestAddon/main.lua:40"),
      ).toBe("TestAddon");
      expect(
        extractAddonFolderFromLine("addons/OtherAddon/modules/init.lua:10"),
      ).toBe("OtherAddon");
      expect(
        extractAddonFolderFromLine(
          "C:\\ESO\\live\\AddOns\\WinAddon\\file.lua:12",
        ),
      ).toBe("WinAddon");
    });

    it("returns null for non-addon or empty lines", () => {
      expect(extractAddonFolderFromLine("esoui/ingame/compass.lua:12")).toBeNull();
      expect(extractAddonFolderFromLine("[C]:-1")).toBeNull();
      expect(extractAddonFolderFromLine("")).toBeNull();
      expect(extractAddonFolderFromLine(null)).toBeNull();
    });
  });

  describe("isIgnoredAddonIdentifier", () => {
    it("flags empty, unknown, and esoui markers", () => {
      expect(isIgnoredAddonIdentifier("")).toBe(true);
      expect(isIgnoredAddonIdentifier("   ")).toBe(true);
      expect(isIgnoredAddonIdentifier("Unknown")).toBe(true);
      expect(isIgnoredAddonIdentifier("System/Unknown")).toBe(true);
      expect(isIgnoredAddonIdentifier("esoui")).toBe(true);
      expect(isIgnoredAddonIdentifier("TestAddon")).toBe(false);
    });
  });

  describe("buildInstalledAddonLookup & resolveInstalledAddon", () => {
    const testAddon = makeAddon({
      id: "esoui:123",
      name: "Test Addon Display",
      version: "2.1.0",
      installed_path: "/AddOns/TestAddon",
      manifest_name: "TestAddonManifest",
    });

    const windowsAddon = makeAddon({
      id: "mundus:win-addon",
      name: "Windows Addon",
      version: "1.4.2",
      installed_path: "C:\\Users\\Player\\AddOns\\WinAddon\\",
    });

    const libAddon = makeAddon({
      id: "esoui:999",
      name: "LibMediaProvider",
      version: "1.0",
      installed_path: "/AddOns/LibMediaProvider",
    });

    const lookup = buildInstalledAddonLookup([
      testAddon,
      windowsAddon,
      libAddon,
    ]);

    it("matches by exact and case-insensitive folder basename", () => {
      expect(resolveInstalledAddon(lookup, "TestAddon")).toBe(testAddon);
      expect(resolveInstalledAddon(lookup, "testaddon")).toBe(testAddon);
      expect(resolveInstalledAddon(lookup, "WINADDON")).toBe(windowsAddon);
    });

    it("prioritizes folder basename over manifest_name, metadata.name, and metadata.id", () => {
      const folderOwner = makeAddon({
        id: "id-a",
        name: "Display A",
        installed_path: "/AddOns/SharedKey",
      });
      const nameOwner = makeAddon({
        id: "id-b",
        name: "SharedKey",
        installed_path: "/AddOns/OtherFolder",
      });
      const prioritizedLookup = buildInstalledAddonLookup([
        nameOwner,
        folderOwner,
      ]);

      expect(resolveInstalledAddon(prioritizedLookup, "SharedKey")).toBe(
        folderOwner,
      );
    });

    it("falls back to manifest_name, metadata.name, and metadata.id", () => {
      expect(resolveInstalledAddon(lookup, "TestAddonManifest")).toBe(
        testAddon,
      );
      expect(resolveInstalledAddon(lookup, "Test Addon Display")).toBe(
        testAddon,
      );
      expect(resolveInstalledAddon(lookup, "esoui:123")).toBe(testAddon);
    });

    it("falls back to extracting folder from callerLine when identifier differs", () => {
      expect(
        resolveInstalledAddon(
          lookup,
          "TestAddonSubmodule",
          "user:/AddOns/TestAddon/modules/hook.lua:88",
        ),
      ).toBe(testAddon);
    });

    it("supports optional normalized library suffix matching", () => {
      expect(resolveInstalledAddon(lookup, "LibMediaProvider-1.0")).toBeNull();
      expect(
        resolveInstalledAddon(lookup, "LibMediaProvider-1.0", undefined, {
          matchNormalizedLibSuffix: true,
        }),
      ).toBe(libAddon);
    });

    it("returns null for empty, unknown, esoui, or uninstalled callers", () => {
      expect(resolveInstalledAddon(lookup, "")).toBeNull();
      expect(resolveInstalledAddon(lookup, "   ")).toBeNull();
      expect(resolveInstalledAddon(lookup, "Unknown")).toBeNull();
      expect(resolveInstalledAddon(lookup, "esoui")).toBeNull();
      expect(
        resolveInstalledAddon(
          lookup,
          "RemovedAddon",
          "user:/AddOns/RemovedAddon/main.lua:5",
        ),
      ).toBeNull();
    });
  });

  describe("findInstalledAddon & update helpers", () => {
    it("resolves directly from an array", () => {
      const addon = makeAddon({
        id: "a1",
        name: "Alpha",
        installed_path: "/AddOns/AlphaFolder",
      });
      expect(findInstalledAddon([addon], "AlphaFolder")).toBe(addon);
      expect(findInstalledAddon([], "AlphaFolder")).toBeNull();
    });

    it("identifies pending updates when version differs", () => {
      const installed = makeAddon({
        id: "a1",
        name: "Alpha",
        version: "1.0.0",
        installed_path: "/AddOns/Alpha",
      });
      const sameVersionUpdate = domain.AddonMetadata.createFrom({
        id: "a1",
        version: "1.0.0",
      });
      const newerUpdate = domain.AddonMetadata.createFrom({
        id: "a1",
        version: "1.1.0",
      });

      expect(
        getAvailableAddonUpdate(
          installed,
          buildUpdatesByIdMap([sameVersionUpdate]),
        ),
      ).toBeUndefined();
      expect(
        getAvailableAddonUpdate(installed, buildUpdatesByIdMap([newerUpdate])),
      ).toBe(newerUpdate);
    });
  });
});
