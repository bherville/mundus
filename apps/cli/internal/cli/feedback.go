package cli

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/feedback"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

var (
	fbCategory           string
	fbTitle              string
	fbDescription        string
	fbSteps              string
	fbExpected           string
	fbContact            string
	fbIncludeDiagnostics bool
	fbNoSystemInfo       bool
	fbNoVersionInfo      bool
	fbOpenURL            bool
)

var feedbackCmd = &cobra.Command{
	Use:   "feedback",
	Short: "Submit bug reports, issues, and feature suggestions with privacy controls",
	Long:  `Preview or submit feedback tickets directly from Mundus with automatic version/timestamp tagging and granular opt-out controls for local system metadata.`,
}

var feedbackCategoriesCmd = &cobra.Command{
	Use:   "categories",
	Short: "List available feedback ticket categories",
	Run: func(cmd *cobra.Command, args []string) {
		cats := feedback.Categories()
		headers := []string{"ID", "LABEL", "GITLAB LABEL", "DESCRIPTION"}
		var rows [][]string
		for _, c := range cats {
			rows = append(rows, []string{
				string(c.ID),
				c.Label,
				c.GitLabLabel,
				c.Description,
			})
		}
		if err := Print(cats, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

func buildFeedbackRequestFromFlags(ctx *Context, cmd *cobra.Command) (feedback.TicketRequest, error) {
	cfg, err := ctx.Store.GetConfig()
	if err != nil {
		return feedback.TicketRequest{}, err
	}

	incVer, incSys, _ := feedback.MetadataFlagsForMode(cfg.GetFeedbackMetadataMode())
	if cmd.Flags().Changed("no-version-info") {
		incVer = !fbNoVersionInfo
	}
	if cmd.Flags().Changed("no-system-info") {
		incSys = !fbNoSystemInfo
	}

	cat := feedback.Category(strings.ToLower(strings.TrimSpace(fbCategory)))
	if !feedback.IsValidCategory(cat) {
		return feedback.TicketRequest{}, fmt.Errorf("invalid category %q: run 'mundus-cli feedback categories' for valid options", fbCategory)
	}

	req := feedback.TicketRequest{
		Category:           cat,
		Title:              fbTitle,
		Description:        fbDescription,
		StepsToReproduce:   fbSteps,
		ExpectedBehavior:   fbExpected,
		ContactHandle:      fbContact,
		IncludeVersionInfo: incVer,
		IncludeSystemInfo:  incSys,
		IncludeDiagnostics: fbIncludeDiagnostics,
	}

	if req.IncludeDiagnostics && ctx.AddonManager != nil {
		if bundle, err := ctx.AddonManager.GenerateDiagnosticsBundle(); err == nil {
			req.Diagnostics = feedback.SummarizeDiagnostics(bundle)
		}
	}

	return req, nil
}

var feedbackPreviewCmd = &cobra.Command{
	Use:   "preview",
	Short: "Preview a formatted feedback ticket and captured metadata disclosure",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		req, err := buildFeedbackRequestFromFlags(ctx, cmd)
		if err != nil {
			PrintError(err)
			return
		}

		preview := feedback.BuildPreview(req, Version, time.Now())

		if format := strings.ToLower(viper.GetString("output")); format == "json" || format == "yaml" || format == "yml" {
			if err := Print(preview, nil, nil); err != nil {
				PrintError(err)
			}
			return
		}

		fmt.Fprintf(OutWriter, "Title: %s\n", preview.FormattedTitle)
		fmt.Fprintf(OutWriter, "Labels: %s\n\n", strings.Join(preview.Labels, ", "))
		fmt.Fprintln(OutWriter, "Captured Information Disclosure:")
		headers := []string{"FIELD", "STATUS", "VALUE"}
		var rows [][]string
		for _, f := range preview.CapturedFields {
			status := "NOT CAPTURED"
			if f.Included {
				status = "INCLUDED"
			}
			rows = append(rows, []string{f.Label, status, f.Value})
		}
		if err := Print(preview.CapturedFields, headers, rows); err != nil {
			PrintError(err)
			return
		}

		fmt.Fprintln(OutWriter, "\n--- Ticket Markdown ---")
		fmt.Fprintln(OutWriter, preview.FormattedMarkdown)
		fmt.Fprintf(OutWriter, "Pre-filled GitHub URL: %s\n", preview.GitLabNewIssueURL)
	},
}

var feedbackSubmitCmd = &cobra.Command{
	Use:   "submit",
	Short: "Submit a feedback ticket to Mundus",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		req, err := buildFeedbackRequestFromFlags(ctx, cmd)
		if err != nil {
			PrintError(err)
			return
		}

		if err := feedback.ValidateRequest(req); err != nil {
			PrintError(err)
			return
		}

		if fbOpenURL {
			preview := feedback.BuildPreview(req, Version, time.Now())
			if format := strings.ToLower(viper.GetString("output")); format == "json" || format == "yaml" || format == "yml" {
				_ = Print(preview, nil, nil)
				return
			}
			fmt.Fprintf(OutWriter, "Pre-filled GitHub Issue URL:\n%s\n", preview.GitLabNewIssueURL)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceFeedback); err != nil {
			PrintError(err)
			return
		}

		if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
			ctx.FeedbackClient.SetAuthToken(cfg.AccountSessionToken)
		} else {
			ctx.FeedbackClient.SetAuthToken("")
		}

		feedback.SanitizeAndPopulate(&req, Version, time.Now())
		resp, err := ctx.FeedbackClient.Submit(context.Background(), req)
		if err != nil {
			PrintError(err)
			return
		}

		headers := []string{"ISSUE IID", "TITLE", "URL"}
		row := []string{fmt.Sprintf("#%d", resp.IssueIID), resp.Title, resp.IssueURL}
		if resp.SubmittedAs != nil && resp.SubmittedAs.Handle != "" {
			headers = append(headers, "SUBMITTED AS")
			attr := "@" + resp.SubmittedAs.Handle
			if resp.SubmittedAs.GitLabLinked {
				attr += " (GitLab linked)"
			}
			row = append(row, attr)
		}
		rows := [][]string{row}
		if err := Print(resp, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

func bindFeedbackFlags(cmd *cobra.Command) {
	cmd.Flags().StringVarP(&fbCategory, "category", "k", "bug", "Feedback category (bug, issue, suggestion, ui_ux, other)")
	cmd.Flags().StringVarP(&fbTitle, "title", "t", "", "Short summary title for the feedback ticket")
	cmd.Flags().StringVarP(&fbDescription, "description", "d", "", "Detailed description of the bug, issue, or suggestion")
	cmd.Flags().StringVar(&fbSteps, "steps", "", "Steps to reproduce (optional)")
	cmd.Flags().StringVar(&fbExpected, "expected", "", "Expected behavior (optional)")
	cmd.Flags().StringVar(&fbContact, "contact", "", "Optional @handle or contact note")
	cmd.Flags().BoolVar(&fbIncludeDiagnostics, "include-diagnostics", false, "Attach redacted addon counts and recent Lua error summary")
	cmd.Flags().BoolVar(&fbNoSystemInfo, "no-system-info", false, "Omit local operating system and CPU architecture")
	cmd.Flags().BoolVar(&fbNoVersionInfo, "no-version-info", false, "Omit Mundus version and submission timestamps")
}

func init() {
	bindFeedbackFlags(feedbackPreviewCmd)
	bindFeedbackFlags(feedbackSubmitCmd)
	feedbackSubmitCmd.Flags().BoolVar(&fbOpenURL, "open-url", false, "Print a pre-filled GitHub New Issue URL instead of submitting directly")

	feedbackCmd.AddCommand(feedbackCategoriesCmd)
	feedbackCmd.AddCommand(feedbackPreviewCmd)
	feedbackCmd.AddCommand(feedbackSubmitCmd)
	rootCmd.AddCommand(feedbackCmd)
}
