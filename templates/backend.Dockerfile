# Copiar a apps/backend/Dockerfile en la Fase 0 y ajustar a la estructura real (contexto = raíz del monorepo).
# Node 26 LTS (igual que .nvmrc). Node ≥ 25 ya no incluye corepack: pnpm se instala con npm,
# en la versión del campo "packageManager" del package.json raíz (mantén PNPM_VERSION igual).
ARG PNPM_VERSION=12.23.0

FROM node:26-alpine AS build
ARG PNPM_VERSION
RUN npm install -g pnpm@${PNPM_VERSION}
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter backend build

FROM node:26-alpine
ARG PNPM_VERSION
RUN npm install -g pnpm@${PNPM_VERSION}
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=build /repo /repo
USER node
EXPOSE 3000
CMD ["node", "apps/backend/dist/main.js"]
# TODO (Fase 0/2): optimizar con `pnpm deploy`/turbo prune, y verificar que packages/core y contracts (TS directo) se compilan para producción.
