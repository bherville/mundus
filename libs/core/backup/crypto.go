package backup

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/social"
	"golang.org/x/crypto/argon2"
	"golang.org/x/crypto/hkdf"
)

const (
	encryptedArchiveMagic = "MUNDUS_ENC_V1\n"
	vaultCipherName       = "AES-256-GCM"
	vaultKeyBytes         = 32
	argonTime             = 3
	argonMemoryKB         = 64 * 1024
	argonThreads          = 4
	recoveryHKDFInfo      = "mundus-vault-recovery-v1"
)

var (
	// ErrVaultLocked indicates an archive is encrypted and no unlocked vault key is available locally.
	ErrVaultLocked = errors.New("backup archive is encrypted and vault key is locked")
	// ErrInvalidVaultSecret indicates a supplied passphrase or recovery key failed to unwrap the vault key.
	ErrInvalidVaultSecret = errors.New("invalid passphrase or recovery key")
)

// KeySlot stores a wrapped copy of the 256-bit VaultKey derived via a specific KDF.
type KeySlot struct {
	KDF        string `json:"kdf"`         // "argon2id" or "hkdf-sha256"
	Salt       string `json:"salt"`        // base64
	Nonce      string `json:"nonce"`       // base64
	WrappedKey string `json:"wrapped_key"` // base64
}

// EnvelopeHeader describes the encryption parameters and unlock key slots for a MUNDUS_ENC_V1 archive.
type EnvelopeHeader struct {
	Version         int      `json:"version"`
	Cipher          string   `json:"cipher"`
	DataNonce       string   `json:"data_nonce,omitempty"`
	PassphraseSlot  *KeySlot `json:"passphrase_slot,omitempty"`
	RecoveryKeySlot *KeySlot `json:"recovery_key_slot,omitempty"`
}

func randomBytes(n int) ([]byte, error) {
	b := make([]byte, n)
	if _, err := io.ReadFull(rand.Reader, b); err != nil {
		return nil, err
	}
	return b, nil
}

func sealAESGCM(key, plaintext []byte) (nonceB64 string, cipherB64 string, err error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", "", err
	}
	nonce, err := randomBytes(gcm.NonceSize())
	if err != nil {
		return "", "", err
	}
	sealed := gcm.Seal(nil, nonce, plaintext, nil)
	return base64.StdEncoding.EncodeToString(nonce), base64.StdEncoding.EncodeToString(sealed), nil
}

func openAESGCM(key []byte, nonceB64, cipherB64 string) ([]byte, error) {
	nonce, err := base64.StdEncoding.DecodeString(nonceB64)
	if err != nil {
		return nil, err
	}
	ciphertext, err := base64.StdEncoding.DecodeString(cipherB64)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	return gcm.Open(nil, nonce, ciphertext, nil)
}

func derivePassphraseKEK(passphrase string, salt []byte) []byte {
	return argon2.IDKey([]byte(passphrase), salt, argonTime, argonMemoryKB, argonThreads, vaultKeyBytes)
}

func normalizeRecoverySecret(secret string) string {
	trimmed := strings.TrimSpace(secret)
	if trimmed == "" {
		return ""
	}
	if _, tok, err := social.ParseRecoveryKey(trimmed); err == nil && tok != "" {
		return tok
	}
	return trimmed
}

func deriveRecoveryKEK(secret string, salt []byte) ([]byte, error) {
	norm := normalizeRecoverySecret(secret)
	if norm == "" {
		return nil, errors.New("empty recovery secret")
	}
	reader := hkdf.New(sha256.New, []byte(norm), salt, []byte(recoveryHKDFInfo))
	kek := make([]byte, vaultKeyBytes)
	if _, err := io.ReadFull(reader, kek); err != nil {
		return nil, err
	}
	return kek, nil
}

func buildPassphraseSlot(vaultKey []byte, passphrase string) (*KeySlot, error) {
	salt, err := randomBytes(16)
	if err != nil {
		return nil, err
	}
	kek := derivePassphraseKEK(passphrase, salt)
	nonceB64, wrappedB64, err := sealAESGCM(kek, vaultKey)
	if err != nil {
		return nil, err
	}
	return &KeySlot{
		KDF:        "argon2id",
		Salt:       base64.StdEncoding.EncodeToString(salt),
		Nonce:      nonceB64,
		WrappedKey: wrappedB64,
	}, nil
}

