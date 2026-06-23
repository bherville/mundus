# Cross-compile Go tools using the native host architecture
FROM --platform=$BUILDPLATFORM golang:bookworm AS go-builder

ARG TARGETARCH

# Set up cross-compilation environment
ENV CGO_ENABLED=0
ENV GOOS=linux
ENV GOARCH=$TARGETARCH

# Install tools cross-compiled for the target architecture
RUN go install github.com/wailsapp/wails/v2/cmd/wails@latest \
    && go install github.com/goreleaser/nfpm/v2/cmd/nfpm@latest \
    && go install github.com/josephspurrier/goversioninfo/cmd/goversioninfo@latest \
    && go install gitlab.com/gitlab-org/cli/cmd/glab@latest \
    && go install gotest.tools/gotestsum@latest

# Install security scanning tools
RUN go install github.com/securego/gosec/v2/cmd/gosec@latest \
    && go install golang.org/x/vuln/cmd/govulncheck@latest \
    && go install github.com/zricethezav/gitleaks/v8@latest \
    && go install github.com/google/go-licenses@latest \
    && go install github.com/google/osv-scanner/cmd/osv-scanner@latest

# Final builder image
FROM node:22-bookworm

# Install required system dependencies.
# Explicitly listing only what's needed rather than build-essential to avoid
# pulling in the full GCC toolchain (~400MB) which exhausts runner disk space
# during multi-platform builds.
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    git \
    libgtk-3-dev \
    libwebkit2gtk-4.1-dev \
    gcc \
    libc6-dev \
    pkg-config \
    jq \
    nsis \
    rpm \
    && rm -rf /var/lib/apt/lists/*

# Install semgrep as a prebuilt binary (avoids adding Python + pip + venv ~80MB)
RUN curl -fsSL https://github.com/semgrep/semgrep/releases/latest/download/semgrep-linux-$(dpkg --print-architecture) \
    -o /usr/local/bin/semgrep \
    && chmod +x /usr/local/bin/semgrep

# Install pnpm
RUN npm install -g pnpm@9.0.0

ARG TARGETARCH

# Install Go 1.22.4
ENV GO_VERSION=1.22.4
ENV GOPATH=/go
ENV PATH=$PATH:/usr/local/go/bin:$GOPATH/bin
RUN if [ "$TARGETARCH" = "arm64" ]; then GO_ARCH="arm64"; else GO_ARCH="amd64"; fi \
    && curl -fsSL -O https://go.dev/dl/go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && tar -C /usr/local -xzf go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && rm go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && mkdir -p $GOPATH/bin $GOPATH/src $GOPATH/pkg

# Copy the cross-compiled CLI tools into the final image
COPY --from=go-builder /go/bin/* $GOPATH/bin/