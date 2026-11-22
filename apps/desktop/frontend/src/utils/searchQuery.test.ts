import { describe, it, expect } from "vitest";
import {
  parseQuery,
  filterInstalledAddons,
  filterCatalogAddons,
} from "./searchQuery";
import { domain } from "../../wailsjs/go/models";

describe("searchQuery parser", () => {
  it("parses single tags and aliases", () => {
    const q1 = parseQuery("author:sirinsidiator");
    expect(q1.tags).toEqual([
      { key: "author", value: "sirinsidiator", negated: false },
    ]);
    expect(q1.text).toBe("");

    const q2 = parseQuery("auth:someone dep:LibMedia cat:Combat dir:MyFolder source:mundus");
    expect(q2.tags).toEqual([
      { key: "author", value: "someone", negated: false },
      { key: "depends", value: "LibMedia", negated: false },
      { key: "category", value: "Combat", negated: false },
      { key: "folder", value: "MyFolder", negated: false },
      { key: "provider", value: "mundus", negated: false },
    ]);
  });

  it("handles quotes, negation, and mixed free text", () => {
    const q = parseQuery(
      'author:"Sir Insidiator" -is:lib depends:LibAddonMenu map addon',
    );
    expect(q.tags).toEqual([
      { key: "author", value: "Sir Insidiator", negated: false },
      { key: "is", value: "lib", negated: true },
      { key: "depends", value: "LibAddonMenu", negated: false },
    ]);
    expect(q.text).toBe("map addon");
    expect(q.tokens).toEqual(["map", "addon"]);
  });

  it("handles comma-separated multi-value tags", () => {
    const q = parseQuery("author:sirinsidiator,deadblane category:Combat,UI");
    expect(q.tags).toEqual([
      { key: "author", value: "sirinsidiator", negated: false },
      { key: "author", value: "deadblane", negated: false },
      { key: "category", value: "Combat", negated: false },
      { key: "category", value: "UI", negated: false },
    ]);
  });
});

