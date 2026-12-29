# One image with the backend and the three websites. See deploy/GO-ONLINE.md.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package-lock.json frontend/
COPY admin-frontend/package.json admin-frontend/package-lock.json admin-frontend/
COPY superadmin-frontend/package.json superadmin-frontend/package-lock.json superadmin-frontend/
RUN npm ci --no-audit --no-fund \
  && npm ci --prefix frontend --no-audit --no-fund \
  && npm ci --prefix admin-frontend --no-audit --no-fund \
  && npm ci --prefix superadmin-frontend --no-audit --no-fund
COPY . .
# The sites call the backend on the address they are opened on.
RUN npm run build \
  && VITE_API_BASE_URL=/api npm run build --prefix frontend \
  && VITE_API_BASE_URL=/api npm run build --prefix admin-frontend \
  && VITE_API_BASE_URL=/api npm run build --prefix superadmin-frontend \
  && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8888 SERVE_SITES=true
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY --from=build /app/frontend/dist frontend/dist
COPY --from=build /app/admin-frontend/dist admin-frontend/dist
COPY --from=build /app/superadmin-frontend/dist superadmin-frontend/dist
USER node
EXPOSE 8888
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Prepares the database, then becomes the server, so it can stop cleanly.
CMD ["sh", "-c", "node dist/database/prepare-online.js && exec node dist/main.js"]
