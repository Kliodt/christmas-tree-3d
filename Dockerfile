FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY resources/models/pine_tree.glb ./resources/models/
COPY src/build-model.js ./src/
COPY index.html ./
RUN npm run build

FROM node:24-alpine

WORKDIR /app
COPY --from=build /app/node_modules/three ./node_modules/three
COPY --from=build /app/dist/ ./
COPY resources/*.png resources/*.svg resources/*.json ./resources/
COPY src/ ./src/

USER node
EXPOSE 5192
CMD ["node", "src/server.js"]
