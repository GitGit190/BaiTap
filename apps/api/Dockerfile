FROM node:24-bookworm-slim AS build
WORKDIR /colen
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @colen/api
FROM node:24-bookworm-slim
WORKDIR /colen
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace=@colen/api --no-audit --no-fund && mkdir /data && chown node:node /data
COPY --from=build /colen/apps/api/dist apps/api/dist
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data
USER node
EXPOSE 4000
CMD ["node","apps/api/dist/server.js"]
