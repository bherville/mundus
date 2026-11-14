/**
 * Custom Changeset changelog formatter for Mundus.
 * Formats user-facing release notes without raw git commit hashes.
 */

const getReleaseLine = async (changeset, _type) => {
  if (!changeset || !changeset.summary) {
    return "";
  }

  const lines = changeset.summary.split("\n").map((line) => line.trimEnd());

  // Find first non-empty line
  const firstNonEmptyIndex = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIndex === -1) {
    return "";
  }

  const trimmedLines = lines.slice(firstNonEmptyIndex);
  const firstLine = trimmedLines[0].trim();

  // If already formatted with markdown headers or bullets, preserve structure
  const isStructured =
    firstLine.startsWith("#") ||
    firstLine.startsWith("- ") ||
    firstLine.startsWith("* ");

  if (isStructured) {
    return trimmedLines.join("\n").trim();
  }

  // Otherwise, assign a semantic default header based on release type and format as a bullet point
  const defaultCategory =
    _type === "major" || _type === "minor" ? "Features" : "Fixes";
  const [first, ...rest] = trimmedLines;
  let result = `### ${defaultCategory}\n\n- ${first.trim()}`;
  if (rest.length > 0) {
    result += `\n${rest.map((l) => (l.trim() ? `  ${l}` : "")).join("\n")}`;
  }
  return result.trim();
};

const getDependencyReleaseLine = async (changesets, dependenciesUpdated) => {
  if (!dependenciesUpdated || dependenciesUpdated.length === 0) return "";
  const updatedDependenciesList = dependenciesUpdated.map(
    (dependency) => `  - ${dependency.name}@${dependency.newVersion}`,
  );
  return `- Updated dependencies:\n${updatedDependenciesList.join("\n")}`;
};

module.exports = {
  getReleaseLine,
  getDependencyReleaseLine,
  default: {
    getReleaseLine,
    getDependencyReleaseLine,
  },
};
