package characters

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	_ "image/png"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	maxPortraitInputBytes  = 20 * 1024 * 1024 // 20 MB
	maxPortraitInputDim    = 16384
	maxPortraitOutputEdge  = 768
	portraitJPEGQuality    = 88
	portraitManifestFile   = "portraits.json"
)

var (
	ErrInvalidPortraitPath = errors.New("invalid portrait image path")
	ErrPortraitTooLarge    = errors.New("portrait image exceeds size limit")
	ErrManualPortraitLocked = errors.New("character already has a manually selected portrait")
)

type portraitManifestEntry struct {
	Key       string    `json:"key"`
	Source    string    `json:"source"`
	FileName  string    `json:"file_name"`
	UpdatedAt time.Time `json:"updated_at"`
}

type portraitManifest struct {
	Portraits      map[string]portraitManifestEntry `json:"portraits"`
	SeenAutoSeqs   map[int64]bool                   `json:"seen_auto_seqs,omitempty"`
	LastMatchedKey string                           `json:"last_matched_key,omitempty"`
	LastMatchedAt  time.Time                        `json:"last_matched_at,omitempty"`
}

// PortraitManager manages locally stored character portraits and ESO screenshots.
type PortraitManager struct {
	mu  sync.Mutex
	dir string
}

// NewPortraitManager creates a PortraitManager storing assets in dir.
// If dir is empty, it defaults to <os.UserConfigDir>/Mundus/character-portraits.
func NewPortraitManager(dir string) (*PortraitManager, error) {
	if strings.TrimSpace(dir) == "" {
		cfgDir, err := os.UserConfigDir()
		if err != nil {
			return nil, fmt.Errorf("could not determine user config directory: %w", err)
		}
		dir = filepath.Join(cfgDir, "Mundus", "character-portraits")
	}
	return &PortraitManager{dir: filepath.Clean(dir)}, nil
}

// Dir returns the storage directory for persisted character portraits.
func (pm *PortraitManager) Dir() string {
	return pm.dir
}

// ResolveScreenshotsDir derives the ESO Screenshots folder from an AddOns directory path
// (e.g. ".../live/AddOns" -> ".../live/Screenshots").
func ResolveScreenshotsDir(addonsPath string) string {
	trimmed := strings.TrimSpace(addonsPath)
	if trimmed == "" {
		return ""
	}
	clean := filepath.Clean(trimmed)
	base := filepath.Base(clean)
	if strings.EqualFold(base, "AddOns") {
		return filepath.Join(filepath.Dir(clean), "Screenshots")
	}
	return filepath.Join(clean, "Screenshots")
}

// ListScreenshots returns supported image files inside screenshotsDir, newest first.
func (pm *PortraitManager) ListScreenshots(screenshotsDir string) ([]ScreenshotInfo, error) {
	dir := filepath.Clean(strings.TrimSpace(screenshotsDir))
	if dir == "" || dir == "." {
		return nil, nil
	}
	info, err := os.Stat(dir)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	if !info.IsDir() {
		return nil, nil
	}

	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	out := make([]ScreenshotInfo, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() || entry.Type()&os.ModeSymlink != 0 {
			continue
		}
		ext := strings.ToLower(filepath.Ext(entry.Name()))
		if ext != ".jpg" && ext != ".jpeg" && ext != ".png" {
			continue
		}
		fullPath := filepath.Join(dir, entry.Name())
		fInfo, err := os.Lstat(fullPath)
		if err != nil || fInfo.Mode()&os.ModeSymlink != 0 || !fInfo.Mode().IsRegular() {
			continue
		}
		out = append(out, ScreenshotInfo{
			Name:      entry.Name(),
			Path:      fullPath,
			ModTime:   fInfo.ModTime().UTC(),
			SizeBytes: fInfo.Size(),
		})
	}

	sort.Slice(out, func(i, j int) bool {
		if !out[i].ModTime.Equal(out[j].ModTime) {
			return out[i].ModTime.After(out[j].ModTime)
		}
		return out[i].Name < out[j].Name
	})
	return out, nil
}

