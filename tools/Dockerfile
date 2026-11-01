# Global build args — must be declared before the first FROM.
# Redeclare with bare ARG (no value) inside any stage that needs them.
ARG BUILDPLATFORM_ARCH=linux/amd64

# ---------------------------------------------------------------------------
# Stage 1: Cross-compile build tools for the target platform
# ---------------------------------------------------------------------------
FROM --platform=$BUILDPLATFORM golang:bookworm AS go-builder

ARG TARGETARCH

ENV CGO_ENABLED=0
ENV GOOS=linux
ENV GOARCH=$TARGETARCH

# Build tools only — security tools are in their own stage below.
# Each on its own RUN layer for better cache granularity.
RUN go install github.com/wailsapp/wails/v2/cmd/wails@latest
RUN go install github.com/goreleaser/nfpm/v2/cmd/nfpm@latest
RUN go install github.com/josephspurrier/goversioninfo/cmd/goversioninfo@latest
RUN go install gitlab.com/gitlab-org/cli/cmd/glab@latest
RUN go install gotest.tools/gotestsum@latest

# ---------------------------------------------------------------------------
# Stage 2: Security tools — always built natively on the CI runner platform.
# Using $BUILDPLATFORM means these compile natively (no cross-compilation),
# so binaries land in /go/bin rather than /go/linux_<arch>/.
# Tools with prebuilt binaries use curl to avoid compile time entirely.
# Tools without prebuilt binaries use go install with module cache mounts.
# ---------------------------------------------------------------------------
FROM --platform=$BUILDPLATFORM golang:bookworm AS security-builder

# Resolve the runner arch (arm64 → arm64, amd64 → amd64) for download URLs.
# This makes prebuilt binary downloads work correctly on both arm64 and amd64 runners.
ARG TARGETPLATFORM
ARG BUILDPLATFORM

RUN dpkg --print-architecture > /tmp/arch.txt && cat /tmp/arch.txt

# gitleaks v8.30.1 — publishes arm64 + amd64 prebuilt binaries
RUN ARCH=$(dpkg --print-architecture) \
    && echo "Installing for ${ARCH}" \
    && ARCH2=$(echo $ARCH | sed 's/amd64/x64/') \
    && echo "Installing for ${ARCH2}" \
    && curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_${ARCH2}.tar.gz" \
    | tar -xz -C /usr/local/bin gitleaks

# gosec v2.24.7 — publishes arm64 + amd64 prebuilt binaries
RUN ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://github.com/securego/gosec/releases/download/v2.24.7/gosec_2.24.7_linux_${ARCH}.tar.gz" \
    | tar -xz -C /usr/local/bin gosec

# osv-scanner v2.3.5 — publishes arm64 + amd64 prebuilt binaries
# Note: osv-scanner uses uname-style arch names (arm64, amd64) not Debian-style
RUN ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://github.com/google/osv-scanner/releases/download/v2.3.5/osv-scanner_linux_${ARCH}" \
    -o /usr/local/bin/osv-scanner \
    && chmod +x /usr/local/bin/osv-scanner

# govulncheck — no prebuilt binary, use go install with module cache mount
# to avoid redownloading on every build
RUN --mount=type=cache,target=/root/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go install golang.org/x/vuln/cmd/govulncheck@latest

# go-licenses — no prebuilt binary, use go install with module cache mount
RUN --mount=type=cache,target=/root/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go install github.com/google/go-licenses@latest

# ---------------------------------------------------------------------------
# Stage 3: Final CI builder image
# ---------------------------------------------------------------------------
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

# Enable pnpm via Corepack (ships with node:22, no npm install needed).
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate

ARG TARGETARCH

# Install Go 1.26.4
ENV GO_VERSION=1.26.4
ENV GOPATH=/go
ENV PATH=$PATH:/usr/local/go/bin:$GOPATH/bin
RUN if [ "$TARGETARCH" = "arm64" ]; then GO_ARCH="arm64"; else GO_ARCH="amd64"; fi \
    && curl -fsSL -O https://go.dev/dl/go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && tar -C /usr/local -xzf go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && rm go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && mkdir -p $GOPATH/bin $GOPATH/src $GOPATH/pkg

# Install global nx and license-checker to avoid runtime network downloads (pnpm dlx / npx)
RUN npm install -g nx@20.8.4 license-checker@25.0.1

# Copy cross-compiled build tools
COPY --from=go-builder /go/bin/* $GOPATH/bin/

# Copy prebuilt security binaries from security-builder
COPY --from=security-builder /usr/local/bin/gitleaks /usr/local/bin/gitleaks
COPY --from=security-builder /usr/local/bin/gosec /usr/local/bin/gosec
COPY --from=security-builder /usr/local/bin/osv-scanner /usr/local/bin/osv-scanner
COPY --from=security-builder /go/bin/govulncheck $GOPATH/bin/govulncheck
COPY --from=security-builder /go/bin/go-licenses $GOPATH/bin/go-licenses

# ---------------------------------------------------------------------------
# Seed the Go module cache so jobs do not download modules at runtime
# ---------------------------------------------------------------------------
COPY go.work go.work.sum* /tmp/go-seed/
COPY libs/core/go.mod libs/core/go.sum* /tmp/go-seed/libs/core/
COPY apps/cli/go.mod apps/cli/go.sum* /tmp/go-seed/apps/cli/
COPY apps/desktop/go.mod apps/desktop/go.sum* /tmp/go-seed/apps/desktop/
RUN cd /tmp/go-seed \
    && go mod download all || true \
    && rm -rf /tmp/go-seed

# ---------------------------------------------------------------------------
# Seed the pnpm content-addressable store with every package in the lockfile so
# `pnpm install --frozen-lockfile --prefer-offline` in CI only has to link
# files instead of restoring a ~50k-file cache from object storage.
# Kept as the LAST layer so lockfile bumps only rebuild this layer.
# Build context is the repo root (see tools/Dockerfile.dockerignore).
# ---------------------------------------------------------------------------
ENV PNPM_STORE_DIR=/pnpm-store
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc .pnpmrc /tmp/pnpm-seed/
RUN cd /tmp/pnpm-seed \
    && pnpm fetch --store-dir "$PNPM_STORE_DIR" \
    && rm -rf /tmp/pnpm-seed
