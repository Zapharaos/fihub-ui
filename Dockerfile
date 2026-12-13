# Angular SSR image: build stage (npm ci + ng build), then a slim Node runtime with only dist/ and prod deps.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# No URL baked in: the API URL is read at startup (API_URL env var, default = same origin as the UI)
RUN npm run build

FROM node:22-alpine AS production
# API_URL: optional, only when the API is on another origin than the UI (e.g. https://api.example.com)
# API_PROXY_TARGET: optional, forwards /api to the backend (e.g. http://fihub:8080) so one port serves everything
ENV NODE_ENV=production PORT=4000 API_URL= API_PROXY_TARGET=
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/" || exit 1
CMD ["node", "dist/fihub-ui/server/server.mjs"]
