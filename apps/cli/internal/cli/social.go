package cli

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/social"
)

var socialCmd = &cobra.Command{
	Use:   "social",
	Short: "Manage social profile, friendships, blocks, and shared addons",
	Long:  `Manage your Mundus social profile, discover users, send and receive addon shares, and manage your friends list and blocked users.`,
}

// --- Profile & Registration ---

var socialProfileCmd = &cobra.Command{
	Use:   "profile",
	Short: "View your current social profile",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		if cfg.SocialToken == "" {
			fmt.Fprintln(OutWriter, "No social profile configured. Run 'mundus-cli social register <handle>' to register a handle.")
			return
		}

		prof, err := ctx.SocialClient.GetMyProfile()
		if err != nil {
			PrintError(fmt.Errorf("failed to fetch profile from server: %w", err))
			return
		}

		headers := []string{"HANDLE", "DISPLAY NAME", "EMAIL", "PRIVACY", "CREATED"}
		rows := [][]string{
			{
				"@" + prof.Handle,
				prof.DisplayName,
				prof.Email,
				prof.PrivacyMode,
				time.Unix(prof.CreatedAt/1000, 0).Format(time.RFC3339),
			},
		}

		_ = Print(prof, headers, rows)
	},
}

var (
	regDisplayName     string
	regEmail           string
	regPrivacy         string
	regDiscoverability string
	regSharing         string
)

var socialRegisterCmd = &cobra.Command{
	Use:   "register [handle]",
	Short: "Register a new social @handle",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		handle := strings.TrimPrefix(args[0], "@")
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		// Enable social sharing in privacy framework if not enabled
		cfg.SocialEnabled = true
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(fmt.Errorf("failed to enable social sharing: %w", err))
			return
		}

		if regDisplayName == "" {
			regDisplayName = handle
		}
		if regPrivacy == "" {
			regPrivacy = "public"
		}

		fmt.Fprintf(OutWriter, "Registering @%s...\n", handle)
		discoverability := regDiscoverability
		sharing := regSharing
		if discoverability == "" {
			discoverability = regPrivacy
		}
		if sharing == "" {
			sharing = regPrivacy
		}
		res, err := ctx.SocialClient.RegisterProfile(handle, regDisplayName, regEmail, regPrivacy, discoverability, sharing)
		if err != nil {
			PrintError(fmt.Errorf("registration failed: %w", err))
			return
		}

		cfg.SocialUserID = res.User.ID
		cfg.SocialHandle = res.User.Handle
		cfg.SocialDisplayName = res.User.DisplayName
		cfg.SocialEmail = res.User.Email
		cfg.SocialToken = res.Token
		cfg.SocialPrivacyMode = res.User.PrivacyMode
		cfg.SocialDiscoverability = res.User.DiscoverabilityMode
		cfg.SocialSharingPrivacy = res.User.SharingMode
		cfg.SocialEnabled = true
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(fmt.Errorf("failed to save config: %w", err))
			return
		}

		fmt.Fprintf(OutWriter, "Successfully registered @%s! Social token saved.\n", res.User.Handle)
	},
}

var socialDiscoverability, socialSharing string
var socialPrivacyCmd = &cobra.Command{Use: "privacy", Short: "Manage social profile privacy"}
var socialPrivacySetCmd = &cobra.Command{
	Use: "set", Short: "Set profile discoverability and incoming share permissions", Args: cobra.NoArgs,
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if cfg.SocialToken == "" {
			PrintError(fmt.Errorf("no social account configured"))
			return
		}
		discoverability := socialDiscoverability
		if discoverability == "" {
			discoverability = cfg.GetSocialDiscoverability()
		}
		sharing := socialSharing
		if sharing == "" {
			sharing = cfg.GetSocialSharingPrivacy()
		}
		profile, err := ctx.SocialClient.UpdateMyProfile(cfg.SocialHandle, cfg.SocialDisplayName, cfg.SocialEmail, sharing, discoverability, sharing)
		if err != nil {
			PrintError(err)
			return
		}
		cfg.SocialPrivacyMode, cfg.SocialDiscoverability, cfg.SocialSharingPrivacy = profile.PrivacyMode, profile.DiscoverabilityMode, profile.SharingMode
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Discoverability: %s\nIncoming shares: %s\n", profile.DiscoverabilityMode, profile.SharingMode)
	},
}

