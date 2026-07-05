---
"desktop-frontend": minor
---

# Live Interactive Addon Search in Browse View

Implement dynamic, real-time filtering and search updates on the Browse page (`BrowseView.tsx`) to provide instant user feedback as search queries are typed:

- **Instant Client-Side Token Filtering**: Merges in-memory `browsedAddons` and existing `catalog` results without duplicates, filtering them dynamically against user search tokens (matching across addon name, author, and description) on every keystroke with zero latency.
- **Debounced Backend Search**: Introduces a 300ms debounced trigger for `fetchCatalog(query)` during typing. This ensures seamless remote catalog updates for external providers while eliminatingUI flickering or unnecessary IPC/network overhead.
- **Automatic State Reset**: Resets visible item count for infinite scrolling dynamically upon query changes, ensuring users immediately see top-ranked matches without needing manual form submission.
