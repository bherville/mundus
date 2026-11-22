package tags

import (
	"fmt"
	"regexp"
	"sort"
	"strings"
)

const (
	MaxTagLength     = 48
	MaxTagsPerEntity = 20

	MatchModeAll = "all"
	MatchModeAny = "any"

	RuleActionEnable  = "enable"
	RuleActionDisable = "disable"
)

var (
	keyPattern   = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]*$`)
	valuePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_.-]*$`)
	nonSlugRe    = regexp.MustCompile(`[^a-z0-9_.-]+`)
	multiDashRe  = regexp.MustCompile(`-+`)
)

// NormalizeTag validates and canonicalizes a single character or addon tag.
// It trims whitespace, lowercases, strips spaces around ':' (e.g. "role: tank" -> "role:tank"),
// and aliases "env:<val>" to "environment:<val>".
func NormalizeTag(raw string) (string, error) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if trimmed == "" {
		return "", fmt.Errorf("tag cannot be empty")
	}

	colonCount := strings.Count(trimmed, ":")
	if colonCount > 1 {
		return "", fmt.Errorf("invalid tag %q: at most one ':' separator is allowed", raw)
	}

	var canonical string
	if colonCount == 1 {
		idx := strings.IndexByte(trimmed, ':')
		key := strings.TrimSpace(trimmed[:idx])
		val := strings.TrimSpace(trimmed[idx+1:])
		if key == "" || val == "" {
			return "", fmt.Errorf("invalid tag %q: both namespace and value are required around ':'", raw)
		}
		if key == "env" {
			key = "environment"
		}
		if !keyPattern.MatchString(key) {
			return "", fmt.Errorf("invalid tag namespace %q (use letters, numbers, '-' or '_')", key)
		}
		if !valuePattern.MatchString(val) {
			return "", fmt.Errorf("invalid tag value %q (use letters, numbers, '.', '-' or '_')", val)
		}
		canonical = key + ":" + val
	} else {
		if !valuePattern.MatchString(trimmed) {
			return "", fmt.Errorf("invalid tag %q (use letters, numbers, '.', '-' or '_')", raw)
		}
		canonical = trimmed
	}

	if len(canonical) > MaxTagLength {
		return "", fmt.Errorf("tag %q exceeds maximum length of %d characters", canonical, MaxTagLength)
	}

	return canonical, nil
}

// NormalizeTags validates, normalizes, deduplicates, and deterministically sorts a slice of tags.
func NormalizeTags(raw []string) ([]string, error) {
	if len(raw) == 0 {
		return []string{}, nil
	}

	seen := make(map[string]struct{}, len(raw))
	out := make([]string, 0, len(raw))
	for _, entry := range raw {
		norm, err := NormalizeTag(entry)
		if err != nil {
			return nil, err
		}
		if _, exists := seen[norm]; exists {
			continue
		}
		seen[norm] = struct{}{}
		out = append(out, norm)
	}

	if len(out) > MaxTagsPerEntity {
		return nil, fmt.Errorf("cannot assign more than %d tags (got %d)", MaxTagsPerEntity, len(out))
	}

	SortTags(out)
	return out, nil
}

// NormalizeTagsLossy normalizes valid tags from raw and silently skips invalid entries.
func NormalizeTagsLossy(raw []string) []string {
	if len(raw) == 0 {
		return nil
	}
	seen := make(map[string]struct{}, len(raw))
	out := make([]string, 0, len(raw))
	for _, entry := range raw {
		norm, err := NormalizeTag(entry)
		if err != nil {
			continue
		}
		if _, exists := seen[norm]; exists {
			continue
		}
		seen[norm] = struct{}{}
		out = append(out, norm)
	}
	SortTags(out)
	return out
}

// MergeTags combines multiple tag slices, normalizes valid entries, deduplicates, and sorts.
func MergeTags(groups ...[]string) []string {
	seen := make(map[string]struct{})
	var out []string
	for _, g := range groups {
		for _, entry := range g {
			norm, err := NormalizeTag(entry)
			if err != nil {
				continue
			}
			if _, exists := seen[norm]; exists {
				continue
			}
			seen[norm] = struct{}{}
			out = append(out, norm)
		}
	}
	SortTags(out)
	return out
}

