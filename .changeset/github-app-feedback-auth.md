---
"mundus-worker": minor
---

### Improvements

- **GitHub App Feedback Authentication**: In-app feedback tickets now authenticate via a dedicated GitHub App (`mundus-feedback[bot]`) with automatic short-lived token rotation, falling back to `GITHUB_FEEDBACK_TOKEN` when App credentials are unset.
