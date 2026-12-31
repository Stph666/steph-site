# syntax=docker/dockerfile:1
FROM node:22-alpine AS deps
WORKDIR /app
ENV npm_config_registry=https://registry.npmjs.org/
COPY package.json package-lock.json ./
COPY packages/markdown/package.json packages/markdown/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ARG NUXT_API_INTERNAL=http://backend:8080
ENV NUXT_API_INTERNAL=$NUXT_API_INTERNAL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build:markdown && node scripts/run-web-build.mjs

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
COPY --from=build /app/apps/web/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
