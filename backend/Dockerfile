FROM node:22-alpine AS base
WORKDIR /app

# Development image (used by docker-compose.yml)
FROM base AS dev
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 5001
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["npm", "run", "dev"]

# Hardened production image (used by docker-compose.prod.yml)
FROM base AS prod
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY prisma ./prisma
COPY prisma.config.js ./
COPY src ./src
COPY docker-entrypoint.sh ./
RUN chmod +x ./docker-entrypoint.sh \
    && chown -R node:node /app
USER node
EXPOSE 5001
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/index.js"]
