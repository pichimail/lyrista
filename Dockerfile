# syntax=docker/dockerfile:1.7
# Lyrista web app (Next.js). Schema is pushed to Postgres on boot.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --package-lock-only --no-audit --no-fund && npm ci --no-audit --no-fund; fi

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL=postgresql://postgres:postgres@db:5432/lyrista
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package-lock.json ./package-lock.json
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build /app ./
EXPOSE 3000
CMD ["sh", "-c", "npx drizzle-kit push --dialect=postgresql --schema=./src/db/schema.ts --url=\"$DATABASE_URL\" && exec npx next start -H 0.0.0.0 -p ${PORT}"]
