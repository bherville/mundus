package backup

import (
	"bytes"
	"errors"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/social"
)

func TestVaultEncryption_DualSlotRoundTrip(t *testing.T) {
	passphrase := "correct-horse-battery-staple"
	rawToken := "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
	portableKey := social.FormatRecoveryKey("dragonborn", rawToken)

	vaultKeyHex, headerJSON, err := SetupVaultEncryption(passphrase, rawToken)
	if err != nil {
		t.Fatalf("SetupVaultEncryption failed: %v", err)
	}
	if vaultKeyHex == "" || headerJSON == "" {
		t.Fatalf("expected non-empty vault key and header JSON")
	}

	plaintext := []byte("PK\x03\x04dummy-zip-archive-payload-for-savedvariables")
	encrypted, err := EncryptArchive(plaintext, vaultKeyHex, headerJSON)
	if err != nil {
		t.Fatalf("EncryptArchive failed: %v", err)
	}

	parsedHdr, rawHdr, ok := IsEncryptedArchive(encrypted)
	if !ok || parsedHdr == nil || rawHdr == "" {
		t.Fatalf("expected IsEncryptedArchive to detect MUNDUS_ENC_V1 header")
	}
	if parsedHdr.PassphraseSlot == nil || parsedHdr.RecoveryKeySlot == nil {
		t.Fatalf("expected both passphrase and recovery key slots to be populated")
	}

	// 1. Unlock with Passphrase
	unlockedFromPass, err := UnlockVaultKey(rawHdr, passphrase)
	if err != nil {
		t.Fatalf("UnlockVaultKey with passphrase failed: %v", err)
	}
	if unlockedFromPass != vaultKeyHex {
		t.Fatalf("unlocked key mismatch from passphrase")
	}

	// 2. Unlock with Portable Recovery Key (mundus-key-v1:...)
	unlockedFromKey, err := UnlockVaultKey(rawHdr, portableKey)
	if err != nil {
		t.Fatalf("UnlockVaultKey with portable recovery key failed: %v", err)
	}
	if unlockedFromKey != vaultKeyHex {
		t.Fatalf("unlocked key mismatch from recovery key")
	}

	// 3. Unlock with raw token
	unlockedFromRaw, err := UnlockVaultKey(rawHdr, rawToken)
	if err != nil {
		t.Fatalf("UnlockVaultKey with raw token failed: %v", err)
	}
	if unlockedFromRaw != vaultKeyHex {
		t.Fatalf("unlocked key mismatch from raw token")
	}

	// 4. Decrypt archive
	decrypted, err := DecryptArchive(encrypted, unlockedFromKey)
	if err != nil {
		t.Fatalf("DecryptArchive failed: %v", err)
	}
	if !bytes.Equal(decrypted, plaintext) {
		t.Fatalf("decrypted payload mismatch")
	}

	// 5. Wrong passphrase/key rejected
	if _, err := UnlockVaultKey(rawHdr, "wrong-secret"); !errors.Is(err, ErrInvalidVaultSecret) {
		t.Fatalf("expected ErrInvalidVaultSecret, got %v", err)
	}

	// 6. Locked vault error when vault key missing
	if _, err := DecryptArchive(encrypted, ""); !errors.Is(err, ErrVaultLocked) {
		t.Fatalf("expected ErrVaultLocked, got %v", err)
	}

	// 7. Tamper detection
	tampered := make([]byte, len(encrypted))
	copy(tampered, encrypted)
	tampered[len(tampered)-1] ^= 0xff
	if _, err := DecryptArchive(tampered, vaultKeyHex); err == nil {
		t.Fatalf("expected decryption error on tampered ciphertext")
	}
}
