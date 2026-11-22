package search

import (
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestParseQuery(t *testing.T) {
	t.Run("single tag", func(t *testing.T) {
		pq := ParseQuery("author:sirinsidiator")
		if len(pq.Tags) != 1 {
			t.Fatalf("expected 1 tag, got %d", len(pq.Tags))
		}
		if pq.Tags[0].Key != "author" || pq.Tags[0].Value != "sirinsidiator" || pq.Tags[0].Negated {
			t.Errorf("unexpected tag: %+v", pq.Tags[0])
		}
		if pq.Text != "" {
			t.Errorf("expected empty text, got %q", pq.Text)
		}
	})

	t.Run("multiple tags with quotes and negation and free text", func(t *testing.T) {
		pq := ParseQuery(`author:"Sir Insidiator" -is:lib depends:LibAddonMenu map addon`)
		if len(pq.Tags) != 3 {
			t.Fatalf("expected 3 tags, got %d", len(pq.Tags))
		}

		if pq.Tags[0].Key != "author" || pq.Tags[0].Value != "Sir Insidiator" || pq.Tags[0].Negated {
			t.Errorf("tag 0 mismatch: %+v", pq.Tags[0])
		}
		if pq.Tags[1].Key != "is" || pq.Tags[1].Value != "lib" || !pq.Tags[1].Negated {
			t.Errorf("tag 1 mismatch: %+v", pq.Tags[1])
		}
		if pq.Tags[2].Key != "depends" || pq.Tags[2].Value != "LibAddonMenu" || pq.Tags[2].Negated {
			t.Errorf("tag 2 mismatch: %+v", pq.Tags[2])
		}

		expectedTokens := []string{"map", "addon"}
		if len(pq.Tokens) != len(expectedTokens) {
			t.Fatalf("expected tokens %v, got %v", expectedTokens, pq.Tokens)
		}
		if pq.Tokens[0] != "map" || pq.Tokens[1] != "addon" {
			t.Errorf("token mismatch: %v", pq.Tokens)
		}
	})

	t.Run("tag aliases", func(t *testing.T) {
		pq := ParseQuery("auth:someone dep:LibMedia cat:Combat dir:MyFolder")
		if pq.Tags[0].Key != "author" || pq.Tags[0].Value != "someone" {
			t.Errorf("auth alias failed: %+v", pq.Tags[0])
		}
		if pq.Tags[1].Key != "depends" || pq.Tags[1].Value != "LibMedia" {
			t.Errorf("dep alias failed: %+v", pq.Tags[1])
		}
		if pq.Tags[2].Key != "category" || pq.Tags[2].Value != "Combat" {
			t.Errorf("cat alias failed: %+v", pq.Tags[2])
		}
		if pq.Tags[3].Key != "folder" || pq.Tags[3].Value != "MyFolder" {
			t.Errorf("dir alias failed: %+v", pq.Tags[3])
		}
	})
}

func TestFilterAndRankCatalog(t *testing.T) {
	addons := []domain.AddonMetadata{
		{
			ID:           "1",
			Name:         "BeamMeUp",
			Author:       "deadblane",
			Category:     "Fast Travel",
			Dependencies: []string{"LibAddonMenu-2.0"},
			Description:  "Fast travel anywhere easily",
		},
		{
			ID:           "2",
			Name:         "LibAddonMenu-2.0",
			Author:       "sirinsidiator",
			Category:     "Libraries",
			Dependencies: []string{},
			Description:  "Settings menu library",
		},
		{
			ID:           "3",
			Name:         "Bandits User Interface",
			Author:       "Bandit",
			Category:     "Combat",
			Dependencies: []string{"LibCustomMenu"},
			Description:  "All-in-one UI modification",
		},
	}

	ctx := SearchContext{
		FollowedAuthors: []domain.FollowedAuthor{
			{Name: "deadblane"},
		},
	}

	t.Run("filter by author", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "author:sirinsidiator", ctx)
		if len(results) != 1 || results[0].Name != "LibAddonMenu-2.0" {
			t.Fatalf("expected LibAddonMenu-2.0, got %v", results)
		}
	})

	t.Run("filter by depends tag", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "depends:LibAddonMenu", ctx)
		if len(results) != 1 || results[0].Name != "BeamMeUp" {
			t.Fatalf("expected BeamMeUp, got %v", results)
		}
	})

	t.Run("filter by is:lib", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "is:lib", ctx)
		if len(results) != 1 || results[0].Name != "LibAddonMenu-2.0" {
			t.Fatalf("expected LibAddonMenu-2.0, got %v", results)
		}
	})

	t.Run("filter by negation -is:lib", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "-is:lib", ctx)
		if len(results) != 2 {
			t.Fatalf("expected 2 addons, got %d", len(results))
		}
	})

	t.Run("filter by following:true", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "following:true", ctx)
		if len(results) != 1 || results[0].Name != "BeamMeUp" {
			t.Fatalf("expected BeamMeUp, got %v", results)
		}
	})

	t.Run("combined tag and free text with ranking", func(t *testing.T) {
		results := FilterAndRankCatalog(addons, "category:Combat bandits", ctx)
		if len(results) != 1 || results[0].Name != "Bandits User Interface" {
			t.Fatalf("expected Bandits User Interface, got %v", results)
		}
	})
}

