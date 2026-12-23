FROM node:22-alpine AS build
ENV NX_DAEMON=false NX_NO_CLOUD=true
RUN npm install -g pnpm@9.15.9
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/web-e2e/package.json apps/web-e2e/
COPY apps/demo-mcp/package.json apps/demo-mcp/
COPY libs/shared/package.json libs/shared/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm nx run demo-mcp:build --skip-nx-cache

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=4100 HOST=0.0.0.0
WORKDIR /app
COPY --from=build /app/apps/demo-mcp/dist/main.js ./main.js
EXPOSE 4100
USER node
CMD ["node", "main.js"]
