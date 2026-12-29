FROM node:22.18-bookworm-slim AS build
WORKDIR /app

# Build-time internal API URL for Nuxt Nitro server proxy rules
ARG NUXT_API_INTERNAL=http://backend:8080
ENV NUXT_API_INTERNAL=$NUXT_API_INTERNAL

COPY package.json package-lock.json .npmrc ./
COPY packages/markdown/package.json packages/markdown/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/admin/package.json apps/admin/package.json
RUN npm ci

COPY packages ./packages
COPY tsconfig.json ./tsconfig.json
COPY apps/web ./apps/web
COPY scripts/lib/env.mjs scripts/run-web-build.mjs ./scripts/

RUN node scripts/run-web-build.mjs

FROM node:22.18-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000
RUN groupadd --system steph && useradd --system --gid steph steph
COPY --from=build --chown=steph:steph /app/apps/web/.output ./.output
USER steph
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
