# Test runner image: Ubuntu 26.04 + Node.js 26 + Chrome for Testing + project dependencies and code.
# Layers go from rarely to often changed, so a normal commit rebuilds only the last layer.
# No secrets here: they are passed only at `docker run`.
# Ubuntu 26.04 LTS (resolute), pinned exactly: the dated tag names the Ubuntu build, the digest guarantees it
# (a tag can be moved, a digest can't). Dependabot proposes both when Ubuntu publishes a new build.
FROM ubuntu:resolute-20261123@sha256:a8417def3fc37c2d8cf513fe69ef871d415a45a27847779fae461c5047710edd

LABEL org.opencontainers.image.source=https://github.com/zlaman/playwright-e2e-framework

# 1. Node.js from NodeSource's apt repository (Ubuntu's own package is Node 22). apt checks the repository's
# signature and picks the build for the image's architecture (amd64 or arm64).
# The signing key itself is checked against a pinned SHA-256, so a replaced key fails the build
# (key fingerprint 6F71F525282841EEDAF851B42F59B5F99B1BE0B4).
ARG NODE_VERSION=26.15.0-1nodesource1
ARG NODESOURCE_KEY_SHA256=b42e0321dabdc24e892115da705cf061167eac12a317f23d329862d0aa0a271d
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && mkdir -p /etc/apt/keyrings \
  && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o /etc/apt/keyrings/nodesource.asc \
  && echo "${NODESOURCE_KEY_SHA256}  /etc/apt/keyrings/nodesource.asc" | sha256sum -c - \
  && echo "deb [signed-by=/etc/apt/keyrings/nodesource.asc] https://deb.nodesource.com/node_26.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends "nodejs=${NODE_VERSION}" \
  && rm -rf /var/lib/apt/lists/*

# 2. Chrome for Testing (Playwright's name for it: chromium) and the system libraries it needs.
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

# 4. Project code: changes on almost every commit
COPY . .
ENV CI=true
CMD ["npx", "playwright", "test"]
