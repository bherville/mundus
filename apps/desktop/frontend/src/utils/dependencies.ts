/**
 * Dependency-name matching helpers.
 *
 * ESO addon manifests frequently declare dependencies using the library's
 * embedded API version, for example `## DependsOn: LibMediaProvider-1.0`, while
 * the library is actually installed in a folder named `LibMediaProvider`
 * (without the suffix). Comparing the raw strings causes the dependency to be
 * reported as permanently "missing", and any manual link fails to "stick"
 * because the next scan re-derives the same mismatched name.
 *
 * These helpers normalize names so that `LibMediaProvider-1.0` and
 * `LibMediaProvider` compare as equal, while libraries whose folders
 * legitimately include the suffix (e.g. `LibAddonMenu-2.0`) still match because
 * we compare both the raw and normalized forms.
 */

// Matches a single trailing API-version suffix, e.g. "-1.0", "-2.0", "-100".
const LIB_API_VERSION_SUFFIX = /-[0-9]+(?:\.[0-9]+)*$/;

/**
 * Returns the canonical, lowercased form of an addon/dependency name by
 * stripping a trailing ESO library API-version suffix.
 */
export function normalizeDependencyName(name: string): string {
  return name.replace(LIB_API_VERSION_SUFFIX, "").toLowerCase();
}

/**
 * Builds a set of installed identifiers (addon names, manifest names and folder
 * names) in both their raw lowercased and normalized forms, suitable for
 * checking whether a declared dependency is satisfied.
 */
export function buildInstalledDependencyKeys(
  installed: Array<{
    metadata?: { name?: string };
    manifest_name?: string;
    installed_path?: string;
  }>,
): Set<string> {
  const keys = new Set<string>();
  const add = (value?: string) => {
    if (!value) return;
    const lower = value.toLowerCase();
    keys.add(lower);
    keys.add(normalizeDependencyName(value));
  };

  installed.forEach((inst) => {
    add(inst?.metadata?.name);
    add(inst?.manifest_name);
    const folder = inst?.installed_path
      ? String(inst.installed_path).split(/[\\/]/).pop() || ""
      : "";
    add(folder);
  });

  return keys;
}

/**
 * Returns true when a declared dependency is satisfied by one of the installed
 * keys, matching on both the raw lowercased name and the normalized name.
 */
export function isDependencySatisfied(
  dep: string,
  installedKeys: Set<string>,
): boolean {
  if (!dep) return true;
  return (
    installedKeys.has(dep.toLowerCase()) ||
    installedKeys.has(normalizeDependencyName(dep))
  );
}
