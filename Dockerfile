FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY resources/ ./resources/
COPY src/ ./src/
COPY index.html ./
RUN npm run build

FROM node:24-alpine

WORKDIR /app
COPY --from=build /app/dist/ ./
COPY src/server.js ./src/

USER node
EXPOSE 5192
CMD ["node", "src/server.js"]
