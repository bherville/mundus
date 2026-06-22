FROM node:22-bookworm

# Install required system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    git \
    libgtk-3-dev \
    libwebkit2gtk-4.1-dev \
    build-essential \
    pkg-config \
    jq \
    nsis \
    rpm \
    && rm -rf /var/lib/apt/lists/*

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

# Install Wails CLI
RUN go install github.com/wailsapp/wails/v2/cmd/wails@latest

# Install nfpm
RUN go install github.com/goreleaser/nfpm/v2/cmd/nfpm@latest

# Install goversioninfo (Windows exe icon + version info embedding)
RUN go install github.com/josephspurrier/goversioninfo/cmd/goversioninfo@latest
