FROM node:20-alpine AS base
WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=base /app/package*.json ./
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/src ./src
COPY --from=base /app/migrations ./migrations
COPY --from=base /app/.env.example ./.env.example

RUN addgroup -S nodejs && adduser -S appuser -G nodejs
USER appuser

EXPOSE 3000
CMD ["node", "--import=tsx", "src/server.ts"]