func TestFilterAndRankInstalled(t *testing.T) {
	installed := []domain.Addon{
		{
			Metadata: domain.AddonMetadata{
				ID:           "1",
				Name:         "BeamMeUp",
				Author:       "deadblane",
				Category:     "Fast Travel",
				Dependencies: []string{"LibAddonMenu-2.0"},
			},
			Status:        "installed",
			InstalledPath: "/AddOns/BeamMeUp",
			IsEnabled:     true,
		},
		{
			Metadata: domain.AddonMetadata{
				ID:           "2",
				Name:         "LibAddonMenu-2.0",
				Author:       "sirinsidiator",
				Category:     "Libraries",
				Dependencies: []string{},
			},
			Status:        "installed",
			InstalledPath: "/AddOns/LibAddonMenu-2.0",
			IsEnabled:     true,
		},
		{
			Metadata: domain.AddonMetadata{
				ID:           "3",
				Name:         "Bandits User Interface",
				Author:       "Bandit",
				Category:     "Combat",
				Dependencies: []string{"LibCustomMenu"},
			},
			Status:        "installed",
			InstalledPath: "/AddOns/BanditsUserInterface",
			IsEnabled:     true,
		},
		{
			Metadata: domain.AddonMetadata{
				ID:           "4",
				Name:         "Inventory Assistant",
				Author:       "otherauthor",
				Category:     "Inventory",
				Dependencies: []string{},
			},
			Status:        "installed",
			InstalledPath: "/AddOns/BanditsInventoryHelper",
			IsEnabled:     true,
		},
	}

	ctx := SearchContext{}

	t.Run("free text search does not match folder names", func(t *testing.T) {
		// Searching for "bandits" should ONLY match "Bandits User Interface" (by Name/Author),
		// NOT "Inventory Assistant" (even though its folder is BanditsInventoryHelper)
		results := FilterAndRankInstalled(installed, "bandits", ctx)
		if len(results) != 1 || results[0].Metadata.Name != "Bandits User Interface" {
			t.Fatalf("expected only 'Bandits User Interface', got %v", results)
		}
	})

	t.Run("explicit folder tag matches folder name", func(t *testing.T) {
		results := FilterAndRankInstalled(installed, "folder:BanditsInventoryHelper", ctx)
		if len(results) != 1 || results[0].Metadata.Name != "Inventory Assistant" {
			t.Fatalf("expected 'Inventory Assistant', got %v", results)
		}
	})

	t.Run("explicit dir alias tag matches folder name", func(t *testing.T) {
		results := FilterAndRankInstalled(installed, "dir:BanditsInventoryHelper", ctx)
		if len(results) != 1 || results[0].Metadata.Name != "Inventory Assistant" {
			t.Fatalf("expected 'Inventory Assistant', got %v", results)
		}
	})

	t.Run("negated folder tag excludes matching folder", func(t *testing.T) {
		results := FilterAndRankInstalled(installed, "-folder:Bandits", ctx)
		for _, a := range results {
			if a.Metadata.Name == "Bandits User Interface" || a.Metadata.Name == "Inventory Assistant" {
				t.Fatalf("unexpected addon matched with -folder:Bandits: %s", a.Metadata.Name)
			}
		}
	})

	t.Run("tag and has:tags filtering across user and source tags", func(t *testing.T) {
		tagged := make([]domain.Addon, len(installed))
		copy(tagged, installed)
		tagged[1].IsLibrary = true
		tagged[2].Tags = []string{"essential", "environment:pvp"}
		tagged[3].Tags = []string{"role:tank"}

		resEssential := FilterAndRankInstalled(tagged, "tag:essential", ctx)
		if len(resEssential) != 1 || resEssential[0].Metadata.Name != "Bandits User Interface" {
			t.Fatalf("expected Bandits User Interface for tag:essential, got %v", resEssential)
		}

		resPvP := FilterAndRankInstalled(tagged, "t:env:pvp", ctx)
		if len(resPvP) != 1 || resPvP[0].Metadata.Name != "Bandits User Interface" {
			t.Fatalf("expected Bandits User Interface for t:env:pvp, got %v", resPvP)
		}

		resNeg := FilterAndRankInstalled(tagged, "-tag:environment:pvp", ctx)
		if len(resNeg) != 3 {
			t.Fatalf("expected 3 addons for -tag:environment:pvp, got %d", len(resNeg))
		}

		resNamespace := FilterAndRankInstalled(tagged, "tag:role", ctx)
		if len(resNamespace) != 1 || resNamespace[0].Metadata.Name != "Inventory Assistant" {
			t.Fatalf("expected Inventory Assistant for tag:role namespace match, got %v", resNamespace)
		}

		resSourceCat := FilterAndRankInstalled(tagged, "tag:category:combat", ctx)
		if len(resSourceCat) != 1 || resSourceCat[0].Metadata.Name != "Bandits User Interface" {
			t.Fatalf("expected Bandits User Interface for source category:combat, got %v", resSourceCat)
		}

		resHasTags := FilterAndRankInstalled(tagged, "has:tags", ctx)
		if len(resHasTags) != 2 {
			t.Fatalf("expected 2 user-tagged addons for has:tags, got %d", len(resHasTags))
		}

		resUntagged := FilterAndRankInstalled(tagged, "tag:none", ctx)
		if len(resUntagged) != 2 {
			t.Fatalf("expected 2 untagged addons for tag:none, got %d", len(resUntagged))
		}
	})
}