// SortTags sorts canonical tags deterministically:
// 1. role:* first
// 2. environment:* second
// 3. other key:value tags alphabetically
// 4. plain tags alphabetically
func SortTags(list []string) {
	sort.Slice(list, func(i, j int) bool {
		ri, ki, vi := sortRank(list[i])
		rj, kj, vj := sortRank(list[j])
		if ri != rj {
			return ri < rj
		}
		if ki != kj {
			return ki < kj
		}
		return vi < vj
	})
}

func sortRank(tag string) (rank int, key string, val string) {
	ns, v := ParseTag(tag)
	switch {
	case ns == "role":
		return 0, ns, v
	case ns == "environment":
		return 1, ns, v
	case ns != "":
		return 2, ns, v
	default:
		return 3, "", v
	}
}

// ParseTag splits a canonical tag into (namespace, value).
// Plain tags return ("", tag).
func ParseTag(tag string) (namespace string, value string) {
	if idx := strings.IndexByte(tag, ':'); idx != -1 {
		return tag[:idx], tag[idx+1:]
	}
	return "", tag
}

// SlugifyTagValue converts a human-readable metadata label (e.g., "Action Bars & UI")
// into a canonical tag value slug ("action-bars-ui").
func SlugifyTagValue(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	if s == "" {
		return ""
	}
	s = strings.ReplaceAll(s, "&", "-")
	s = nonSlugRe.ReplaceAllString(s, "-")
	s = multiDashRe.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-_.")
	if s == "" {
		return ""
	}
	return s
}

// CategoryTag converts a provider category name into a canonical "category:<slug>" tag,
// ignoring unmapped numeric category IDs and truncating safely to respect MaxTagLength.
func CategoryTag(category string) string {
	trimmed := strings.TrimSpace(category)
	if trimmed == "" || isAllDigits(trimmed) {
		return ""
	}
	slug := SlugifyTagValue(trimmed)
	if slug == "" {
		return ""
	}
	const prefix = "category:"
	maxValLen := MaxTagLength - len(prefix)
	if len(slug) > maxValLen {
		slug = strings.TrimRight(slug[:maxValLen], "-_.")
	}
	if slug == "" {
		return ""
	}
	norm, err := NormalizeTag(prefix + slug)
	if err != nil {
		return ""
	}
	return norm
}

func isAllDigits(s string) bool {
	if s == "" {
		return false
	}
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

// ComputeAddonSourceTags derives read-only canonical tags from an addon's metadata
// (provider category, library flag, and provider-supplied tags).
func ComputeAddonSourceTags(category string, isLibrary bool, metadataTags []string) []string {
	var derived []string
	if catTag := CategoryTag(category); catTag != "" {
		derived = append(derived, catTag)
	}
	if isLibrary || strings.Contains(strings.ToLower(category), "librar") {
		derived = append(derived, "type:library")
	}
	derived = append(derived, metadataTags...)
	return NormalizeTagsLossy(derived)
}

// NormalizeMatchMode validates and normalizes a tag rule match mode ("all" or "any").
func NormalizeMatchMode(mode string) (string, error) {
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "", MatchModeAll:
		return MatchModeAll, nil
	case MatchModeAny:
		return MatchModeAny, nil
	default:
		return "", fmt.Errorf("invalid match mode %q (valid: all, any)", mode)
	}
}

// NormalizeRuleAction validates and normalizes an addon tag rule action ("enable" or "disable").
func NormalizeRuleAction(action string) (string, error) {
	switch strings.ToLower(strings.TrimSpace(action)) {
	case RuleActionEnable:
		return RuleActionEnable, nil
	case RuleActionDisable:
		return RuleActionDisable, nil
	default:
		return "", fmt.Errorf("invalid rule action %q (valid: enable, disable)", action)
	}
}

