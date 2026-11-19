package characters

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/fsnotify/fsnotify"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

const defaultMarkerMatchWindow = 60 * time.Second

// MatchAutoCapture checks whether the latest SavedVariables capture marker uniquely matches
// a recent screenshot in screenshotsDir. Returns the matched character key, or "" if none/ambiguous.
func (m *Manager) MatchAutoCapture(now time.Time) (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}
	if !cfg.CharactersAutoPortrait {
		return "", nil
	}

	svPath := m.resolveSavedVarsFile(&cfg)
	if svPath == "" {
		return "", nil
	}

	parsed, err := m.parser.ParseFile(svPath)
	if err != nil || parsed.LastMarker == nil {
		return "", nil
	}
	marker := parsed.LastMarker
	if marker.Seq <= 0 || marker.RequestedAt <= 0 {
		return "", nil
	}
	if strings.EqualFold(marker.Mode, "off") {
		return "", nil
	}

	seen, err := m.portraits.HasSeenAutoSeq(marker.Seq)
	if err != nil || seen {
		return "", nil
	}

	reqTime := time.Unix(marker.RequestedAt, 0).UTC()
	if now.Sub(reqTime) > defaultMarkerMatchWindow || reqTime.Sub(now) > defaultMarkerMatchWindow {
		return "", nil
	}

	ssDir := m.resolveScreenshotsDir(&cfg)
	if ssDir == "" {
		return "", nil
	}
	shots, err := m.portraits.ListScreenshots(ssDir)
	if err != nil || len(shots) == 0 {
		return "", nil
	}

	// Find candidate screenshots taken close to marker.RequestedAt.
	var candidates []ScreenshotInfo
	for _, s := range shots {
		diff := s.ModTime.Sub(reqTime)
		if diff < 0 {
			diff = -diff
		}
		if diff <= defaultMarkerMatchWindow {
			candidates = append(candidates, s)
		}
	}
	if len(candidates) == 0 {
		return "", nil
	}
	// Newest-first; take the single closest-in-time screenshot if unambiguous.
	best := candidates[0]
	if len(candidates) > 1 {
		// Ambiguous if multiple screenshots share the exact same second and neither clearly wins.
		bestDiff := absDuration(best.ModTime.Sub(reqTime))
		ties := 0
		for _, c := range candidates[1:] {
			d := absDuration(c.ModTime.Sub(reqTime))
			if d < bestDiff {
				best = c
				bestDiff = d
				ties = 0
			} else if d == bestDiff {
				ties++
			}
		}
		if ties > 0 {
			return "", nil
		}
	}

	// Verify file stays confined inside ssDir.
	if rel, err := filepath.Rel(filepath.Clean(ssDir), filepath.Clean(best.Path)); err != nil || strings.HasPrefix(rel, "..") {
		return "", nil
	}

	chars, err := m.List()
	if err != nil {
		return "", err
	}

	matchedKey := resolveMarkerCharacterKey(marker, chars)
	if matchedKey == "" {
		return "", nil
	}

	_, setErr := m.portraits.SetPortrait(matchedKey, best.Path, PortraitSourceAuto)
	if setErr != nil {
		if setErr == ErrManualPortraitLocked {
			_ = m.portraits.RecordAutoMatch(marker.Seq, matchedKey)
			return "", nil
		}
		return "", setErr
	}
	_ = m.portraits.RecordAutoMatch(marker.Seq, matchedKey)
	return matchedKey, nil
}

func resolveMarkerCharacterKey(marker *CaptureMarker, chars []Character) string {
	var matches []string
	for _, c := range chars {
		if marker.CharID != "" && c.ID != "" && c.ID == marker.CharID {
			if marker.AccountName == "" || strings.EqualFold(c.AccountName, marker.AccountName) {
				matches = append(matches, c.Key)
			}
			continue
		}
		if marker.CharName != "" && strings.EqualFold(c.Name, marker.CharName) {
			if marker.AccountName == "" || strings.EqualFold(c.AccountName, marker.AccountName) {
				matches = append(matches, c.Key)
			}
		}
	}
	if len(matches) == 1 {
		return matches[0]
	}
	return ""
}

