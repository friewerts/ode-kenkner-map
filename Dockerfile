# The server together with the built website.
# /data has to be a volume, because it contains the database.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY server ./server
COPY shared ./shared
USER node
EXPOSE 3000
# Never through a proxy that is meant for outgoing requests.
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD wget -Y off -qO- "http://127.0.0.1:$PORT/api/health" || exit 1
CMD ["node", "server/main.ts"]