// MatchesTagRule checks whether entityTags satisfies ruleTags under matchMode ("all" or "any").
// An empty ruleTags slice never matches.
func MatchesTagRule(entityTags, ruleTags []string, matchMode string) bool {
	if len(ruleTags) == 0 || len(entityTags) == 0 {
		return false
	}

	mode := strings.ToLower(strings.TrimSpace(matchMode))
	if mode == "" {
		mode = MatchModeAll
	}

	entitySet := make(map[string]struct{}, len(entityTags))
	for _, t := range entityTags {
		if norm, err := NormalizeTag(t); err == nil {
			entitySet[norm] = struct{}{}
		}
	}

	if mode == MatchModeAny {
		for _, rt := range ruleTags {
			if norm, err := NormalizeTag(rt); err == nil {
				if _, ok := entitySet[norm]; ok {
					return true
				}
			}
		}
		return false
	}

	// Default: "all" (every rule tag must be present on the entity)
	matchedAny := false
	for _, rt := range ruleTags {
		norm, err := NormalizeTag(rt)
		if err != nil {
			return false
		}
		matchedAny = true
		if _, ok := entitySet[norm]; !ok {
			return false
		}
	}
	return matchedAny
}

// CountMatchedTags counts how many unique normalized tags in ruleTags are present in entityTags.
func CountMatchedTags(entityTags, ruleTags []string) int {
	if len(entityTags) == 0 || len(ruleTags) == 0 {
		return 0
	}
	entitySet := make(map[string]struct{}, len(entityTags))
	for _, t := range entityTags {
		if norm, err := NormalizeTag(t); err == nil {
			entitySet[norm] = struct{}{}
		}
	}
	seenRule := make(map[string]struct{}, len(ruleTags))
	count := 0
	for _, rt := range ruleTags {
		norm, err := NormalizeTag(rt)
		if err != nil {
			continue
		}
		if _, dup := seenRule[norm]; dup {
			continue
		}
		seenRule[norm] = struct{}{}
		if _, ok := entitySet[norm]; ok {
			count++
		}
	}
	return count
}

// MigrateLegacyRoleEnv merges legacy single-select Role and Environment values
// into canonical tags ("role:<r>", "environment:<e>") alongside existing tags.
func MigrateLegacyRoleEnv(role, environment string, existing []string) []string {
	var merged []string
	merged = append(merged, existing...)
	if r := strings.ToLower(strings.TrimSpace(role)); r != "" && r != "none" && r != "-" && r != "unset" {
		merged = append(merged, "role:"+r)
	}
	if e := strings.ToLower(strings.TrimSpace(environment)); e != "" && e != "none" && e != "-" && e != "unset" {
		merged = append(merged, "environment:"+e)
	}
	return NormalizeTagsLossy(merged)
}

// DeriveLegacyRoleEnv projects the first known role (dps, healer, tank) and
// environment (pve, pvp) from canonical tags for read-only backward compatibility.
func DeriveLegacyRoleEnv(canonicalTags []string) (role string, environment string) {
	for _, t := range canonicalTags {
		ns, val := ParseTag(t)
		if ns == "role" && role == "" {
			switch val {
			case "dps", "healer", "tank":
				role = val
			}
		} else if ns == "environment" && environment == "" {
			switch val {
			case "pve", "pvp":
				environment = val
			}
		}
	}
	return role, environment
}

// MigrateLegacyAutoSwitchKey converts a legacy CharacterAutoSwitchConfig.Mappings key
// (e.g., "dps+pve", "role:tank", "env:pvp") into canonical tag slice(s).
func MigrateLegacyAutoSwitchKey(key string) ([]string, bool) {
	raw := strings.ToLower(strings.TrimSpace(key))
	if raw == "" {
		return nil, false
	}

	if strings.HasPrefix(raw, "role:") || strings.HasPrefix(raw, "env:") || strings.HasPrefix(raw, "environment:") {
		norm, err := NormalizeTag(raw)
		if err != nil {
			return nil, false
		}
		return []string{norm}, true
	}

	normalizedCombo := strings.ReplaceAll(strings.ReplaceAll(raw, "|", "+"), "/", "+")
	parts := strings.Split(normalizedCombo, "+")
	if len(parts) == 2 {
		rNorm, rErr := NormalizeTag("role:" + strings.TrimSpace(parts[0]))
		eNorm, eErr := NormalizeTag("environment:" + strings.TrimSpace(parts[1]))
		if rErr == nil && eErr == nil {
			res, err := NormalizeTags([]string{rNorm, eNorm})
			if err == nil && len(res) == 2 {
				return res, true
			}
		}
	}

	return nil, false
}
