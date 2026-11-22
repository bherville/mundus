package search

import (
	"sort"
	"strings"

	"github.com/google/shlex"
	"github.com/lithammer/fuzzysearch/fuzzy"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/tags"
)

// TagFilter represents a parsed key:value token from a search query.
type TagFilter struct {
	Key     string
	Value   string
	Negated bool
}

// ParsedQuery represents the structured output of parsing a search string.
type ParsedQuery struct {
	Raw    string
	Text   string
	Tokens []string
	Tags   []TagFilter
}

// SearchContext provides external runtime state required for evaluating certain tags.
type SearchContext struct {
	DependencyGraph    *domain.DependencyGraph
	FollowedAuthors    []domain.FollowedAuthor
	InstalledKeys      map[string]bool // Folders or normalized names of installed addons
	SelectedProviderID string
}

// ParseQuery tokenizes a query string into structured tags and free text.
// It supports:
// - key:value tags (e.g., author:sirinsidiator, depends:LibAddonMenu-2.0)
// - quoted values (e.g., author:"Sir Insidiator", category:"Action Bars")
// - negated tags (e.g., -is:lib, -author:foo)
// - free text with spaces and quotes
func ParseQuery(query string) ParsedQuery {
	raw := strings.TrimSpace(query)
	if raw == "" {
		return ParsedQuery{}
	}

	var tags []TagFilter
	var textTokens []string

	// Tokenize keeping quotes together
	tokens := splitTokens(raw)

	for _, token := range tokens {
		negated := false
		trimmed := token
		if strings.HasPrefix(trimmed, "-") && len(trimmed) > 1 {
			negated = true
			trimmed = trimmed[1:]
		}

		colonIdx := strings.Index(trimmed, ":")
		if colonIdx > 0 {
			key := strings.ToLower(trimmed[:colonIdx])
			val := strings.Trim(trimmed[colonIdx+1:], `"'`)
			// Check if it's a known tag key or alias
			if isKnownTag(key) {
				tags = append(tags, TagFilter{
					Key:     canonicalTagKey(key),
					Value:   val,
					Negated: negated,
				})
				continue
			}
		}

		// Not a tag, treat as free-text token
		cleanText := strings.Trim(token, `"'`)
		if cleanText != "" {
			textTokens = append(textTokens, cleanText)
		}
	}

	return ParsedQuery{
		Raw:    raw,
		Text:   strings.Join(textTokens, " "),
		Tokens: textTokens,
		Tags:   tags,
	}
}

// TagDoc represents self-documenting metadata for a search filter tag.
type TagDoc struct {
	Key         string   `json:"key"`
	Aliases     []string `json:"aliases"`
	Values      string   `json:"values"`
	Description string   `json:"description"`
	Example     string   `json:"example"`
}

// AllTagDocs returns the canonical documentation definitions for search filter tags.
func AllTagDocs() []TagDoc {
	return []TagDoc{
		{
			Key:         "author",
			Aliases:     []string{"auth"},
			Values:      "<name>",
			Description: "Filter addons created by a specific author or maintainer (partial match).",
			Example:     "author:sirinsidiator",
		},
		{
			Key:         "category",
			Aliases:     []string{"cat"},
			Values:      "<name>",
			Description: "Filter addons by category name (e.g., Combat, Bags, Map).",
			Example:     `category:"Action Bars"`,
		},
		{
			Key:         "depends",
			Aliases:     []string{"dep"},
			Values:      "<library-or-addon>",
			Description: "Filter addons that depend on a specific library or addon.",
			Example:     "depends:LibAddonMenu-2.0",
		},
		{
			Key:         "folder",
			Aliases:     []string{"dir"},
			Values:      "<name>",
			Description: "Filter installed addons by their folder directory name.",
			Example:     "folder:BanditsUserInterface",
		},
		{
			Key:         "has",
			Aliases:     nil,
			Values:      "update, missing, conflict, deps, tags",
			Description: "Filter addons having updates available, missing dependencies, folder conflicts, dependencies, or user tags.",
			Example:     "has:tags",
		},
		{
			Key:         "is",
			Aliases:     nil,
			Values:      "enabled, disabled, lib, unmanaged, updated",
			Description: "Filter addons by active status, type (library vs addon), or state.",
			Example:     "is:enabled",
		},
		{
			Key:         "tag",
			Aliases:     []string{"t"},
			Values:      "<tag|namespace:value|none>",
			Description: "Filter addons by user-assigned or source-derived tags (exact tag, namespace prefix, or 'none').",
			Example:     "tag:environment:pvp",
		},
		{
			Key:         "following",
			Aliases:     nil,
			Values:      "true, false",
			Description: "Filter addons by whether you are following the author.",
			Example:     "following:true",
		},
		{
			Key:         "provider",
			Aliases:     []string{"source", "src"},
			Values:      "esoui, mundus",
			Description: "Filter addons by provider catalog origin.",
			Example:     "provider:esoui",
		},
	}
}