describe("filterInstalledAddons", () => {
  const installed: domain.Addon[] = [
    {
      metadata: {
        id: "1",
        name: "BeamMeUp",
        author: "deadblane",
        category: "Fast Travel",
        dependencies: ["LibAddonMenu-2.0"],
      } as unknown as domain.AddonMetadata,
      status: "installed",
      installed_path: "/AddOns/BeamMeUp",
      is_enabled: true,
    } as unknown as domain.Addon,
    {
      metadata: {
        id: "2",
        name: "LibAddonMenu-2.0",
        author: "sirinsidiator",
        category: "Libraries",
        dependencies: [],
      } as unknown as domain.AddonMetadata,
      status: "installed",
      installed_path: "/AddOns/LibAddonMenu-2.0",
      is_enabled: true,
    } as unknown as domain.Addon,
    {
      metadata: {
        id: "3",
        name: "Bandits User Interface",
        author: "Bandit",
        category: "Combat",
        dependencies: ["LibCustomMenu"],
      } as unknown as domain.AddonMetadata,
      status: "installed",
      installed_path: "/AddOns/BanditsUserInterface",
      is_enabled: true,
    } as unknown as domain.Addon,
    {
      metadata: {
        id: "4",
        name: "Inventory Assistant",
        author: "somebody",
        category: "Inventory",
        dependencies: [],
      } as unknown as domain.AddonMetadata,
      status: "installed",
      installed_path: "/AddOns/BanditsInventoryHelper",
      is_enabled: true,
    } as unknown as domain.Addon,
  ];

  it("does not match folder names in free text search", () => {
    // "bandits" in free text matches "Bandits User Interface", NOT "Inventory Assistant"
    const res = filterInstalledAddons(installed, "bandits");
    expect(res.map((a) => a.metadata.name)).toEqual(["Bandits User Interface"]);
  });

  it("filters by explicit folder and dir tags", () => {
    const res1 = filterInstalledAddons(
      installed,
      "folder:BanditsInventoryHelper",
    );
    expect(res1.map((a) => a.metadata.name)).toEqual(["Inventory Assistant"]);

    const res2 = filterInstalledAddons(installed, "dir:BanditsInventoryHelper");
    expect(res2.map((a) => a.metadata.name)).toEqual(["Inventory Assistant"]);

    const res3 = filterInstalledAddons(installed, "-folder:Bandits");
    expect(res3.map((a) => a.metadata.name)).toEqual([
      "BeamMeUp",
      "LibAddonMenu-2.0",
    ]);
  });

  it("filters by tag combinations", () => {
    const res1 = filterInstalledAddons(installed, "depends:LibAddonMenu");
    expect(res1.map((a) => a.metadata.name)).toEqual(["BeamMeUp"]);

    const res2 = filterInstalledAddons(installed, "is:lib");
    expect(res2.map((a) => a.metadata.name)).toEqual(["LibAddonMenu-2.0"]);

    const res3 = filterInstalledAddons(installed, "-is:lib");
    expect(res3.map((a) => a.metadata.name)).toEqual([
      "BeamMeUp",
      "Bandits User Interface",
      "Inventory Assistant",
    ]);
  });

  it("filters by provider / source tags including bherville alias", () => {
    const addonsWithSources = [
      ...installed,
      {
        installed_path: "/AddOns/!MundusProfiler",
        metadata: {
          name: "Mundus Profiler",
          author: "Bherville",
          provider_name: "mundus",
          category: "Utility",
          id: "mundus:mundus-profiler",
        },
      } as domain.Addon,
    ];

    const res1 = filterInstalledAddons(addonsWithSources, "source:mundus");
    expect(res1.map((a) => a.metadata.name)).toEqual(["Mundus Profiler"]);

    const res2 = filterInstalledAddons(addonsWithSources, "source:bherville");
    expect(res2.map((a) => a.metadata.name)).toEqual(["Mundus Profiler"]);

    const res3 = filterInstalledAddons(addonsWithSources, "provider:esoui");
    expect(res3.map((a) => a.metadata.name)).toEqual([
      "BeamMeUp",
      "LibAddonMenu-2.0",
      "Bandits User Interface",
      "Inventory Assistant",
    ]);
  });

  it("parses and filters user and source tags including tag: and has:tags", () => {
    const pq = parseQuery("tag:role:tank -t:env:pvp has:tags");
    expect(pq.tags).toEqual([
      { key: "tag", value: "role:tank", negated: false },
      { key: "tag", value: "env:pvp", negated: true },
      { key: "has", value: "tags", negated: false },
    ]);

    const taggedInstalled = [
      {
        ...installed[0],
        tags: ["essential", "environment:pve"],
        source_tags: ["category:fast-travel"],
      },
      {
        ...installed[1],
        tags: [],
        source_tags: ["category:libraries", "type:library"],
        is_library: true,
      },
      {
        ...installed[2],
        tags: ["role:tank", "environment:pvp"],
        source_tags: ["category:combat"],
      },
    ] as unknown as domain.Addon[];

    expect(
      filterInstalledAddons(taggedInstalled, "tag:role:tank").map(
        (a) => a.metadata.name,
      ),
    ).toEqual(["Bandits User Interface"]);

    expect(
      filterInstalledAddons(taggedInstalled, "t:type:library").map(
        (a) => a.metadata.name,
      ),
    ).toEqual(["LibAddonMenu-2.0"]);

    expect(
      filterInstalledAddons(taggedInstalled, "tag:environment").map(
        (a) => a.metadata.name,
      ),
    ).toEqual(["BeamMeUp", "Bandits User Interface"]);

    expect(
      filterInstalledAddons(taggedInstalled, "has:tags").map(
        (a) => a.metadata.name,
      ),
    ).toEqual(["BeamMeUp", "Bandits User Interface"]);

    expect(
      filterInstalledAddons(taggedInstalled, "tag:none").map(
        (a) => a.metadata.name,
      ),
    ).toEqual(["LibAddonMenu-2.0"]);
  });

  it("filters catalog addons by derived category tags and metadata tags", () => {
    const catalog: domain.AddonMetadata[] = [
      {
        id: "1",
        name: "Untaunted",
        author: "Solinur",
        category: "Combat",
        tags: ["role:tank", "taunt"],
      } as unknown as domain.AddonMetadata,
      {
        id: "2",
        name: "HarvestMap",
        author: "Shinni",
        category: "Map Pins",
        tags: [],
      } as unknown as domain.AddonMetadata,
    ];

    expect(filterCatalogAddons(catalog, "tag:role:tank").map((a) => a.name)).toEqual([
      "Untaunted",
    ]);
    expect(filterCatalogAddons(catalog, "tag:category:map-pins").map((a) => a.name)).toEqual([
      "HarvestMap",
    ]);
  });
});