func absDuration(d time.Duration) time.Duration {
	if d < 0 {
		return -d
	}
	return d
}

// StartWatcher watches the active ESO Screenshots directory with fsnotify (and periodic checks)
// and invokes onMatched(charKey) whenever an auto-captured portrait is stored.
func (m *Manager) StartWatcher(ctx context.Context, onMatched func(charKey string)) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return
	}
	ssDir := m.resolveScreenshotsDir(&cfg)
	if ssDir == "" {
		return
	}

	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		logger.Warnf("Character screenshot watcher unavailable: %v", err)
		return
	}

	go func() {
		defer watcher.Close()

		watchActive := false
		if err := watcher.Add(ssDir); err == nil {
			watchActive = true
		}

		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		check := func() {
			if key, err := m.MatchAutoCapture(time.Now().UTC()); err == nil && key != "" && onMatched != nil {
				onMatched(key)
			}
		}

		for {
			select {
			case <-ctx.Done():
				return
			case ev, ok := <-watcher.Events:
				if !ok {
					return
				}
				if ev.Op&(fsnotify.Create|fsnotify.Write|fsnotify.Rename) != 0 {
					time.Sleep(150 * time.Millisecond)
					check()
				}
			case <-ticker.C:
				if !watchActive {
					if err := watcher.Add(ssDir); err == nil {
						watchActive = true
					}
				}
				check()
			case err, ok := <-watcher.Errors:
				if !ok {
					return
				}
				logger.Debugf("Screenshot watcher error: %v", err)
			}
		}
	}()
}

// StartSavedVarsWatcher watches the active ESO SavedVariables directory for changes to
// MundusAdvisor.lua (with a periodic stat fallback) and invokes onUpdated whenever the file changes.
func (m *Manager) StartSavedVarsWatcher(ctx context.Context, onUpdated func()) {
	if onUpdated == nil {
		return
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return
	}
	svPath := m.resolveSavedVarsFile(&cfg)
	if svPath == "" {
		return
	}
	svDir := filepath.Dir(svPath)
	svBase := filepath.Base(svPath)

	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		logger.Warnf("SavedVariables watcher unavailable: %v", err)
		return
	}

	go func() {
		defer watcher.Close()

		watchActive := false
		if err := watcher.Add(svDir); err == nil {
			watchActive = true
		}

		var lastMod int64
		var lastSize int64
		if info, statErr := os.Stat(svPath); statErr == nil {
			lastMod = info.ModTime().UnixNano()
			lastSize = info.Size()
		}

		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		check := func() {
			curCfg, cfgErr := m.storer.GetConfig()
			if cfgErr == nil {
				if nextPath := m.resolveSavedVarsFile(&curCfg); nextPath != "" && nextPath != svPath {
					if watchActive {
						_ = watcher.Remove(svDir)
						watchActive = false
					}
					svPath = nextPath
					svDir = filepath.Dir(svPath)
					svBase = filepath.Base(svPath)
					lastMod = 0
					lastSize = 0
					if err := watcher.Add(svDir); err == nil {
						watchActive = true
					}
				}
			}

			info, statErr := os.Stat(svPath)
			if statErr != nil {
				return
			}
			mod := info.ModTime().UnixNano()
			sz := info.Size()
			if mod != lastMod || sz != lastSize {
				lastMod = mod
				lastSize = sz
				onUpdated()
			}
		}

		for {
			select {
			case <-ctx.Done():
				return
			case ev, ok := <-watcher.Events:
				if !ok {
					return
				}
				if ev.Op&(fsnotify.Create|fsnotify.Write|fsnotify.Rename) != 0 &&
					strings.EqualFold(filepath.Base(ev.Name), svBase) {
					time.Sleep(300 * time.Millisecond)
					check()
				}
			case <-ticker.C:
				if !watchActive {
					if err := watcher.Add(svDir); err == nil {
						watchActive = true
					}
				}
				check()
			case err, ok := <-watcher.Errors:
				if !ok {
					return
				}
				logger.Debugf("SavedVariables watcher error: %v", err)
			}
		}
	}()
}