func buildRecoverySlot(vaultKey []byte, recoverySecret string) (*KeySlot, error) {
	salt, err := randomBytes(32)
	if err != nil {
		return nil, err
	}
	kek, err := deriveRecoveryKEK(recoverySecret, salt)
	if err != nil {
		return nil, err
	}
	nonceB64, wrappedB64, err := sealAESGCM(kek, vaultKey)
	if err != nil {
		return nil, err
	}
	return &KeySlot{
		KDF:        "hkdf-sha256",
		Salt:       base64.StdEncoding.EncodeToString(salt),
		Nonce:      nonceB64,
		WrappedKey: wrappedB64,
	}, nil
}

// SetupVaultEncryption generates a new 256-bit VaultKey (unless existingVaultKeyHex is reused via WrapVaultEncryption)
// and wraps it into dual key slots (PassphraseSlot via Argon2id and/or RecoveryKeySlot via HKDF-SHA256).
func SetupVaultEncryption(passphrase, recoverySecret string) (vaultKeyHex string, headerJSON string, err error) {
	if strings.TrimSpace(passphrase) == "" && strings.TrimSpace(recoverySecret) == "" {
		return "", "", errors.New("passphrase or recovery key is required to enable encryption")
	}
	vaultKey, err := randomBytes(vaultKeyBytes)
	if err != nil {
		return "", "", err
	}
	vaultKeyHex = hex.EncodeToString(vaultKey)
	headerJSON, err = WrapVaultKey(vaultKeyHex, passphrase, recoverySecret)
	if err != nil {
		return "", "", err
	}
	return vaultKeyHex, headerJSON, nil
}

// WrapVaultKey wraps an existing hex-encoded 256-bit VaultKey into an EnvelopeHeader JSON string.
func WrapVaultKey(vaultKeyHex, passphrase, recoverySecret string) (string, error) {
	vaultKey, err := hex.DecodeString(strings.TrimSpace(vaultKeyHex))
	if err != nil || len(vaultKey) != vaultKeyBytes {
		return "", errors.New("invalid vault key")
	}
	if strings.TrimSpace(passphrase) == "" && strings.TrimSpace(recoverySecret) == "" {
		return "", errors.New("passphrase or recovery key is required")
	}

	hdr := EnvelopeHeader{
		Version: 1,
		Cipher:  vaultCipherName,
	}
	if strings.TrimSpace(passphrase) != "" {
		slot, err := buildPassphraseSlot(vaultKey, passphrase)
		if err != nil {
			return "", err
		}
		hdr.PassphraseSlot = slot
	}
	if strings.TrimSpace(recoverySecret) != "" {
		slot, err := buildRecoverySlot(vaultKey, recoverySecret)
		if err != nil {
			return "", err
		}
		hdr.RecoveryKeySlot = slot
	}
	raw, err := json.Marshal(hdr)
	if err != nil {
		return "", err
	}
	return string(raw), nil
}

// UnlockVaultKey unwraps the 256-bit VaultKey from an EnvelopeHeader JSON string using either a passphrase or a recovery key.
func UnlockVaultKey(headerJSON, passphraseOrKey string) (string, error) {
	if strings.TrimSpace(headerJSON) == "" || strings.TrimSpace(passphraseOrKey) == "" {
		return "", ErrInvalidVaultSecret
	}
	var hdr EnvelopeHeader
	if err := json.Unmarshal([]byte(headerJSON), &hdr); err != nil {
		return "", fmt.Errorf("invalid encryption header: %w", err)
	}

	if hdr.RecoveryKeySlot != nil {
		salt, err := base64.StdEncoding.DecodeString(hdr.RecoveryKeySlot.Salt)
		if err == nil {
			if kek, err := deriveRecoveryKEK(passphraseOrKey, salt); err == nil {
				if plain, err := openAESGCM(kek, hdr.RecoveryKeySlot.Nonce, hdr.RecoveryKeySlot.WrappedKey); err == nil && len(plain) == vaultKeyBytes {
					return hex.EncodeToString(plain), nil
				}
			}
		}
	}

	if hdr.PassphraseSlot != nil {
		salt, err := base64.StdEncoding.DecodeString(hdr.PassphraseSlot.Salt)
		if err == nil {
			kek := derivePassphraseKEK(passphraseOrKey, salt)
			if plain, err := openAESGCM(kek, hdr.PassphraseSlot.Nonce, hdr.PassphraseSlot.WrappedKey); err == nil && len(plain) == vaultKeyBytes {
				return hex.EncodeToString(plain), nil
			}
		}
	}

	return "", ErrInvalidVaultSecret
}

