FROM node:20-alpine AS base

WORKDIR /app

# Install production dependencies first for optimal layer caching
COPY package*.json ./
RUN npm ci --only=production

# Copy application source
COPY . .

# Ensure local fallback uploads directory exists and run as non-root
RUN mkdir -p public/uploads && chown -R node:node /app
USER node

EXPOSE 5555

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:${PORT:-5555}/health || exit 1

CMD ["node", "index.js"]
