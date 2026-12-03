FROM node:22-alpine AS builder
WORKDIR /app

# Copy workspace manifests
COPY package.json ./
COPY shared/package.json shared/tsconfig.json ./shared/
COPY server/package.json server/tsconfig.json ./server/
COPY client/package.json client/tsconfig.json client/vite.config.ts client/tailwind.config.js client/postcss.config.js client/index.html ./client/

# Install dependencies for shared, server, and client
RUN npm install --workspace=shared --workspace=server --workspace=client

# Copy source code
COPY shared/src ./shared/src
COPY server/src ./server/src
COPY client/scripts ./client/scripts
COPY client/src ./client/src

# Build shared, server, and web client
RUN npm --workspace=shared run build \
  && npm --workspace=server run build \
  && npm --workspace=client run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/server/package.json ./server/
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 8080
CMD ["node", "server/dist/index.js"]
