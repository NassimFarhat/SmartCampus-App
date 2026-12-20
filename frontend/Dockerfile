# Front Next.js (port 3000). Le navigateur appelle /api/... ; Next.js relaie vers le backend (BACKEND_URL, fixé au build).
FROM node:22-alpine AS build
WORKDIR /app
ARG BACKEND_URL=http://backend:3001
ENV BACKEND_URL=${BACKEND_URL} NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build   # dépendances de dev gardées : next start relit next.config.ts (TypeScript)

FROM node:22-alpine
ARG BACKEND_URL=http://backend:3001
ENV NODE_ENV=production BACKEND_URL=${BACKEND_URL} NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/.next .next
COPY --from=build /app/package.json /app/next.config.ts ./
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]
