# Test runner image: Ubuntu 26.04 + Node.js 26 + full Chromium + project dependencies + our code.
# Layers go from rarely to often changed, so a normal commit rebuilds only the last layer.
# No secrets here: they are passed only at `docker run`.
# Ubuntu 26.04 LTS (resolute), pinned exactly: the dated tag names the Ubuntu build, the digest guarantees it
# (a tag can be moved, a digest can't). Dependabot proposes both when Ubuntu publishes a new build.
FROM ubuntu:resolute-20261123@sha256:a8417def3fc37c2d8cf513fe69ef871d415a45a27847779fae461c5047710edd

LABEL org.opencontainers.image.source=https://github.com/zlaman/playwright-e2e-framework

# 1. Node.js from the official binaries, checked against the published checksum (Node needs libatomic1)
ARG NODE_VERSION=26.15.0
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl xz-utils libatomic1 \
  && curl -fsSLO "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
  && curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt" \
    | grep " node-v${NODE_VERSION}-linux-x64.tar.xz\$" | sha256sum -c - \
  && tar -xJf "node-v${NODE_VERSION}-linux-x64.tar.xz" -C /usr/local --strip-components=1 --no-same-owner \
  && rm "node-v${NODE_VERSION}-linux-x64.tar.xz" \
  && rm -rf /var/lib/apt/lists/*

# 2. Full Chromium and the system libraries it needs.
# PLAYWRIGHT_VERSION must match @playwright/test in package.json (checked in step 3).
ARG PLAYWRIGHT_VERSION=1.66.0
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx --yes "playwright@${PLAYWRIGHT_VERSION}" install --with-deps --no-shell chromium \
  && rm -rf /var/lib/apt/lists/* /root/.npm

# 3. Project dependencies, exactly as in package-lock.json
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
RUN test "$(npx playwright --version)" = "Version ${PLAYWRIGHT_VERSION}" \
  || { echo "PLAYWRIGHT_VERSION in the Dockerfile must match @playwright/test in package.json"; exit 1; }

# 4. Our code: changes on almost every commit
COPY . .
ENV CI=true
CMD ["npx", "playwright", "test"]