// SetPortrait validates, downsizes, and stores srcPath as the portrait for charKey.
func (pm *PortraitManager) SetPortrait(charKey, srcPath, source string) (PortraitRef, error) {
	if strings.TrimSpace(charKey) == "" {
		return PortraitRef{}, fmt.Errorf("character key is required")
	}
	if source == "" {
		source = PortraitSourceManual
	}
	if source != PortraitSourceManual && source != PortraitSourceAuto {
		return PortraitRef{}, fmt.Errorf("unsupported portrait source %q", source)
	}

	cleanSrc := filepath.Clean(strings.TrimSpace(srcPath))
	if cleanSrc == "" || cleanSrc == "." {
		return PortraitRef{}, ErrInvalidPortraitPath
	}

	lstat, err := os.Lstat(cleanSrc)
	if err != nil {
		return PortraitRef{}, err
	}
	if lstat.Mode()&os.ModeSymlink != 0 || !lstat.Mode().IsRegular() {
		return PortraitRef{}, ErrInvalidPortraitPath
	}
	if lstat.Size() <= 0 || lstat.Size() > maxPortraitInputBytes {
		return PortraitRef{}, ErrPortraitTooLarge
	}

	rawBytes, err := os.ReadFile(cleanSrc)
	if err != nil {
		return PortraitRef{}, err
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(rawBytes))
	if err != nil {
		return PortraitRef{}, fmt.Errorf("unsupported or invalid image: %w", err)
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > maxPortraitInputDim || cfg.Height > maxPortraitInputDim {
		return PortraitRef{}, ErrPortraitTooLarge
	}

	img, _, err := image.Decode(bytes.NewReader(rawBytes))
	if err != nil {
		return PortraitRef{}, fmt.Errorf("failed to decode image: %w", err)
	}

	resized := downsizeImage(img, maxPortraitOutputEdge)

	var encoded bytes.Buffer
	if err := jpeg.Encode(&encoded, resized, &jpeg.Options{Quality: portraitJPEGQuality}); err != nil {
		return PortraitRef{}, fmt.Errorf("failed to encode portrait jpeg: %w", err)
	}

	pm.mu.Lock()
	defer pm.mu.Unlock()

	if err := os.MkdirAll(pm.dir, 0755); err != nil {
		return PortraitRef{}, err
	}

	manifest, err := pm.loadManifestLocked()
	if err != nil {
		return PortraitRef{}, err
	}

	if source == PortraitSourceAuto {
		if existing, ok := manifest.Portraits[charKey]; ok && (existing.Source == PortraitSourceManual || existing.Source == PortraitSourceEmblem) {
			return PortraitRef{}, ErrManualPortraitLocked
		}
	}

	fileName := portraitFileName(charKey)
	destPath := filepath.Join(pm.dir, fileName)
	rel, err := filepath.Rel(pm.dir, destPath)
	if err != nil || strings.HasPrefix(rel, "..") {
		return PortraitRef{}, ErrInvalidPortraitPath
	}

	tmpPath := destPath + ".tmp"
	if err := os.WriteFile(tmpPath, encoded.Bytes(), 0644); err != nil {
		return PortraitRef{}, err
	}
	if err := os.Rename(tmpPath, destPath); err != nil {
		_ = os.Remove(tmpPath)
		return PortraitRef{}, err
	}

	now := time.Now().UTC()
	manifest.Portraits[charKey] = portraitManifestEntry{
		Key:       charKey,
		Source:    source,
		FileName:  fileName,
		UpdatedAt: now,
	}
	if err := pm.saveManifestLocked(manifest); err != nil {
		return PortraitRef{}, err
	}

	return PortraitRef{
		Source:    source,
		UpdatedAt: now,
		DataURL:   encodeJPEGDataURL(encoded.Bytes()),
	}, nil
}

// SetEmblemPortrait explicitly sets charKey's portrait mode to the non-bust class/alliance emblem.
func (pm *PortraitManager) SetEmblemPortrait(charKey string) (PortraitRef, error) {
	if strings.TrimSpace(charKey) == "" {
		return PortraitRef{}, fmt.Errorf("character key is required")
	}

	pm.mu.Lock()
	defer pm.mu.Unlock()

	if err := os.MkdirAll(pm.dir, 0755); err != nil {
		return PortraitRef{}, err
	}

	manifest, err := pm.loadManifestLocked()
	if err != nil {
		return PortraitRef{}, err
	}

	if existing, ok := manifest.Portraits[charKey]; ok && existing.FileName != "" {
		target := filepath.Join(pm.dir, existing.FileName)
		if rel, relErr := filepath.Rel(pm.dir, target); relErr == nil && !strings.HasPrefix(rel, "..") {
			_ = os.Remove(target)
		}
	}

	now := time.Now().UTC()
	manifest.Portraits[charKey] = portraitManifestEntry{
		Key:       charKey,
		Source:    PortraitSourceEmblem,
		UpdatedAt: now,
	}
	if err := pm.saveManifestLocked(manifest); err != nil {
		return PortraitRef{}, err
	}

	return PortraitRef{
		Source:    PortraitSourceEmblem,
		UpdatedAt: now,
	}, nil
}

// ClearPortrait deletes any custom or auto-captured portrait for charKey.
func (pm *PortraitManager) ClearPortrait(charKey string) error {
	pm.mu.Lock()
	defer pm.mu.Unlock()

	manifest, err := pm.loadManifestLocked()
	if err != nil {
		return err
	}
	entry, ok := manifest.Portraits[charKey]
	if !ok {
		return nil
	}

	if entry.FileName != "" {
		target := filepath.Join(pm.dir, entry.FileName)
		if rel, err := filepath.Rel(pm.dir, target); err == nil && !strings.HasPrefix(rel, "..") {
			_ = os.Remove(target)
		}
	}
	delete(manifest.Portraits, charKey)
	return pm.saveManifestLocked(manifest)
}

// GetPortrait returns the stored PortraitRef (including DataURL) if present, or nil.
func (pm *PortraitManager) GetPortrait(charKey string, includeDataURL bool) (*PortraitRef, error) {
	pm.mu.Lock()
	defer pm.mu.Unlock()

	manifest, err := pm.loadManifestLocked()
	if err != nil {
		return nil, err
	}
	entry, ok := manifest.Portraits[charKey]
	if !ok {
		return nil, nil
	}

	ref := &PortraitRef{
		Source:    entry.Source,
		UpdatedAt: entry.UpdatedAt,
	}
	if includeDataURL && entry.FileName != "" {
		target := filepath.Join(pm.dir, entry.FileName)
		if rel, err := filepath.Rel(pm.dir, target); err == nil && !strings.HasPrefix(rel, "..") {
			if data, err := os.ReadFile(target); err == nil {
				ref.DataURL = encodeJPEGDataURL(data)
			}
		}
	}
	return ref, nil
}

// GetManifestSnapshot returns a map of stored portrait refs (with optional DataURLs) and capture metadata.
func (pm *PortraitManager) GetManifestSnapshot(includeDataURL bool) (map[string]PortraitRef, string, time.Time, error) {
	pm.mu.Lock()
	defer pm.mu.Unlock()

	manifest, err := pm.loadManifestLocked()
	if err != nil {
		return nil, "", time.Time{}, err
	}
	out := make(map[string]PortraitRef, len(manifest.Portraits))
	for k, entry := range manifest.Portraits {
		ref := PortraitRef{
			Source:    entry.Source,
			UpdatedAt: entry.UpdatedAt,
		}
		if includeDataURL && entry.FileName != "" {
			target := filepath.Join(pm.dir, entry.FileName)
			if rel, err := filepath.Rel(pm.dir, target); err == nil && !strings.HasPrefix(rel, "..") {
				if data, err := os.ReadFile(target); err == nil {
					ref.DataURL = encodeJPEGDataURL(data)
				}
			}
		}
		out[k] = ref
	}
	return out, manifest.LastMatchedKey, manifest.LastMatchedAt, nil
}

// HasSeenAutoSeq checks whether an auto-capture marker sequence number was already processed.
func (pm *PortraitManager) HasSeenAutoSeq(seq int64) (bool, error) {
	pm.mu.Lock()
	defer pm.mu.Unlock()
	m, err := pm.loadManifestLocked()
	if err != nil {
		return false, err
	}
	return m.SeenAutoSeqs[seq], nil
}

// RecordAutoMatch persists a processed auto-capture sequence number and last matched key.
func (pm *PortraitManager) RecordAutoMatch(seq int64, charKey string) error {
	pm.mu.Lock()
	defer pm.mu.Unlock()
	if err := os.MkdirAll(pm.dir, 0755); err != nil {
		return err
	}
	m, err := pm.loadManifestLocked()
	if err != nil {
		return err
	}
	if m.SeenAutoSeqs == nil {
		m.SeenAutoSeqs = make(map[int64]bool)
	}
	m.SeenAutoSeqs[seq] = true
	// Keep manifest bounded to the 100 most recent sequence markers.
	if len(m.SeenAutoSeqs) > 100 {
		seqs := make([]int64, 0, len(m.SeenAutoSeqs))
		for s := range m.SeenAutoSeqs {
			seqs = append(seqs, s)
		}
		sort.Slice(seqs, func(i, j int) bool { return seqs[i] < seqs[j] })
		for _, old := range seqs[:len(seqs)-100] {
			delete(m.SeenAutoSeqs, old)
		}
	}
	m.LastMatchedKey = charKey
	m.LastMatchedAt = time.Now().UTC()
	return pm.saveManifestLocked(m)
}

func (pm *PortraitManager) loadManifestLocked() (portraitManifest, error) {
	m := portraitManifest{
		Portraits: make(map[string]portraitManifestEntry),
	}
	path := filepath.Join(pm.dir, portraitManifestFile)
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return m, nil
		}
		return m, err
	}
	if len(bytes.TrimSpace(data)) == 0 {
		return m, nil
	}
	if err := json.Unmarshal(data, &m); err != nil {
		return portraitManifest{Portraits: make(map[string]portraitManifestEntry)}, nil
	}
	if m.Portraits == nil {
		m.Portraits = make(map[string]portraitManifestEntry)
	}
	return m, nil
}