// --- Search ---

var socialSearchCmd = &cobra.Command{
	Use:   "search [query]",
	Short: "Search users by handle, email, or user ID",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		query := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		users, err := ctx.SocialClient.SearchUsers(query)
		if err != nil {
			PrintError(err)
			return
		}

		if len(users) == 0 {
			fmt.Fprintln(OutWriter, "No users found.")
			return
		}

		headers := []string{"HANDLE", "DISPLAY NAME", "PRIVACY", "FRIEND", "USER ID"}
		var rows [][]string
		for _, u := range users {
			isFriendStr := "No"
			if u.IsFriend {
				isFriendStr = "Yes"
			}
			rows = append(rows, []string{
				"@" + u.Handle,
				u.DisplayName,
				u.PrivacyMode,
				isFriendStr,
				u.ID,
			})
		}

		_ = Print(users, headers, rows)
	},
}

// --- Sharing ---

var shareMessage string

var socialShareCmd = &cobra.Command{
	Use:   "share [user_id_or_handle] [addon_id...]",
	Short: "Share one or more addons with another user",
	Args:  cobra.MinimumNArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		target := args[0]
		addonIDs := args[1:]

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		targetUserID := target
		if strings.HasPrefix(target, "@") || len(target) < 30 {
			// Resolve handle to user ID via search
			results, err := ctx.SocialClient.SearchUsers(target)
			if err != nil {
				PrintError(fmt.Errorf("failed to search for recipient: %w", err))
				return
			}
			cleanTarget := strings.ToLower(strings.TrimPrefix(target, "@"))
			var matchedID string
			for _, r := range results {
				if strings.ToLower(r.Handle) == cleanTarget || r.ID == target {
					matchedID = r.ID
					break
				}
			}
			if matchedID == "" {
				PrintError(fmt.Errorf("could not resolve recipient: %s", target))
				return
			}
			targetUserID = matchedID
		}

		kind := "addon"
		var singleAddonID string
		var listAddonIDs []string
		if len(addonIDs) == 1 {
			singleAddonID = addonIDs[0]
		} else {
			kind = "list"
			listAddonIDs = addonIDs
		}

		notif, err := ctx.SocialClient.SendShare(social.ShareRequest{
			RecipientID: targetUserID,
			Kind:        kind,
			AddonID:     singleAddonID,
			AddonIDs:    listAddonIDs,
			Message:     shareMessage,
		})
		if err != nil {
			PrintError(fmt.Errorf("failed to send share: %w", err))
			return
		}

		fmt.Fprintf(OutWriter, "Successfully shared with user %s (share ID: %s)\n", targetUserID, notif.ID)
	},
}

// --- Inbox ---

var socialInboxCmd = &cobra.Command{
	Use:   "inbox",
	Short: "View shared addons and notifications",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		notifications, err := ctx.SocialClient.GetNotifications()
		if err != nil {
			PrintError(err)
			return
		}

		if len(notifications) == 0 {
			fmt.Fprintln(OutWriter, "Inbox is clear.")
			return
		}

		headers := []string{"ID", "FROM", "KIND", "ADDONS", "STATUS", "MESSAGE", "DATE"}
		var rows [][]string
		for _, n := range notifications {
			addonText := n.AddonID
			if n.Kind == "list" && len(n.AddonIDs) > 0 {
				addonText = strings.Join(n.AddonIDs, ", ")
			}
			rows = append(rows, []string{
				n.ID,
				"@" + n.SenderHandle,
				n.Kind,
				addonText,
				n.Status,
				n.Message,
				time.Unix(n.CreatedAt/1000, 0).Format("2006-01-02 15:04"),
			})
		}

		_ = Print(notifications, headers, rows)
	},
}

var socialInboxDeleteCmd = &cobra.Command{
	Use:   "delete [notification_id]",
	Short: "Delete a notification from your inbox",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		if err := ctx.SocialClient.DeleteNotification(id); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Notification %s deleted.\n", id)
	},
}

