---
id: search-syntax
title: "Search & Filter Syntax"
category: addons
summary: "Unified search and filter tag syntax across desktop and CLI."
tags: [search, filter, tags, author, category, query]
relatedViews: [installed, browse]
cliCommand: mundus-cli list --query "..."
order: 25
---

# Search & Filter Syntax

Mundus features a unified search engine across both desktop search bars and CLI query flags (`--query`). You can combine free-text terms, structured tag filters, quoted phrases, and negation.

## Overview

A query consists of one or more free-text words and optional `key:value` tags. Multiple terms are combined with logical `AND`.

Example:
```text
combat author:sirinsidiator -has:conflict
```
This query matches addons containing the word "combat", created by "sirinsidiator", and excluding any addons with folder conflicts.

## Tag Filters

The following tag keywords are supported:

<!-- AUTO-GENERATED-SEARCH:START -->
| Filter Keyword | Aliases | Expected Values | Description | Example Query |
| :--- | :--- | :--- | :--- | :--- |
| `author:` | `auth:` | <name> | Filter addons created by a specific author or maintainer (partial match). | `author:sirinsidiator` |
| `category:` | `cat:` | <name> | Filter addons by category name (e.g., Combat, Bags, Map). | `category:"Action Bars"` |
| `depends:` | `dep:` | <library-or-addon> | Filter addons that depend on a specific library or addon. | `depends:LibAddonMenu-2.0` |
| `folder:` | `dir:` | <name> | Filter installed addons by their folder directory name. | `folder:BanditsUserInterface` |
| `has:` | - | `update`, `missing`, `conflict`, `deps`, `tags` | Filter addons having updates available, missing dependencies, folder conflicts, dependencies, or user tags. | `has:tags` |
| `is:` | - | `enabled`, `disabled`, `lib`, `unmanaged`, `updated` | Filter addons by active status, type (library vs addon), or state. | `is:enabled` |
| `tag:` | `t:` | <tag|namespace:value|none> | Filter addons by user-assigned or source-derived tags (exact tag, namespace prefix, or 'none'). | `tag:environment:pvp` |
| `following:` | - | `true`, `false` | Filter addons by whether you are following the author. | `following:true` |
| `provider:` | `source:`, `src:` | `esoui`, `mundus` | Filter addons by provider catalog origin. | `provider:esoui` |
<!-- AUTO-GENERATED-SEARCH:END -->

## Negation and Quotes

- **Negation (`-`)**: Prefix any tag with a minus sign `-` to exclude matching items (e.g., `-is:lib`, `-cat:Auction`).
- **Quotes (`"..."` or `'...'`)**: Wrap values containing spaces in quotes (e.g., `author:"Sir Insidiator"`, `category:"Action Bars"`).
- **Multiple Values (Comma-Separated)**: Match multiple values by separating with commas (e.g., `cat:Combat,Bags`).

## Examples

- Find all enabled addons that have updates available:
  ```text
  is:enabled has:update
  ```
- Find addons by followed authors in the Combat category:
  ```text
  following:true category:Combat
  ```
- List standalone addons (excluding shared libraries):
  ```text
  -is:lib
  ```
- CLI example:
  ```bash
  mundus-cli list --query "author:sirinsidiator is:enabled"
  ```
