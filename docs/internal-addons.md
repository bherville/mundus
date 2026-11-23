# Internal Addons in Mundus

The Mundus repository supports internally managed ESO addons that are built, versioned, embedded in the application, and published alongside releases automatically.

---

## Adding a New Internal Addon

Follow these steps to add a new internal addon to the workspace:

### 1. Create the Directory Structure

Create a new directory in the `apps/` directory (e.g., `apps/mundus-my-addon`).
Inside it, place the addon's source files. An ESO addon typically requires at minimum:

- An ESO manifest file (e.g., `!MundusMyAddon.txt` or `MundusMyAddon.txt`).
- The Lua source file(s) referenced by the manifest.
- A `CHANGELOG.md` file.

### 2. Add `package.json`

To integrate the addon with the pnpm workspace, Changeset-based versioning, and the embed/release pipelines, create a `package.json` file in the addon's directory:

```json
{
  "name": "mundus-my-addon",
  "version": "1.0.0",
  "private": true,
  "mundusAddon": true
}
```

> [!IMPORTANT]
> The `"mundusAddon": true` flag is the key declaration. The build, packaging, and sync scripts use it to identify internal addons dynamically.

### 3. Create the ESO Manifest

Create the manifest `.txt` file (e.g., `!MundusMyAddon.txt`). Ensure it contains the standard ESO tags:

```ini
## Title: Mundus My Addon
## Author: Bherville
## Version: 1.0.0
## Description: A brief description of the addon.
```

### 4. Create `CHANGELOG.md`

Add a `CHANGELOG.md` file in the root of the addon directory. This file will be parsed by the backend to display the addon's changelog in the Mundus UI.

---

## How It Works Under the Hood

The workspace uses a set of automated scripts to manage addons without manual intervention:

1. **Embedding (`tools/copy-addons-to-embed.js`):**
   When `go generate` is run on the backend (`libs/core/provider/mundus`), this script runs first. It clears and rebuilds `libs/core/provider/mundus/embed_addons/`, copying the addon directories (while stripping `package.json` to prevent Nx project graph pollution).
2. **Version Synchronization (`tools/sync-addon-versions.js`):**
   Triggered by Changesets during a version bump. It syncs the `version` field from each addon's `package.json` into its `.txt` manifest file's `## Version:` directive, then triggers `go generate`.

3. **Packaging (`tools/build-addon-zips.go`):**
   Executed during the GitLab CI release job. It packages each flagged addon into a `.zip` archive named `mundus-addon-<name>-v<version>.zip` (with files wrapped under a root directory matching the manifest filename, as required by ESO). It also generates a `.sha256` checksum.

4. **GitLab Release:**
   The release job uploads these generated `.zip` and `.sha256` files as official release assets automatically.

---

## Character Showcase SavedVariables Contract (`MundusAdvisor.lua`)

Because the `MundusAdvisor` addon Lua source is packaged outside this repository, this section documents the SavedVariables contract expected by `libs/core/characters/parser.go`.

### Active Mount & Non-Combat Pet (Active-Only Scan)

To keep SavedVariables lightweight and avoid scanning full collectible catalogs, `MundusAdvisor` must record **only** the character's currently active Mount and currently active Non-Combat Pet:

```lua
-- Active-only scan (never iterate all owned mounts or pets)
local mountId = GetActiveCollectibleByType(COLLECTIBLE_CATEGORY_TYPE_MOUNT)
if mountId and mountId > 0 then
  local name, _, icon = GetCollectibleInfo(mountId)
  charEntry.activeMount = { id = mountId, name = zo_strformat("<<1>>", name), icon = icon }
else
  charEntry.activeMount = nil
end

local petId = GetActiveCollectibleByType(COLLECTIBLE_CATEGORY_TYPE_VANITY_PET)
if petId and petId > 0 then
  local name, _, icon = GetCollectibleInfo(petId)
  charEntry.activeNonCombatPet = { id = petId, name = zo_strformat("<<1>>", name), icon = icon }
else
  charEntry.activeNonCombatPet = nil
end
```

For backward compatibility, the Go parser also promotes `appearance.active.mount` and `appearance.active.non_combat_pet` (`nonCombatPet`, `vanity_pet`, `vanityPet`, `pet`) when top-level `activeMount` / `activeNonCombatPet` fields are absent, and deduplicates them from `Appearance.Active`.