// --- Friends ---

var socialFriendsCmd = &cobra.Command{
	Use:   "friends",
	Short: "List friends and friend requests",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		overview, err := ctx.SocialClient.GetFriendsOverview()
		if err != nil {
			PrintError(err)
			return
		}

		if len(overview.IncomingRequests) > 0 {
			fmt.Fprintf(OutWriter, "--- Incoming Friend Requests (%d) ---\n", len(overview.IncomingRequests))
			headers := []string{"USER ID", "HANDLE", "DISPLAY NAME"}
			var rows [][]string
			for _, r := range overview.IncomingRequests {
				rows = append(rows, []string{r.UserID, "@" + r.Handle, r.DisplayName})
			}
			_ = Print(overview.IncomingRequests, headers, rows)
			fmt.Fprintln(OutWriter)
		}

		fmt.Fprintf(OutWriter, "--- Friends (%d) ---\n", len(overview.Friends))
		if len(overview.Friends) == 0 {
			fmt.Fprintln(OutWriter, "No friends added yet.")
		} else {
			headers := []string{"USER ID", "HANDLE", "DISPLAY NAME", "PRIVACY"}
			var rows [][]string
			for _, f := range overview.Friends {
				rows = append(rows, []string{f.ID, "@" + f.Handle, f.DisplayName, f.PrivacyMode})
			}
			_ = Print(overview.Friends, headers, rows)
		}
	},
}

var socialFriendRequestCmd = &cobra.Command{
	Use:   "request [user_id_or_handle]",
	Short: "Send a friend request to a user",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		target := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		targetUserID := target
		if strings.HasPrefix(target, "@") || len(target) < 30 {
			results, err := ctx.SocialClient.SearchUsers(target)
			if err != nil {
				PrintError(err)
				return
			}
			clean := strings.ToLower(strings.TrimPrefix(target, "@"))
			for _, u := range results {
				if strings.ToLower(u.Handle) == clean || u.ID == target {
					targetUserID = u.ID
					break
				}
			}
		}

		if err := ctx.SocialClient.SendFriendRequest(targetUserID); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Friend request sent to %s.\n", target)
	},
}

var socialFriendAcceptCmd = &cobra.Command{
	Use:   "accept [requester_id]",
	Short: "Accept an incoming friend request",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RespondFriendRequest(id, true); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Accepted friend request from %s.\n", id)
	},
}

var socialFriendDeclineCmd = &cobra.Command{
	Use:   "decline [requester_id]",
	Short: "Decline an incoming friend request",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RespondFriendRequest(id, false); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Declined friend request from %s.\n", id)
	},
}

var socialFriendRemoveCmd = &cobra.Command{
	Use:   "remove [friend_id]",
	Short: "Remove a user from your friends list",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RemoveFriend(id); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Removed friend %s.\n", id)
	},
}

// --- Blocks ---

var socialBlocksCmd = &cobra.Command{
	Use:   "blocks",
	Short: "List all blocked users",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		overview, err := ctx.SocialClient.GetFriendsOverview()
		if err != nil {
			PrintError(err)
			return
		}

		if len(overview.BlockedUsers) == 0 {
			fmt.Fprintln(OutWriter, "No blocked users.")
			return
		}

		headers := []string{"USER ID", "HANDLE", "DISPLAY NAME"}
		var rows [][]string
		for _, b := range overview.BlockedUsers {
			rows = append(rows, []string{b.ID, "@" + b.Handle, b.DisplayName})
		}
		_ = Print(overview.BlockedUsers, headers, rows)
	},
}

var socialBlockCmd = &cobra.Command{
	Use:   "block [user_id]",
	Short: "Block a user",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.BlockUser(id); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Successfully blocked user %s.\n", id)
	},
}

var socialUnblockCmd = &cobra.Command{
	Use:   "unblock [user_id]",
	Short: "Unblock a user",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.UnblockUser(id); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Successfully unblocked user %s.\n", id)
	},
}

// --- Recovery Commands ---

var socialRecoverCmd = &cobra.Command{
	Use:   "recover",
	Short: "Request or verify an account recovery code",
}