// IsEncryptedArchive reports whether data has the MUNDUS_ENC_V1 header and returns its parsed EnvelopeHeader and raw JSON.
func IsEncryptedArchive(data []byte) (*EnvelopeHeader, string, bool) {
	magic := []byte(encryptedArchiveMagic)
	if !bytes.HasPrefix(data, magic) {
		return nil, "", false
	}
	rest := data[len(magic):]
	nlIdx := bytes.IndexByte(rest, '\n')
	if nlIdx <= 0 {
		return nil, "", false
	}
	rawJSON := string(rest[:nlIdx])
	var hdr EnvelopeHeader
	if err := json.Unmarshal([]byte(rawJSON), &hdr); err != nil {
		return nil, "", false
	}
	return &hdr, rawJSON, true
}

// EncryptArchive encrypts plainZip bytes using AES-256-GCM with vaultKeyHex and prepends MUNDUS_ENC_V1 + EnvelopeHeader.
func EncryptArchive(plainZip []byte, vaultKeyHex, headerJSON string) ([]byte, error) {
	vaultKey, err := hex.DecodeString(strings.TrimSpace(vaultKeyHex))
	if err != nil || len(vaultKey) != vaultKeyBytes {
		return nil, ErrVaultLocked
	}
	var hdr EnvelopeHeader
	if err := json.Unmarshal([]byte(headerJSON), &hdr); err != nil {
		return nil, fmt.Errorf("invalid encryption envelope header: %w", err)
	}

	block, err := aes.NewCipher(vaultKey)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonce, err := randomBytes(gcm.NonceSize())
	if err != nil {
		return nil, err
	}

	hdr.Version = 1
	hdr.Cipher = vaultCipherName
	hdr.DataNonce = base64.StdEncoding.EncodeToString(nonce)

	hdrBytes, err := json.Marshal(hdr)
	if err != nil {
		return nil, err
	}

	ciphertext := gcm.Seal(nil, nonce, plainZip, nil)

	var out bytes.Buffer
	out.Grow(len(encryptedArchiveMagic) + len(hdrBytes) + 1 + len(ciphertext))
	out.WriteString(encryptedArchiveMagic)
	out.Write(hdrBytes)
	out.WriteByte('\n')
	out.Write(ciphertext)
	return out.Bytes(), nil
}

// DecryptArchive decrypts a MUNDUS_ENC_V1 archive using vaultKeyHex and returns the plaintext ZIP bytes.
func DecryptArchive(data []byte, vaultKeyHex string) ([]byte, error) {
	hdr, _, ok := IsEncryptedArchive(data)
	if !ok {
		return nil, errors.New("archive does not have MUNDUS_ENC_V1 header")
	}
	if strings.TrimSpace(vaultKeyHex) == "" {
		return nil, ErrVaultLocked
	}
	vaultKey, err := hex.DecodeString(strings.TrimSpace(vaultKeyHex))
	if err != nil || len(vaultKey) != vaultKeyBytes {
		return nil, ErrVaultLocked
	}

	nonce, err := base64.StdEncoding.DecodeString(hdr.DataNonce)
	if err != nil {
		return nil, fmt.Errorf("invalid archive nonce: %w", err)
	}

	rest := data[len(encryptedArchiveMagic):]
	nlIdx := bytes.IndexByte(rest, '\n')
	ciphertext := rest[nlIdx+1:]

	block, err := aes.NewCipher(vaultKey)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}

	plain, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return nil, fmt.Errorf("%w: failed to decrypt archive", ErrVaultLocked)
	}
	return plain, nil
}
