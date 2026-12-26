# syntax=docker/dockerfile:1

FROM node:26.15.0-bookworm-slim AS build

RUN npm install --global --allow-scripts=pnpm pnpm@12.31.0
WORKDIR /workspace

COPY app/package.json app/pnpm-lock.yaml app/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY app/ ./
RUN pnpm build

FROM nginxinc/nginx-unprivileged:1.28-alpine

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/dist /usr/share/nginx/html
