package social

import "encoding/json"

// UserProfile represents the profile information of a registered Mundus user.
type UserProfile struct {
	ID                  string `json:"id"`
	Handle              string `json:"handle"`
	DisplayName         string `json:"display_name"`
	Email               string `json:"email,omitempty"`
	EmailVerified       bool   `json:"email_verified"`
	PrivacyMode         string `json:"privacy_mode"` // "public", "friends_only", "private"
	DiscoverabilityMode string `json:"discoverability_mode,omitempty"`
	SharingMode         string `json:"sharing_mode,omitempty"`
	CreatedAt           int64  `json:"created_at"`
	UpdatedAt           int64  `json:"updated_at"`
}

// UserSearchResult represents a user found in discovery search.
type UserSearchResult struct {
	ID                  string `json:"id"`
	Handle              string `json:"handle"`
	DisplayName         string `json:"display_name"`
	PrivacyMode         string `json:"privacy_mode"`
	DiscoverabilityMode string `json:"discoverability_mode,omitempty"`
	SharingMode         string `json:"sharing_mode,omitempty"`
	IsFriend            bool   `json:"is_friend"`
}

// UnmarshalJSON handles both boolean and SQLite integer representations (1 / 0) for is_friend.
func (u *UserSearchResult) UnmarshalJSON(data []byte) error {
	type Alias UserSearchResult
	aux := struct {
		IsFriendRaw json.RawMessage `json:"is_friend"`
		*Alias
	}{
		Alias: (*Alias)(u),
	}
	if err := json.Unmarshal(data, &aux); err != nil {
		return err
	}
	if len(aux.IsFriendRaw) > 0 {
		var b bool
		if err := json.Unmarshal(aux.IsFriendRaw, &b); err == nil {
			u.IsFriend = b
		} else {
			var num int
			if err := json.Unmarshal(aux.IsFriendRaw, &num); err == nil {
				u.IsFriend = num != 0
			}
		}
	}
	return nil
}

// ShareRequest represents the outgoing payload to share an addon or list.
type ShareRequest struct {
	RecipientID string   `json:"recipient_id"`
	Kind        string   `json:"kind"` // "addon" or "list"
	AddonID     string   `json:"addon_id,omitempty"`
	AddonIDs    []string `json:"addon_ids,omitempty"`
	Message     string   `json:"message,omitempty"`
}

// SocialNotification represents an incoming shared addon/list or social event in the inbox.
type SocialNotification struct {
	ID                string   `json:"id"`
	SenderID          string   `json:"sender_id"`
	SenderHandle      string   `json:"sender_handle"`
	SenderDisplayName string   `json:"sender_display_name"`
	RecipientID       string   `json:"recipient_id"`
	Kind              string   `json:"kind"` // "addon" or "list"
	AddonID           string   `json:"addon_id,omitempty"`
	AddonIDs          []string `json:"addon_ids,omitempty"`
	Message           string   `json:"message,omitempty"`
	Status            string   `json:"status"` // "unread", "read", "installed", "dismissed"
	CreatedAt         int64    `json:"created_at"`
	ExpiresAt         int64    `json:"expires_at"`
}

// FriendRequest represents a pending incoming or outgoing friend invitation.
type FriendRequest struct {
	UserID      string `json:"user_id"`
	Handle      string `json:"handle"`
	DisplayName string `json:"display_name"`
	CreatedAt   int64  `json:"created_at"`
}

// FriendsOverview represents the full friend and block overview.
type FriendsOverview struct {
	Friends          []UserSearchResult `json:"friends"`
	IncomingRequests []FriendRequest    `json:"incoming_requests"`
	OutgoingRequests []FriendRequest    `json:"outgoing_requests"`
	BlockedUsers     []UserSearchResult `json:"blocked_users"`
}

// StreamEvent represents a real-time event pushed over WebSocket or SSE.
type StreamEvent struct {
	ID           string              `json:"id,omitempty"`
	Type         string              `json:"type"` // "share:received", "friend:request", "friend:accepted", "ping"
	Notification *SocialNotification `json:"notification,omitempty"`
	Sender       *UserSearchResult   `json:"sender,omitempty"`
	Timestamp    int64               `json:"timestamp"`
}
