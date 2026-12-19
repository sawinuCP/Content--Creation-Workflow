FROM node:22-bookworm-slim

ENV CI=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fonts-liberation \
    ffmpeg \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libatspi2.0-0 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libexpat1 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libx11-xcb1 \
    libxcb-dri3-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    xdg-utils \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
# Build context is the repository root so the kit source can be baked in.
COPY containers/remotion-renderer/package.json ./package.json
RUN npm install --no-audit --no-fund
# Browser installation depends on the pinned renderer package, not on the
# episode kit. Cache it before copying frequently edited composition files.
RUN node -e "import('@remotion/renderer').then(({ensureBrowser}) => ensureBrowser()).then(() => console.log('remotion browser ready'))"
COPY containers/remotion-renderer/tsconfig.json ./
COPY containers/remotion-renderer/src ./src
COPY packages/composition-templates/src/kit ./src/kit
ARG KIT_SHA256
LABEL org.content-workflow.kit-sha256=$KIT_SHA256
RUN npm run build
ENV NODE_ENV=production
ENTRYPOINT ["node", "dist/render.js"]
