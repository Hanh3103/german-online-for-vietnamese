FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
COPY packages/api-contracts/package.json packages/api-contracts/package.json
RUN npm ci --workspace backend --include-workspace-root=false

COPY backend backend
COPY packages/api-contracts packages/api-contracts
RUN npm run build --workspace backend

FROM node:22-alpine AS runtime
WORKDIR /app/backend
ENV NODE_ENV=production

COPY package.json package-lock.json /app/
COPY frontend/package.json /app/frontend/package.json
COPY backend/package.json /app/backend/package.json
COPY packages/api-contracts/package.json /app/packages/api-contracts/package.json
RUN npm ci --omit=dev --workspace backend --include-workspace-root=false
COPY --from=build /app/backend/dist /app/backend/dist

EXPOSE 8080
CMD ["node", "dist/backend/server/index.js"]
