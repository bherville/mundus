import React, { useMemo } from "react";
import { Combobox, Popover } from "@headlessui/react";
import { Search, X, Info } from "lucide-react";
import Fuse from "fuse.js";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import { splitTokens } from "../utils/searchQuery";
import { computeAddonSourceTags, mergeEffectiveTags } from "./tags/tagUtils";

interface AutocompleteSearchProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  installed: domain.Addon[];
  showSyntaxes: boolean;
  onSelect?: (val: string) => void;
  enableAutocomplete?: boolean;
}

interface Suggestion {
  id: string;
  type: "syntax" | "addon" | "library";
  value: string;
  label: string;
  description?: string;
}

export function AutocompleteSearch({
  searchQuery,
  setSearchQuery,
  installed,
  showSyntaxes,
  onSelect,
  enableAutocomplete = true,
}: AutocompleteSearchProps) {
  const { catalog } = useAddonStore();
  const suggestions = useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 1) return [];

    const tokens = splitTokens(searchQuery);
    const activeToken = tokens.length > 0 ? tokens[tokens.length - 1] : searchQuery;
    const prefixTokens = tokens.slice(0, -1);
    const prefixStr = prefixTokens.length > 0 ? prefixTokens.join(" ") + " " : "";

    const q = activeToken.toLowerCase();
    const result: Suggestion[] = [];

    // 1. Advanced Syntax Helpers
    const syntaxes: Suggestion[] = [
      {
        id: "syn-author",
        type: "syntax",
        value: "author:",
        label: "author:",
        description: "Search by specific creator",
      },
      {
        id: "syn-following",
        type: "syntax",
        value: "following:true",
        label: "following:true",
        description: "Show followed creators only",
      },
      {
        id: "syn-has-deps",
        type: "syntax",
        value: "has:deps",
        label: "has:deps",
        description: "Addons with any dependencies",
      },
      {
        id: "syn-depends-any",
        type: "syntax",
        value: "depends:any",
        label: "depends:any",
        description: "Addons with any dependencies",
      },
      {
        id: "syn-depends",
        type: "syntax",
        value: "depends:",
        label: "depends:",
        description: "Search by specific dependency",
      },
      {
        id: "syn-is-lib",
        type: "syntax",
        value: "is:lib",
        label: "is:lib",
        description: "Show only library/dependency addons",
      },
      {
        id: "syn-source-esoui",
        type: "syntax",
        value: "source:esoui",
        label: "source:esoui",
        description: "Show ESOUI addons only",
      },
      {
        id: "syn-source-mundus",
        type: "syntax",
        value: "source:mundus",
        label: "source:mundus",
        description: "Show Mundus addons only",
      },
      {
        id: "syn-tag",
        type: "syntax",
        value: "tag:",
        label: "tag:",
        description: "Filter by user or source tag",
      },
      {
        id: "syn-has-tags",
        type: "syntax",
        value: "has:tags",
        label: "has:tags",
        description: "Addons with custom tags",
      },
      {
        id: "syn-tag-none",
        type: "syntax",
        value: "tag:none",
        label: "tag:none",
        description: "Addons without custom tags",
      },
    ];

    if (showSyntaxes && q) {
      const syntaxFuse = new Fuse(syntaxes, {
        keys: ["value", "label", "description"],
        threshold: 0.35,
      });
      const matches = syntaxFuse.search(q);
      matches.forEach((m) => {
        result.push({
          ...m.item,
          value: prefixStr + m.item.value,
        });
      });
    }

    // 2. Addons
    const addonCandidates: Suggestion[] = [];
    const seenAddons = new Set<string>();
    installed.forEach((a) => {
      const name = a.metadata?.name || "";
      const folderName = a.installed_path
        ? a.installed_path.split(/[\\/]/).pop() || ""
        : "";

      if (name && !seenAddons.has(name.toLowerCase())) {
        seenAddons.add(name.toLowerCase());
        addonCandidates.push({
          id: `addon-${name}`,
          type: "addon",
          value: name,
          label: name,
          description: "Addon Name",
        });
      }
      if (folderName && !seenAddons.has(folderName.toLowerCase())) {
        seenAddons.add(folderName.toLowerCase());
        addonCandidates.push({
          id: `folder-${folderName}`,
          type: "addon",
          value: folderName,
          label: folderName,
          description: "Folder Name",
        });
      }
    });

    if (q && addonCandidates.length > 0) {
      const addonFuse = new Fuse(addonCandidates, {
        keys: ["label"],
        threshold: 0.35,
      });
      addonFuse.search(q).forEach((m) => {
        result.push(m.item);
      });
    }

    // 3. Libraries (Dependencies)
    const uniqueLibs = new Set<string>();
    installed.forEach((a) => {
      if (a.metadata?.dependencies) {
        a.metadata.dependencies.forEach((dep: string) => uniqueLibs.add(dep));
      }
    });

    const libsArray = Array.from(uniqueLibs).map((lib) => ({ name: lib }));
    const depQueryMatch = q.match(/^(?:depends|dep):(.*)$/);
    const libFilterStr = depQueryMatch ? depQueryMatch[1].trim() : q;

    if (libFilterStr && libsArray.length > 0) {
      const libFuse = new Fuse(libsArray, {
        keys: ["name"],
        threshold: 0.35,
      });
      libFuse.search(libFilterStr).forEach((m) => {
        result.push({
          id: `lib-${m.item.name}`,
          type: "library",
          value: prefixStr + (showSyntaxes ? `depends:${m.item.name}` : m.item.name),
          label: showSyntaxes ? `depends:${m.item.name}` : m.item.name,
          description: "Library / Dependency",
        });
      });
    }

    // 4. Authors
    const authorQueryMatch = q.match(/^(?:author|auth):(.*)$/);
    const authorFilterStr = authorQueryMatch ? authorQueryMatch[1].trim() : "";

    const uniqueAuthors = new Map<string, { name: string; count: number }>();
    if (catalog) {
      catalog.forEach((a) => {
        if (a.author) {
          const lowerAuthor = a.author.toLowerCase();
          const entry = uniqueAuthors.get(lowerAuthor) || { name: a.author, count: 0 };
          entry.count++;
          uniqueAuthors.set(lowerAuthor, entry);
        }
      });
    }
    if (installed) {
      installed.forEach((a) => {
        if (a.metadata?.author) {
          const lowerAuthor = a.metadata.author.toLowerCase();
          const entry = uniqueAuthors.get(lowerAuthor) || { name: a.metadata.author, count: 0 };
          if (entry.count === 0) entry.count = 1;
          uniqueAuthors.set(lowerAuthor, entry);
        }
      });
    }

    const authorTargetStr = authorQueryMatch ? authorFilterStr : q;
    const authorCandidates = Array.from(uniqueAuthors.values());

    if (authorTargetStr && authorCandidates.length > 0) {
      const authorFuse = new Fuse(authorCandidates, {
        keys: ["name"],
        threshold: 0.35,
      });
      authorFuse.search(authorTargetStr).forEach((m) => {
        const authVal = m.item.name.includes(" ") ? `author:"${m.item.name}"` : `author:${m.item.name}`;
        result.push({
          id: `author-${m.item.name}`,
          type: "syntax",
          value: prefixStr + authVal,
          label: `author:${m.item.name}`,
          description: authorQueryMatch
            ? `${m.item.count} addon${m.item.count > 1 ? "s" : ""}`
            : `Author (${m.item.count} addon${m.item.count > 1 ? "s" : ""})`,
        });
      });
    }

    // 5. Addon Tags (user + source tags)
    const tagCounts = new Map<string, number>();
    installed.forEach((a) => {
      const eff = mergeEffectiveTags(
        a.tags,
        a.source_tags,
        computeAddonSourceTags(a.metadata?.category, a.is_library, a.metadata?.tags),
      );
      eff.forEach((t) => {
        tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      });
    });

    const tagQueryMatch = q.match(/^(?:tag|t):(.*)$/);
    const tagFilterStr = tagQueryMatch ? tagQueryMatch[1].trim() : q;
    const tagCandidates = Array.from(tagCounts.entries()).map(([tagName, count]) => ({
      name: tagName,
      count,
    }));

    if (tagCandidates.length > 0 && (tagQueryMatch || tagFilterStr.length >= 2)) {
      const matchedTags =
        tagFilterStr === ""
          ? tagCandidates.sort((a, b) => b.count - a.count).slice(0, 8).map((item) => ({ item }))
          : new Fuse(tagCandidates, { keys: ["name"], threshold: 0.35 }).search(tagFilterStr);

      matchedTags.forEach((m) => {
        result.push({
          id: `tag-${m.item.name}`,
          type: "syntax",
          value: prefixStr + `tag:${m.item.name}`,
          label: `tag:${m.item.name}`,
          description: `${m.item.count} addon${m.item.count > 1 ? "s" : ""}`,
        });
      });
    }

    // Priority Sort: Syntax first, then Addons, then Libraries
    const typeOrder = { syntax: 1, addon: 2, library: 3 };
    result.sort((a, b) => typeOrder[a.type] - typeOrder[b.type]);

    // Limit to top 15 suggestions to prevent lag
    return result.slice(0, 15);
  }, [searchQuery, installed, showSyntaxes, catalog]);

  return (
    <div className="relative flex-1">
      <Combobox
        value={searchQuery}
        onChange={(val: string | null) => {
          const nextVal = val || "";
          setSearchQuery(nextVal);
          if (onSelect) onSelect(nextVal);
        }}
      >
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone z-10" />
          <Combobox.Input
            className="w-full pl-10 pr-16 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors placeholder:text-eso-stone"
            placeholder="Search addons..."
            onChange={(event) => setSearchQuery(event.target.value)}
            displayValue={(item: string) => item}
            autoComplete="off"
          />
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2 text-eso-stone z-10">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="hover:text-eso-light"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {showSyntaxes && (
              <Popover className="relative flex items-center">
                <Popover.Button
                  type="button"
                  className="hover:text-eso-light focus:outline-none"
                >
                  <Info className="w-4 h-4" />
                </Popover.Button>
                <Popover.Panel className="absolute right-0 top-full mt-2 w-64 bg-eso-charcoal border border-eso-charcoal-light rounded-lg shadow-xl p-4 z-50 text-sm text-eso-light">
                  <h4 className="font-semibold text-eso-gold mb-2">
                    Advanced Search Options:
                  </h4>
                  <ul className="space-y-2 list-disc pl-4">
                    <li>
                      <code className="text-eso-stone">
                        depends:&lt;library&gt;
                      </code>{" "}
                      (e.g. depends:LibAddonMenu-2.0)
                    </li>
                    <li>
                      <code className="text-eso-stone">has:deps</code> or{" "}
                      <code className="text-eso-stone">has:dependencies</code>
                    </li>
                    <li>
                      <code className="text-eso-stone">depends:*</code> or{" "}
                      <code className="text-eso-stone">depends:any</code>
                    </li>
                    <li>
                      <code className="text-eso-stone">is:lib</code> or{" "}
                      <code className="text-eso-stone">is:dependency</code>
                    </li>
                    <li>
                      <code className="text-eso-stone">author:&lt;name&gt;</code> (e.g. author:bherville)
                    </li>
                    <li>
                      <code className="text-eso-stone">following:true</code> (only followed creators)
                    </li>
                    <li>
                      <code className="text-eso-stone">source:&lt;source&gt;</code> (e.g. source:esoui, source:mundus)
                    </li>
                    <li>
                      <code className="text-eso-stone">tag:&lt;tag&gt;</code> (e.g. tag:essential, tag:role:tank)
                    </li>
                    <li>
                      <code className="text-eso-stone">has:tags</code> or{" "}
                      <code className="text-eso-stone">tag:none</code>
                    </li>
                  </ul>
                </Popover.Panel>
              </Popover>
            )}
          </div>
        </div>
        {enableAutocomplete && suggestions.length > 0 && (
          <Combobox.Options className="absolute z-50 w-full mt-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg shadow-xl overflow-hidden max-h-64 overflow-y-auto">
            {suggestions.map((suggestion) => (
              <Combobox.Option
                key={suggestion.id}
                value={suggestion.value}
                className={({ active }) =>
                  `cursor-pointer select-none px-4 py-2 ${
                    active ? "bg-eso-navy text-eso-gold" : "text-eso-light"
                  }`
                }
              >
                {({ active }) => (
                  <div className="flex justify-between items-center">
                    <span
                      className={`block truncate ${active ? "font-medium" : "font-normal"}`}
                    >
                      {suggestion.label}
                    </span>
                    {suggestion.description && (
                      <span
                        className={`text-xs ml-2 ${active ? "text-eso-gold/70" : "text-eso-stone"}`}
                      >
                        {suggestion.description}
                      </span>
                    )}
                  </div>
                )}
              </Combobox.Option>
            ))}
          </Combobox.Options>
        )}
      </Combobox>
    </div>
  );
}
