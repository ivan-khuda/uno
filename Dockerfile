FROM node:22-alpine

WORKDIR /app

# Copy only runtime files (zero npm dependencies to install)
COPY package.json ./
COPY server ./server
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

USER node

CMD ["node", "server/index.js"]
