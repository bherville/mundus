package social

import (
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// RecoveryKeyPrefix defines the URI prefix for portable exported Mundus social keys.
const RecoveryKeyPrefix = "mundus-key-v1:"

type recoveryKeyPayload struct {
	Handle string `json:"handle"`
	Token  string `json:"token"`
}

// FormatRecoveryKey encodes a user handle and social token into a portable mundus-key-v1:<base64url> string.
func FormatRecoveryKey(handle, token string) string {
	handle = strings.TrimPrefix(strings.TrimSpace(handle), "@")
	token = strings.TrimSpace(token)
	payload, _ := json.Marshal(recoveryKeyPayload{
		Handle: handle,
		Token:  token,
	})
	return RecoveryKeyPrefix + base64.RawURLEncoding.EncodeToString(payload)
}

// ParseRecoveryKey extracts the handle (if available) and bearer token from either a
// mundus-key-v1:... encoded key or a raw 64-character hex bearer token.
func ParseRecoveryKey(input string) (handle string, token string, err error) {
	input = strings.TrimSpace(input)
	if input == "" {
		return "", "", errors.New("empty recovery key")
	}

	// 1. Raw 64-character hex bearer token
	if len(input) == 64 {
		if _, hexErr := hex.DecodeString(input); hexErr == nil {
			return "", input, nil
		}
	}

	// 2. mundus-key-v1: formatted key
	if strings.HasPrefix(input, RecoveryKeyPrefix) {
		encoded := strings.TrimPrefix(input, RecoveryKeyPrefix)
		data, err := base64.RawURLEncoding.DecodeString(encoded)
		if err != nil {
			// Fallback to standard base64 or with padding
			data, err = base64.URLEncoding.DecodeString(encoded)
			if err != nil {
				data, err = base64.StdEncoding.DecodeString(encoded)
				if err != nil {
					return "", "", fmt.Errorf("invalid base64 encoding in recovery key: %w", err)
				}
			}
		}

		// Try JSON payload
		var p recoveryKeyPayload
		if err := json.Unmarshal(data, &p); err == nil && p.Token != "" {
			return p.Handle, p.Token, nil
		}

		// Fallback: handle:token string
		s := string(data)
		if parts := strings.SplitN(s, ":", 2); len(parts) == 2 {
			return strings.TrimPrefix(parts[0], "@"), parts[1], nil
		}

		return "", "", errors.New("invalid recovery key payload structure")
	}

	return "", "", errors.New("unrecognized recovery key format (must start with mundus-key-v1: or be a 64-character token)")
}