func (pm *PortraitManager) saveManifestLocked(m portraitManifest) error {
	data, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	path := filepath.Join(pm.dir, portraitManifestFile)
	tmpPath := path + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0644); err != nil {
		return err
	}
	if err := os.Rename(tmpPath, path); err != nil {
		_ = os.Remove(tmpPath)
		return err
	}
	return nil
}

func portraitFileName(charKey string) string {
	sum := sha256.Sum256([]byte(charKey))
	return hex.EncodeToString(sum[:8]) + ".jpg"
}

func encodeJPEGDataURL(data []byte) string {
	return "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(data)
}

// downsizeImage scales src proportionally so its longest edge is <= maxEdge using bilinear sampling.
func downsizeImage(src image.Image, maxEdge int) image.Image {
	b := src.Bounds()
	w := b.Dx()
	h := b.Dy()
	if w <= 0 || h <= 0 || (w <= maxEdge && h <= maxEdge) {
		return src
	}

	var dstW, dstH int
	if w >= h {
		dstW = maxEdge
		dstH = int(math.Max(1, math.Round(float64(h)*float64(maxEdge)/float64(w))))
	} else {
		dstH = maxEdge
		dstW = int(math.Max(1, math.Round(float64(w)*float64(maxEdge)/float64(h))))
	}

	dst := image.NewRGBA(image.Rect(0, 0, dstW, dstH))
	xRatio := float64(w) / float64(dstW)
	yRatio := float64(h) / float64(dstH)

	for y := 0; y < dstH; y++ {
		srcY := (float64(y)+0.5)*yRatio - 0.5
		if srcY < 0 {
			srcY = 0
		}
		y0 := int(math.Floor(srcY))
		y1 := y0 + 1
		if y1 >= h {
			y1 = h - 1
		}
		wy := srcY - float64(y0)

		for x := 0; x < dstW; x++ {
			srcX := (float64(x)+0.5)*xRatio - 0.5
			if srcX < 0 {
				srcX = 0
			}
			x0 := int(math.Floor(srcX))
			x1 := x0 + 1
			if x1 >= w {
				x1 = w - 1
			}
			wx := srcX - float64(x0)

			c00 := color.RGBAModel.Convert(src.At(b.Min.X+x0, b.Min.Y+y0)).(color.RGBA)
			c10 := color.RGBAModel.Convert(src.At(b.Min.X+x1, b.Min.Y+y0)).(color.RGBA)
			c01 := color.RGBAModel.Convert(src.At(b.Min.X+x0, b.Min.Y+y1)).(color.RGBA)
			c11 := color.RGBAModel.Convert(src.At(b.Min.X+x1, b.Min.Y+y1)).(color.RGBA)

			dst.SetRGBA(x, y, color.RGBA{
				R: bilerp(c00.R, c10.R, c01.R, c11.R, wx, wy),
				G: bilerp(c00.G, c10.G, c01.G, c11.G, wx, wy),
				B: bilerp(c00.B, c10.B, c01.B, c11.B, wx, wy),
				A: 255,
			})
		}
	}
	return dst
}

func bilerp(c00, c10, c01, c11 uint8, wx, wy float64) uint8 {
	top := float64(c00)*(1-wx) + float64(c10)*wx
	bot := float64(c01)*(1-wx) + float64(c11)*wx
	v := math.Round(top*(1-wy) + bot*wy)
	if v < 0 {
		return 0
	}
	if v > 255 {
		return 255
	}
	return uint8(v)
}
