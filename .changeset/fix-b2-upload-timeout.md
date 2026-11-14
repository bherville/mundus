---
"mundus": patch
"tools": patch
---

### Improvements
- **Release Automation**: Optimized Backblaze B2 binary uploads by disabling keep-alive socket reuse, disabling `Expect: 100-continue` handshake delays, and buffering payloads upfront to prevent gateway stalls and timeouts.
