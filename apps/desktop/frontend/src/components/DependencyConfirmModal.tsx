import React, { useState } from "react";
import { X, HelpCircle, Search, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { domain } from "../../wailsjs/go/models";
import { AddonCard } from "./AddonCard";
import { useAddonStore } from "../stores/addonStore";
import { useHelpStore } from "../stores/helpStore";
import { SearchAddons } from "../../wailsjs/go/main/App";
import { AutocompleteSearch } from "./AutocompleteSearch";
import { AddonUrlInput } from "./AddonUrlInput";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

interface MissingDependencyRowProps {
  dep: {
    metadata: domain.AddonMetadata;
    status: "installed" | "available";
    requestedName?: string;
  };
  index: number;
  onResolve: (metadata: domain.AddonMetadata) => void;
  onIgnore: () => void;
}

function MissingDependencyRow({
  dep,
  index,
  onResolve,
  onIgnore,
}: MissingDependencyRowProps) {
  const initialQuery = dep.requestedName || dep.metadata.name || "";
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<domain.AddonMetadata[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [showSearch, setShowSearch] = useState(!dep.metadata.id); // Auto-show if no ID in catalog
  const [linking, setLinking] = useState(false);
  const { installed, getAddonDetails } = useAddonStore();

  const handleSearch = async (overrideQuery?: string) => {
    const searchTerm = overrideQuery !== undefined ? overrideQuery : query;
    if (!searchTerm.trim()) return;

    // Check if the selected/searched name is an installed addon!
    const matchedInstalled = installed.find((inst) => {
      const folder = inst.installed_path
        ? inst.installed_path.split(/[\\/]/).pop() || ""
        : "";
      return (
        inst.metadata?.name?.toLowerCase() === searchTerm.toLowerCase() ||
        inst.manifest_name?.toLowerCase() === searchTerm.toLowerCase() ||
        folder.toLowerCase() === searchTerm.toLowerCase()
      );
    });

    if (matchedInstalled && matchedInstalled.metadata) {
      onResolve(matchedInstalled.metadata);
      setShowSearch(false);
      setResults([]);
      toast.success(
        `Resolved dependency to installed addon: ${matchedInstalled.metadata.name}`,
      );
      return;
    }

    setSearching(true);
    setHasSearched(true);
    try {
      const res = await SearchAddons(
        searchTerm,
        domain.ProviderInfo.createFrom({ id: "", name: "" }),
      );
      setResults(res || []);
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const handleManualLinkSubmit = async (input: string) => {
    setLinking(true);
    try {
      const meta = await getAddonDetails(input);
      if (meta && meta.id) {
        onResolve(meta);
        setShowSearch(false);
        setResults([]);
        toast.success(`Successfully resolved dependency to ${meta.name}!`);
      } else {
        toast.error("Could not find addon details for the provided URL or ID.");
      }
    } catch (err: any) {
      toast.error("Failed to retrieve addon details: " + (err.message || err));
    } finally {
      setLinking(false);
    }
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setHasSearched(false);
  };

  return (
    <div className="border border-eso-charcoal rounded-lg p-3 bg-eso-navy/30 flex flex-col gap-2">
      {dep.requestedName &&
        dep.metadata.name &&
        dep.requestedName.toLowerCase() !== dep.metadata.name.toLowerCase() && (
          <div className="text-[11px] text-eso-stone">
            Required dependency:{" "}
            <span className="font-semibold text-eso-gold">
              {dep.requestedName}
            </span>
          </div>
        )}
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0 flex-1">
          {dep.metadata.id ? (
            <AddonCard addon={dep.metadata} status="available" compact={true} />
          ) : (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex justify-between items-center text-sm text-red-400">
              <div>
                <strong>{dep.requestedName || dep.metadata.name}</strong> - Not found in catalog.
                Please search and select manually.
              </div>
              <button
                onClick={onIgnore}
                className="ml-3 px-3 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded text-xs transition-colors font-medium"
              >
                Ignore
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowSearch(!showSearch)}
          className="px-2.5 py-1 text-xs bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded border border-eso-charcoal transition-colors shrink-0 font-semibold"
        >
          {showSearch ? "Hide Search" : "Search Catalog"}
        </button>
      </div>

      {showSearch && (
        <div className="mt-2 p-3 bg-eso-navy/50 border border-eso-charcoal rounded-lg space-y-3 animate-fadeIn">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="flex gap-2 items-center"
          >
            <AutocompleteSearch
              searchQuery={query}
              setSearchQuery={handleQueryChange}
              installed={[]}
              showSyntaxes={false}
              onSelect={(val) => handleSearch(val)}
            />
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg text-sm hover:bg-yellow-500 transition-colors disabled:opacity-50 flex items-center gap-1.5 shrink-0"
            >
              {searching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search</span>
            </button>
          </form>

          {results.length > 0 && (
            <div className="max-h-[150px] overflow-y-auto divide-y divide-eso-charcoal border border-eso-charcoal rounded bg-eso-navy custom-scrollbar">
              {results.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  onClick={() => {
                    onResolve(r);
                    setShowSearch(false);
                    setResults([]);
                  }}
                  className="w-full text-left p-2 hover:bg-eso-gold/10 text-xs flex justify-between items-center gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-eso-light block truncate">
                      {r.name}
                    </span>
                    <span className="text-eso-stone block truncate">
                      by {r.author}
                    </span>
                  </div>
                  <span className="font-mono text-eso-gold text-[10px] shrink-0">
                    v{r.version}
                  </span>
                </button>
              ))}
            </div>
          )}
          {results.length === 0 && !searching && hasSearched && (
            <p className="text-[11px] text-eso-stone italic">
              No results found. Try a different query.
            </p>
          )}

          <div className="pt-2.5 border-t border-eso-charcoal/50">
            <p className="text-[11px] text-eso-stone mb-1.5 font-medium">
              Or manually link via ESOUI URL or ID:
            </p>
            <AddonUrlInput
              onSubmit={handleManualLinkSubmit}
              disabled={linking}
              isProcessing={linking}
              buttonText="Link"
              placeholder="e.g. https://www.esoui.com/downloads/info... or ID"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function DependencyConfirmModal() {
  const {
    depModal,
    closeDependencyModal,
    setDependencyModalMetadata,
    installWithDependencies,
    installOnly,
  } = useAddonStore();

  const isHelpDrawerOpen = useHelpStore((state) => state.isDrawerOpen);

  if (!depModal || !depModal.isOpen) return null;

  const missingDeps = depModal.dependencies
    .map((dep, index) => ({ dep, index }))
    .filter(({ dep }) => dep.status === "available");
  const installedDeps = depModal.dependencies
    .map((dep, index) => ({ dep, index }))
    .filter(({ dep }) => dep.status === "installed");

  return (
    <Dialog
      open={depModal.isOpen}
      onClose={() => {
        if (!isHelpDrawerOpen) {
          closeDependencyModal();
        }
      }}
      className="relative z-[110]"
    >
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-2xl w-full flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
            <div className="flex items-center gap-3">
              <HelpCircle className="w-6 h-6 text-eso-gold" />
              <DialogTitle className="text-xl font-display text-eso-light">
                {depModal.addonName === "Missing Dependencies"
                  ? "Resolve Missing Dependencies"
                  : "Dependencies Required"}
              </DialogTitle>
              <HelpButton topicId="managing-addons#dependencies" />
            </div>
            <button
              onClick={closeDependencyModal}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 text-eso-stone flex flex-col gap-4 overflow-y-auto max-h-[50vh] custom-scrollbar">
            <p className="text-sm">
              {depModal.addonName === "Missing Dependencies" ? (
                <span>
                  Unresolved library dependencies were found in your installed
                  addons.
                </span>
              ) : depModal.hasParentAddon ? (
                <span>
                  <strong className="text-eso-light">
                    {depModal.addonName}
                  </strong>{" "}
                  depends on the following libraries.
                </span>
              ) : (
                <span>
                  Resolving dependency{" "}
                  <strong className="text-eso-light">
                    {depModal.addonName}
                  </strong>
                  .
                </span>
              )}
            </p>

            {missingDeps.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-eso-gold">
                  Missing Dependencies (Will be Installed)
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {missingDeps.map(({ dep, index }) => (
                    <MissingDependencyRow
                      key={dep.metadata.id || dep.metadata.name || index}
                      dep={dep}
                      index={index}
                      onResolve={(meta) =>
                        setDependencyModalMetadata(index, meta)
                      }
                      onIgnore={() => {
                        const newDeps = [...depModal.dependencies];
                        newDeps.splice(index, 1);
                        useAddonStore.setState({
                          depModal: { ...depModal, dependencies: newDeps },
                        });
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {installedDeps.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                  Satisfied Dependencies (Already Installed)
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {installedDeps.map(({ dep, index: originalIndex }, idx) => (
                    <AddonCard
                      key={
                        dep.metadata.id || dep.metadata.name || originalIndex
                      }
                      addon={dep.metadata}
                      status="installed"
                      compact={true}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-eso-charcoal flex flex-col sm:flex-row justify-end gap-3 bg-eso-charcoal/10 rounded-b-xl">
            <button
              onClick={closeDependencyModal}
              className="px-4 py-2 text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal outline-none focus:ring-2 focus:ring-eso-gold"
            >
              Cancel
            </button>
            {depModal.hasParentAddon ? (
              <>
                <button
                  onClick={installOnly}
                  className="px-4 py-2 font-semibold rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal transition-colors outline-none focus:ring-2 focus:ring-eso-gold"
                >
                  Install Only
                </button>
                <button
                  onClick={installWithDependencies}
                  className="px-4 py-2 font-semibold rounded-lg bg-eso-gold hover:bg-yellow-500 text-eso-navy border border-transparent transition-colors outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-eso-navy focus:ring-eso-gold"
                >
                  Install with Dependencies
                </button>
              </>
            ) : (
              <button
                onClick={installWithDependencies}
                className="px-4 py-2 font-semibold rounded-lg bg-eso-gold hover:bg-yellow-500 text-eso-navy border border-transparent transition-colors outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-eso-navy focus:ring-eso-gold"
              >
                Confirm & Install
              </button>
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
