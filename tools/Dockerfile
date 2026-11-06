# Global build args — must be declared before the first FROM.
# Redeclare with bare ARG (no value) inside any stage that needs them.
ARG BUILDPLATFORM_ARCH=linux/amd64

# ---------------------------------------------------------------------------
# Stage 1: Cross-compile build tools for the target platform
# ---------------------------------------------------------------------------
FROM --platform=$BUILDPLATFORM golang:1.26.4-bookworm AS go-builder

ARG TARGETARCH

ENV CGO_ENABLED=0
ENV GOOS=linux
ENV GOARCH=$TARGETARCH
ENV GOPROXY=https://proxy.golang.org|direct

# Build tools with retries for network resilience
RUN for i in 1 2 3 4 5; do go install github.com/wailsapp/wails/v2/cmd/wails@v2.13.0 && break || sleep 5; done
RUN for i in 1 2 3 4 5; do go install github.com/josephspurrier/goversioninfo/cmd/goversioninfo@latest && break || sleep 5; done

# ---------------------------------------------------------------------------
# Stage 2: Security tools — always built natively on the CI runner platform.
# Using $BUILDPLATFORM means these compile natively (no cross-compilation),
# so binaries land in /go/bin rather than /go/linux_<arch>/.
# Tools with prebuilt binaries use curl to avoid compile time entirely.
# Tools without prebuilt binaries use go install with module cache mounts.
# ---------------------------------------------------------------------------
FROM --platform=$BUILDPLATFORM golang:1.26.4-bookworm AS security-builder

ENV GOPROXY=https://proxy.golang.org|direct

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
RUN ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://github.com/google/osv-scanner/releases/download/v2.3.5/osv-scanner_linux_${ARCH}" \
    -o /usr/local/bin/osv-scanner \
    && chmod +x /usr/local/bin/osv-scanner

# govulncheck — no prebuilt binary, use go install with module cache mount and retry loop
RUN --mount=type=cache,target=/root/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    for i in 1 2 3 4 5; do go install golang.org/x/vuln/cmd/govulncheck@latest && break || sleep 5; done

# go-licenses — no prebuilt binary, use go install with module cache mount and retry loop
RUN --mount=type=cache,target=/root/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    for i in 1 2 3 4 5; do go install github.com/google/go-licenses@latest && break || sleep 5; done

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

# Install the workspace's Go version so CI jobs don't download toolchains at runtime.
ENV GO_VERSION=1.26.4
ENV GOPATH=/go
ENV GOCACHE=/go/cache
ENV PATH=$PATH:/usr/local/go/bin:$GOPATH/bin
ENV GOPROXY=https://proxy.golang.org|direct
RUN if [ "$TARGETARCH" = "arm64" ]; then GO_ARCH="arm64"; else GO_ARCH="amd64"; fi \
    && curl --retry 5 --retry-all-errors --retry-delay 2 -fsSLO https://go.dev/dl/go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && tar -C /usr/local -xzf go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && rm go${GO_VERSION}.linux-${GO_ARCH}.tar.gz \
    && mkdir -p $GOPATH/bin $GOPATH/src $GOPATH/pkg /go/cache \
    && chmod -R 777 /go

# Install global nx and license-checker
RUN npm install -g nx@20.8.4 license-checker@25.0.1

# Install prebuilt CLI binaries (glab, nfpm, gotestsum)
RUN ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://gitlab.com/gitlab-org/cli/-/releases/v1.54.0/downloads/glab_1.54.0_linux_${ARCH}.tar.gz" \
    | tar -xz -C /usr/local/bin --strip-components=1 bin/glab

RUN ARCH=$(dpkg --print-architecture) \
    && ARCH2=$(echo $ARCH | sed 's/amd64/x86_64/') \
    && curl -fsSL "https://github.com/goreleaser/nfpm/releases/download/v2.41.3/nfpm_2.41.3_Linux_${ARCH2}.tar.gz" \
    | tar -xz -C /usr/local/bin nfpm

RUN ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://github.com/gotestyourself/gotestsum/releases/download/v1.12.0/gotestsum_1.12.0_linux_${ARCH}.tar.gz" \
    | tar -xz -C /usr/local/bin gotestsum

# Copy cross-compiled build tools from go-builder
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
# Pre-install frontend workspace node_modules and pre-warm Go build cache
# ---------------------------------------------------------------------------
ENV PNPM_STORE_DIR=/pnpm-store
WORKDIR /opt/pnpm-seed
COPY . ./
RUN pnpm install --frozen-lockfile \
    && rm -rf /pnpm-store /root/.local/share/pnpm /root/.cache
RUN mkdir -p /go/cache apps/desktop/frontend/dist \
    && touch apps/desktop/frontend/dist/index.html \
    && (go build ./libs/core/... ./apps/cli/... ./apps/desktop/... || true) \
    && (GOOS=windows GOARCH=amd64 go build ./libs/core/... ./apps/cli/... ./apps/desktop/... || true) \
    && chmod -R 777 /go/cache /go/pkg
WORKDIR /
