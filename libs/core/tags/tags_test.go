package tags

import (
	"reflect"
	"strings"
	"testing"
)

func TestNormalizeTag(t *testing.T) {
	tests := []struct {
		name    string
		input   string
		want    string
		wantErr bool
	}{
		{name: "simple role", input: "role:tank", want: "role:tank"},
		{name: "spaces around colon", input: "role: tank", want: "role:tank"},
		{name: "leading trailing spaces and caps", input: "  ROLE : Healer  ", want: "role:healer"},
		{name: "env alias", input: "env:pve", want: "environment:pve"},
		{name: "env alias with spaces", input: " ENV : PvP ", want: "environment:pvp"},
		{name: "custom key value", input: "Build:Magicka-Arcanist.v2", want: "build:magicka-arcanist.v2"},
		{name: "plain tag", input: "Trial-Ready", want: "trial-ready"},
		{name: "empty", input: "   ", wantErr: true},
		{name: "empty key", input: ":tank", wantErr: true},
		{name: "empty value", input: "role:", wantErr: true},
		{name: "multiple colons", input: "a:b:c", wantErr: true},
		{name: "spaces inside value", input: "role:main tank", wantErr: true},
		{name: "invalid chars", input: "role:tank!", wantErr: true},
		{name: "too long", input: strings.Repeat("a", MaxTagLength+1), wantErr: true},
		{name: "exact max length", input: strings.Repeat("a", MaxTagLength), want: strings.Repeat("a", MaxTagLength)},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := NormalizeTag(tc.input)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("NormalizeTag(%q) expected error, got %q", tc.input, got)
				}
				return
			}
			if err != nil {
				t.Fatalf("NormalizeTag(%q) unexpected error: %v", tc.input, err)
			}
			if got != tc.want {
				t.Fatalf("NormalizeTag(%q) = %q, want %q", tc.input, got, tc.want)
			}
		})
	}
}

func TestNormalizeTags_DeduplicatesAndSortsDeterministically(t *testing.T) {
	input := []string{
		"crafter",
		"env: PvP",
		"build:magicka",
		"role: tank",
		"ROLE:TANK",
		"alt",
		"environment:pvp",
		"role:dps",
		"alpha:one",
	}

	got, err := NormalizeTags(input)
	if err != nil {
		t.Fatalf("NormalizeTags failed: %v", err)
	}

	want := []string{
		"role:dps",
		"role:tank",
		"environment:pvp",
		"alpha:one",
		"build:magicka",
		"alt",
		"crafter",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("NormalizeTags = %v, want %v", got, want)
	}
}

func TestNormalizeTags_MaxCount(t *testing.T) {
	tooMany := make([]string, MaxTagsPerEntity+1)
	for i := range tooMany {
		tooMany[i] = "tag-" + string(rune('a'+(i%26))) + string(rune('0'+(i/26)))
	}
	if _, err := NormalizeTags(tooMany); err == nil {
		t.Fatalf("expected error when exceeding %d tags", MaxTagsPerEntity)
	}
}

func TestMatchesTagRule(t *testing.T) {
	charTags := []string{"role:tank", "environment:pve", "trial-ready"}

	if MatchesTagRule(charTags, nil, MatchModeAll) {
		t.Fatal("empty rule tags should never match")
	}
	if !MatchesTagRule(charTags, []string{"role: tank", "env:pve"}, MatchModeAll) {
		t.Fatal("expected ALL rule to match normalized tags")
	}
	if MatchesTagRule(charTags, []string{"role:tank", "environment:pvp"}, MatchModeAll) {
		t.Fatal("expected ALL rule not to match when one tag is missing")
	}
	if !MatchesTagRule(charTags, []string{"role:healer", "environment:pve"}, MatchModeAny) {
		t.Fatal("expected ANY rule to match when at least one tag matches")
	}
	if MatchesTagRule(charTags, []string{"role:healer", "environment:pvp"}, MatchModeAny) {
		t.Fatal("expected ANY rule not to match when no tag matches")
	}
	if got := CountMatchedTags(charTags, []string{"role:tank", "environment:pve", "role:tank", "missing"}); got != 2 {
		t.Fatalf("CountMatchedTags = %d, want 2", got)
	}
}

func TestMigrateAndDeriveLegacyRoleEnv(t *testing.T) {
	migrated := MigrateLegacyRoleEnv("Tank", "PvE", []string{"main"})
	want := []string{"role:tank", "environment:pve", "main"}
	if !reflect.DeepEqual(migrated, want) {
		t.Fatalf("MigrateLegacyRoleEnv = %v, want %v", migrated, want)
	}

	r, e := DeriveLegacyRoleEnv([]string{"role:healer", "role:tank", "environment:pvp", "crafter"})
	if r != "healer" || e != "pvp" {
		t.Fatalf("DeriveLegacyRoleEnv = (%q, %q), want (healer, pvp)", r, e)
	}
}

func TestCategoryTag(t *testing.T) {
	if got := CategoryTag("Action Bars & UI"); got != "category:action-bars-ui" {
		t.Fatalf("CategoryTag = %q, want category:action-bars-ui", got)
	}
	if got := CategoryTag("PvP"); got != "category:pvp" {
		t.Fatalf("CategoryTag = %q, want category:pvp", got)
	}
	if got := CategoryTag("   "); got != "" {
		t.Fatalf("CategoryTag blank = %q, want empty", got)
	}
	if got := CategoryTag("24"); got != "" {
		t.Fatalf("CategoryTag numeric ID = %q, want empty", got)
	}
}

func TestComputeAddonSourceTags(t *testing.T) {
	got := ComputeAddonSourceTags("Action Bars & UI", false, []string{"Diagnostics", "role: tank"})
	want := []string{"role:tank", "category:action-bars-ui", "diagnostics"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ComputeAddonSourceTags = %v, want %v", got, want)
	}

	lib := ComputeAddonSourceTags("Libraries", true, nil)
	wantLib := []string{"category:libraries", "type:library"}
	if !reflect.DeepEqual(lib, wantLib) {
		t.Fatalf("ComputeAddonSourceTags library = %v, want %v", lib, wantLib)
	}
}

func TestMigrateLegacyAutoSwitchKey(t *testing.T) {
	if tags, ok := MigrateLegacyAutoSwitchKey("dps+pve"); !ok || !reflect.DeepEqual(tags, []string{"role:dps", "environment:pve"}) {
		t.Fatalf("MigrateLegacyAutoSwitchKey(dps+pve) = (%v, %v)", tags, ok)
	}
	if tags, ok := MigrateLegacyAutoSwitchKey("env:pvp"); !ok || !reflect.DeepEqual(tags, []string{"environment:pvp"}) {
		t.Fatalf("MigrateLegacyAutoSwitchKey(env:pvp) = (%v, %v)", tags, ok)
	}
	if _, ok := MigrateLegacyAutoSwitchKey("invalid+key+extra"); ok {
		t.Fatal("expected invalid legacy key to fail")
	}
}