var socialRecoverRequestCmd = &cobra.Command{
	Use:   "request <handle-or-email>",
	Short: "Request a 6-digit email recovery code",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		identifier := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RequestAccountRecovery(identifier); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Recovery code requested for %s. Please check your email.\n", identifier)
	},
}

var socialRecoverVerifyCmd = &cobra.Command{
	Use:   "verify <handle-or-email> <code>",
	Short: "Verify a 6-digit code and recover your account",
	Args:  cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		identifier := args[0]
		code := args[1]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		res, err := ctx.SocialClient.VerifyAccountRecovery(identifier, code)
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		cfg.SocialUserID = res.User.ID
		cfg.SocialHandle = res.User.Handle
		cfg.SocialDisplayName = res.User.DisplayName
		cfg.SocialEmail = res.User.Email
		cfg.SocialEmailVerified = res.User.EmailVerified
		cfg.SocialToken = res.Token
		cfg.SocialPrivacyMode = res.User.PrivacyMode
		cfg.SocialEnabled = true
		cfg.SocialProfileResetNotice = false
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(fmt.Errorf("failed to save config: %w", err))
			return
		}

		fmt.Fprintf(OutWriter, "Successfully recovered account @%s!\n", res.User.Handle)
	},
}

// --- Key Commands ---

var socialKeyCmd = &cobra.Command{
	Use:   "key",
	Short: "Export or import your portable social recovery key",
}

var socialKeyExportCmd = &cobra.Command{
	Use:   "export",
	Short: "Export your portable recovery key",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		if cfg.SocialToken == "" || cfg.SocialHandle == "" {
			PrintError(errors.New("no social account configured"))
			return
		}

		key := social.FormatRecoveryKey(cfg.SocialHandle, cfg.SocialToken)
		fmt.Fprintln(OutWriter, key)
	},
}

var socialKeyImportCmd = &cobra.Command{
	Use:   "import <recovery-key>",
	Short: "Import a portable recovery key or token",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		keyInput := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		_, token, err := social.ParseRecoveryKey(keyInput)
		if err != nil {
			PrintError(err)
			return
		}

		// Verify with server using GetMyProfile
		ctx.SocialClient.SetToken(token)
		prof, err := ctx.SocialClient.GetMyProfile()
		if err != nil {
			PrintError(fmt.Errorf("failed to verify recovery key with server: %w", err))
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		cfg.SocialUserID = prof.ID
		cfg.SocialHandle = prof.Handle
		cfg.SocialDisplayName = prof.DisplayName
		cfg.SocialEmail = prof.Email
		cfg.SocialEmailVerified = prof.EmailVerified
		cfg.SocialToken = token
		cfg.SocialPrivacyMode = prof.PrivacyMode
		cfg.SocialEnabled = true
		cfg.SocialProfileResetNotice = false
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(fmt.Errorf("failed to save config: %w", err))
			return
		}

		fmt.Fprintf(OutWriter, "Successfully imported social account @%s!\n", prof.Handle)
	},
}

var socialKeyRotateCmd = &cobra.Command{
	Use:   "rotate",
	Short: "Rotate your master social recovery key and revoke old device sessions",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if cfg.SocialToken == "" {
			PrintError(errors.New("no social account configured"))
			return
		}
		res, err := ctx.SocialClient.RotateToken()
		if err != nil {
			PrintError(err)
			return
		}
		cfg.SocialToken = res.Token
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, social.FormatRecoveryKey(cfg.SocialHandle, res.Token))
	},
}

var socialLogoutCmd = &cobra.Command{
	Use:   "logout",
	Short: "Sign out of your social handle on this device",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if cfg.SocialToken != "" {
			_ = ctx.SocialClient.Logout()
		}
		cfg.SocialUserID = ""
		cfg.SocialHandle = ""
		cfg.SocialDisplayName = ""
		cfg.SocialEmail = ""
		cfg.SocialEmailVerified = false
		cfg.SocialToken = ""
		cfg.SocialProfileResetNotice = false
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Signed out of social handle on this device.")
	},
}

// --- Email Verification Commands ---