func isKnownTag(k string) bool {
	switch k {
	case "author", "auth",
		"depends", "dep",
		"folder", "dir",
		"has",
		"is",
		"tag", "t",
		"following",
		"category", "cat",
		"provider", "source", "src":
		return true
	default:
		return false
	}
}

func canonicalTagKey(k string) string {
	switch k {
	case "auth":
		return "author"
	case "dep":
		return "depends"
	case "cat":
		return "category"
	case "dir":
		return "folder"
	case "t":
		return "tag"
	case "source", "src":
		return "provider"
	default:
		return k
	}
}

// splitTokens breaks a string into whitespace-separated tokens while preserving quoted substrings
// using google/shlex, with graceful fallback for unclosed quotes during live typing.
func splitTokens(s string) []string {
	tokens, err := shlex.Split(s)
	if err == nil {
		return tokens
	}

	// If shlex failed (e.g. unclosed quote while user is mid-typing), try appending the closing quote
	for _, q := range []string{`"`, `'`} {
		if t, err := shlex.Split(s + q); err == nil {
			return t
		}
	}

	// Simple whitespace fallback if quotes are severely malformed
	return strings.Fields(s)
}

// MatchesCatalogMetadata checks whether an AddonMetadata matches all tags in the parsed query.
func MatchesCatalogMetadata(addon domain.AddonMetadata, pq ParsedQuery, ctx SearchContext) bool {
	for _, tag := range pq.Tags {
		match := evaluateCatalogTag(addon, tag, ctx)
		if tag.Negated && match {
			return false
		}
		if !tag.Negated && !match {
			return false
		}
	}
	return true
}

func evaluateCatalogTag(addon domain.AddonMetadata, tag TagFilter, ctx SearchContext) bool {
	val := strings.ToLower(tag.Value)

	switch tag.Key {
	case "author":
		return strings.Contains(strings.ToLower(addon.Author), val)

	case "category":
		return strings.EqualFold(addon.Category, tag.Value) || strings.Contains(strings.ToLower(addon.Category), val)

	case "provider":
		if val == "bherville" {
			return strings.EqualFold(addon.ProviderName, "mundus") || strings.EqualFold(addon.Author, "bherville")
		}
		return strings.EqualFold(addon.ProviderName, tag.Value)

	case "following":
		isFollowing := false
		for _, fa := range ctx.FollowedAuthors {
			providerMatch := ctx.SelectedProviderID == "" || fa.Provider == "" || strings.EqualFold(fa.Provider, ctx.SelectedProviderID) || strings.EqualFold(fa.Provider, addon.ProviderName)
			if providerMatch && strings.EqualFold(fa.Name, addon.Author) {
				isFollowing = true
				break
			}
		}
		expected := val == "true" || val == "1" || val == "yes"
		return isFollowing == expected

	case "depends":
		if val == "*" || val == "any" || val == "" {
			return len(addon.Dependencies) > 0
		}
		for _, dep := range addon.Dependencies {
			if strings.Contains(strings.ToLower(dep), val) {
				return true
			}
		}
		return false

	case "folder":
		return false

	case "has":
		if val == "deps" || val == "dependencies" {
			return len(addon.Dependencies) > 0
		}
		if val == "tag" || val == "tags" {
			return len(addon.Tags) > 0
		}
		return true

	case "tag":
		eff := tags.ComputeAddonSourceTags(addon.Category, false, addon.Tags)
		if val == "none" || val == "untagged" {
			return len(eff) == 0
		}
		return matchTagFilter(eff, tag.Value)

	case "is":
		if val == "lib" || val == "library" || val == "dependency" {
			cat := strings.ToLower(addon.Category)
			return strings.Contains(cat, "librar") || strings.HasPrefix(strings.ToLower(addon.Name), "lib")
		}
		return true

	default:
		return true
	}
}

