# Development/production-capable image for the API.
FROM node:22-bookworm-slim
WORKDIR /app

# openssl is required by Prisma/pg tooling; build tools are needed if bcrypt must compile
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
# (postinstall runs `prisma generate`, hence prisma/ is copied first) dev dependencies are kept: the entrypoint runs `prisma migrate deploy` and the optional seed (tsx)
RUN npm ci --include=dev
COPY . .
RUN npx prisma generate && npx tsc -p tsconfig.build.json

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/server.js"]
