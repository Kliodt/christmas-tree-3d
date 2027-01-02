FROM node:24-alpine

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY index.html ./
COPY src/ ./src/
COPY resources/ ./resources/

USER node
EXPOSE 5192
CMD ["node", "src/server.js"]
