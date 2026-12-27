FROM node:24-slim AS base
RUN npm install -g pnpm@12.23.0
WORKDIR /app
COPY package.json pnpm-lock.yaml ./

FROM base AS build
# First, so that every step carries it: deploy/deploy.sh finds this stage by its label to remove it.
LABEL dring.stage=build
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm exec next build

FROM base
# Codex needs the root certificates to reach OpenAI.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN pnpm install --frozen-lockfile --prod --ignore-scripts
COPY --from=build --chown=node:node /app/.next ./.next
COPY public ./public
RUN mkdir -p /data && chown node:node /data
USER node
# /data: the calls, and the ChatGPT sign-in of Codex, which renews itself.
ENV NODE_ENV=production DRING_DATA_DIR=/data CODEX_HOME=/data/codex PATH=/app/node_modules/.bin:$PATH
EXPOSE 3000
CMD ["next", "start", "-H", "0.0.0.0", "-p", "3000"]