// MatchesInstalled checks whether an installed domain.Addon matches all tags in the parsed query.
func MatchesInstalled(addon domain.Addon, pq ParsedQuery, ctx SearchContext) bool {
	for _, tag := range pq.Tags {
		match := evaluateInstalledTag(addon, tag, ctx)
		if tag.Negated && match {
			return false
		}
		if !tag.Negated && !match {
			return false
		}
	}
	return true
}

func evaluateInstalledTag(addon domain.Addon, tag TagFilter, ctx SearchContext) bool {
	val := strings.ToLower(tag.Value)

	folderName := addon.InstalledPath
	if idx := strings.LastIndexAny(folderName, `/\`); idx != -1 {
		folderName = folderName[idx+1:]
	}

	switch tag.Key {
	case "author":
		return strings.Contains(strings.ToLower(addon.Metadata.Author), val)

	case "category":
		return strings.EqualFold(addon.Metadata.Category, tag.Value) || strings.Contains(strings.ToLower(addon.Metadata.Category), val)

	case "provider":
		if val == "bherville" {
			return strings.EqualFold(addon.Metadata.ProviderName, "mundus") || strings.EqualFold(addon.Metadata.Author, "bherville")
		}
		return strings.EqualFold(addon.Metadata.ProviderName, tag.Value)

	case "following":
		isFollowing := false
		for _, fa := range ctx.FollowedAuthors {
			if strings.EqualFold(fa.Name, addon.Metadata.Author) {
				isFollowing = true
				break
			}
		}
		expected := val == "true" || val == "1" || val == "yes"
		return isFollowing == expected

	case "depends":
		if val == "*" || val == "any" || val == "" {
			return len(addon.Metadata.Dependencies) > 0
		}
		for _, dep := range addon.Metadata.Dependencies {
			if strings.Contains(strings.ToLower(dep), val) {
				return true
			}
		}
		return false

	case "folder":
		return strings.Contains(strings.ToLower(folderName), val)

	case "has":
		if val == "deps" || val == "dependencies" {
			return len(addon.Metadata.Dependencies) > 0
		}
		if val == "tag" || val == "tags" {
			return len(addon.Tags) > 0
		}
		return true

	case "tag":
		if val == "none" || val == "untagged" {
			return len(addon.Tags) == 0
		}
		eff := tags.MergeTags(
			addon.SourceTags,
			addon.Tags,
			tags.ComputeAddonSourceTags(addon.Metadata.Category, addon.IsLibrary, addon.Metadata.Tags),
		)
		return matchTagFilter(eff, tag.Value)

	case "is":
		if val == "lib" || val == "library" || val == "dependency" {
			if ctx.DependencyGraph != nil && ctx.DependencyGraph.Nodes != nil {
				if node, ok := ctx.DependencyGraph.Nodes[folderName]; ok && len(node.DependentDirs) > 0 {
					return true
				}
			}
			cat := strings.ToLower(addon.Metadata.Category)
			return strings.Contains(cat, "librar") || strings.HasPrefix(strings.ToLower(folderName), "lib")
		}
		return true

	default:
		return true
	}
}

type scoredItem[T any] struct {
	item  T
	score int
}

// scoreText calculates a fuzzy matching score against target strings.
// Higher score indicates a better match. Exact/prefix matches get heavy bonuses.
func scoreText(targets []string, tokens []string) (int, bool) {
	if len(tokens) == 0 {
		return 0, true
	}

	totalScore := 0

	for _, token := range tokens {
		lowerToken := strings.ToLower(token)
		bestTokenScore := -1

		for fieldIdx, target := range targets {
			lowerTarget := strings.ToLower(target)
			if lowerTarget == "" {
				continue
			}

			// Field weight: earlier targets (like Name) receive higher weighting
			fieldMultiplier := 1
			switch fieldIdx {
			case 0: // Name (primary display name)
				fieldMultiplier = 10
			case 1: // ID / Author
				fieldMultiplier = 4
			case 2: // Author / Description
				fieldMultiplier = 2
			default: // Description
				fieldMultiplier = 1
			}

			// Exact match bonus
			if lowerTarget == lowerToken {
				s := 100 * fieldMultiplier
				if s > bestTokenScore {
					bestTokenScore = s
				}
				continue
			}

			// Prefix match bonus
			if strings.HasPrefix(lowerTarget, lowerToken) {
				s := 80 * fieldMultiplier
				if s > bestTokenScore {
					bestTokenScore = s
				}
				continue
			}

			// Substring match bonus
			if strings.Contains(lowerTarget, lowerToken) {
				s := 50 * fieldMultiplier
				if s > bestTokenScore {
					bestTokenScore = s
				}
				continue
			}

			// Fuzzy match check
			if fuzzy.Match(lowerToken, lowerTarget) {
				rank := fuzzy.RankMatch(lowerToken, lowerTarget)
				s := (40 - rank) * fieldMultiplier
				if s < 1 {
					s = 1
				}
				if s > bestTokenScore {
					bestTokenScore = s
				}
			}
		}

		if bestTokenScore == -1 {
			return 0, false
		}
		totalScore += bestTokenScore
	}

	return totalScore, true
}

// FilterAndRankCatalog applies tag filters and fuzzy/text relevance to a slice of AddonMetadata.
func FilterAndRankCatalog(addons []domain.AddonMetadata, query string, ctx SearchContext) []domain.AddonMetadata {
	pq := ParseQuery(query)

	var scored []scoredItem[domain.AddonMetadata]

	for _, addon := range addons {
		if !MatchesCatalogMetadata(addon, pq, ctx) {
			continue
		}

		if len(pq.Tokens) > 0 {
			targets := []string{addon.Name, addon.ID, addon.Author, addon.Description}
			score, matched := scoreText(targets, pq.Tokens)
			if !matched {
				continue
			}
			scored = append(scored, scoredItem[domain.AddonMetadata]{item: addon, score: score})
		} else {
			scored = append(scored, scoredItem[domain.AddonMetadata]{item: addon, score: 0})
		}
	}

	if len(pq.Tokens) > 0 {
		sort.SliceStable(scored, func(i, j int) bool {
			return scored[i].score > scored[j].score
		})
	}

	results := make([]domain.AddonMetadata, len(scored))
	for i, s := range scored {
		results[i] = s.item
	}
	return results
}

// FilterAndRankInstalled applies tag filters and fuzzy/text relevance to a slice of installed Addons.
func FilterAndRankInstalled(addons []domain.Addon, query string, ctx SearchContext) []domain.Addon {
	pq := ParseQuery(query)

	var scored []scoredItem[domain.Addon]

	for _, addon := range addons {
		if !MatchesInstalled(addon, pq, ctx) {
			continue
		}

		if len(pq.Tokens) > 0 {
			targets := []string{addon.Metadata.Name, addon.Metadata.Author, addon.Metadata.Description}
			targets = append(targets, addon.Tags...)
			targets = append(targets, addon.SourceTags...)
			score, matched := scoreText(targets, pq.Tokens)
			if !matched {
				continue
			}
			scored = append(scored, scoredItem[domain.Addon]{item: addon, score: score})
		} else {
			scored = append(scored, scoredItem[domain.Addon]{item: addon, score: 0})
		}
	}

	if len(pq.Tokens) > 0 {
		sort.SliceStable(scored, func(i, j int) bool {
			return scored[i].score > scored[j].score
		})
	}

	results := make([]domain.Addon, len(scored))
	for i, s := range scored {
		results[i] = s.item
	}
	return results
}

func matchTagFilter(entityTags []string, rawQueryVal string) bool {
	if len(entityTags) == 0 {
		return false
	}
	norm, err := tags.NormalizeTag(rawQueryVal)
	if err != nil {
		return false
	}
	if strings.Contains(norm, ":") {
		return tags.MatchesTagRule(entityTags, []string{norm}, tags.MatchModeAll)
	}
	// Plain query token matches either exact plain tag OR any tag sharing that namespace (e.g. tag:role).
	for _, t := range entityTags {
		if t == norm {
			return true
		}
		if ns, _ := tags.ParseTag(t); ns == norm {
			return true
		}
	}
	return false
}
