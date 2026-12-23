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
RUN pnpm nx run web:build --skip-nx-cache

FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