var socialVerifyEmailCmd = &cobra.Command{
	Use:   "verify-email",
	Short: "Request or confirm an email verification code",
}

var socialVerifyEmailRequestCmd = &cobra.Command{
	Use:   "request",
	Short: "Request a 6-digit email verification code",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RequestEmailVerification(); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Verification code sent to your email address.")
	},
}

var socialVerifyEmailResendCmd = &cobra.Command{
	Use:   "resend",
	Short: "Resend verification email to the user's registered discovery email address",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.RequestEmailVerification(); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Verification code resent to your email address.")
	},
}

var socialVerifyEmailConfirmCmd = &cobra.Command{
	Use:   "confirm <code>",
	Short: "Confirm email verification with 6-digit code",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		code := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := ctx.SocialClient.ConfirmEmailVerification(code); err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err == nil {
			cfg.SocialEmailVerified = true
			_ = ctx.Store.SaveConfig(cfg)
		}

		fmt.Fprintln(OutWriter, "Email address successfully verified!")
	},
}

func init() {
	socialRegisterCmd.Flags().StringVar(&regDisplayName, "display-name", "", "Display name")
	socialRegisterCmd.Flags().StringVar(&regDisplayName, "name", "", "Display name (alias)")
	socialRegisterCmd.Flags().StringVar(&regEmail, "email", "", "Optional discovery email")
	socialRegisterCmd.Flags().StringVar(&regPrivacy, "privacy", "public", "Privacy mode (public, friends_only, private)")
	socialRegisterCmd.Flags().StringVar(&regDiscoverability, "discoverability", "", "Who can find your profile (public, friends_only, private)")
	socialRegisterCmd.Flags().StringVar(&regSharing, "sharing", "", "Who can send you shares (public, friends_only, private)")
	socialPrivacySetCmd.Flags().StringVar(&socialDiscoverability, "discoverability", "", "Who can find your profile (public, friends_only, private)")
	socialPrivacySetCmd.Flags().StringVar(&socialSharing, "sharing", "", "Who can send you shares (public, friends_only, private)")

	socialShareCmd.Flags().StringVarP(&shareMessage, "message", "m", "", "Optional message attached to share")

	socialCmd.AddCommand(socialProfileCmd)
	socialCmd.AddCommand(socialRegisterCmd)
	socialPrivacyCmd.AddCommand(socialPrivacySetCmd)
	socialCmd.AddCommand(socialPrivacyCmd)
	socialCmd.AddCommand(socialSearchCmd)
	socialCmd.AddCommand(socialShareCmd)

	socialInboxCmd.AddCommand(socialInboxDeleteCmd)
	socialCmd.AddCommand(socialInboxCmd)

	socialFriendsCmd.AddCommand(socialFriendRequestCmd)
	socialFriendsCmd.AddCommand(socialFriendAcceptCmd)
	socialFriendsCmd.AddCommand(socialFriendDeclineCmd)
	socialFriendsCmd.AddCommand(socialFriendRemoveCmd)
	socialCmd.AddCommand(socialFriendsCmd)

	socialCmd.AddCommand(socialBlocksCmd)
	socialCmd.AddCommand(socialBlockCmd)
	socialCmd.AddCommand(socialUnblockCmd)

	socialRecoverCmd.AddCommand(socialRecoverRequestCmd)
	socialRecoverCmd.AddCommand(socialRecoverVerifyCmd)
	socialCmd.AddCommand(socialRecoverCmd)

	socialKeyCmd.AddCommand(socialKeyExportCmd)
	socialKeyCmd.AddCommand(socialKeyImportCmd)
	socialKeyCmd.AddCommand(socialKeyRotateCmd)
	socialCmd.AddCommand(socialKeyCmd)
	socialCmd.AddCommand(socialLogoutCmd)

	socialVerifyEmailCmd.AddCommand(socialVerifyEmailRequestCmd)
	socialVerifyEmailCmd.AddCommand(socialVerifyEmailResendCmd)
	socialVerifyEmailCmd.AddCommand(socialVerifyEmailConfirmCmd)
	socialCmd.AddCommand(socialVerifyEmailCmd)

	rootCmd.AddCommand(socialCmd)
}
