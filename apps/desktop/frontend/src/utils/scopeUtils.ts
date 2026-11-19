import { domain } from "../../wailsjs/go/models";

export interface CharacterScopeCounts {
  total: number;
  active: number;
  hidden: number;
}

/**
 * Returns characters from `scopes.characters` that are not attached to any
 * account entry in `scopes.accounts` (for example, deleted characters found in
 * AddOnSettings.txt that no longer match a ZO_Ingame.lua account).
 */
export function getUnassignedCharacters(
  scopes: domain.AddonScopes | null | undefined,
): domain.CharacterScope[] {
  if (!scopes) return [];
  const accountCharKeys = new Set<string>();
  (scopes.accounts || []).forEach((acc) => {
    (acc.characters || []).forEach((c) => {
      accountCharKeys.add(c.key.toLowerCase());
    });
  });

  return (scopes.characters || []).filter(
    (c) => !accountCharKeys.has(c.key.toLowerCase()),
  );
}

/**
 * Collects all unique characters across accounts and unassigned characters,
 * preserving account-level hidden inheritance.
 */
function collectUniqueCharacters(
  scopes: domain.AddonScopes | null | undefined,
): Array<{ char: domain.CharacterScope; isHidden: boolean }> {
  if (!scopes) return [];
  const seen = new Map<string, { char: domain.CharacterScope; isHidden: boolean }>();

  (scopes.accounts || []).forEach((acc) => {
    const accHidden = Boolean(acc.is_hidden);
    (acc.characters || []).forEach((c) => {
      const lower = c.key.toLowerCase();
      seen.set(lower, {
        char: c,
        isHidden: accHidden || Boolean(c.is_hidden),
      });
    });
  });

  (scopes.characters || []).forEach((c) => {
    const lower = c.key.toLowerCase();
    if (!seen.has(lower)) {
      seen.set(lower, {
        char: c,
        isHidden: Boolean(c.is_hidden),
      });
    }
  });

  return Array.from(seen.values());
}

/**
 * Computes total, active (visible), and hidden character counts from scopes.
 */
export function getCharacterCounts(
  scopes: domain.AddonScopes | null | undefined,
): CharacterScopeCounts {
  const entries = collectUniqueCharacters(scopes);
  let active = 0;
  let hidden = 0;
  for (const entry of entries) {
    if (entry.isHidden) {
      hidden++;
    } else {
      active++;
    }
  }
  return { total: entries.length, active, hidden };
}

/**
 * Returns a lowercase Set of character keys that are currently hidden
 * (either directly or via a hidden parent account).
 */
export function getHiddenCharacterKeySet(
  scopes: domain.AddonScopes | null | undefined,
): Set<string> {
  const hiddenSet = new Set<string>();
  for (const entry of collectUniqueCharacters(scopes)) {
    if (entry.isHidden) {
      hiddenSet.add(entry.char.key.toLowerCase());
    }
  }
  return hiddenSet;
}
