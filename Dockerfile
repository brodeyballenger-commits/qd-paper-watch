FROM node:22-alpine

WORKDIR /app

COPY package.json server.mjs ./
COPY src ./src
COPY docs ./docs
COPY scripts ./scripts

RUN mkdir -p /app/.cache && chown -R node:node /app
USER node

ENV HOST=0.0.0.0
ENV PORT=8080
ENV AUTO_UPDATE_HOURS=24
ENV UPDATE_DAYS=14

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "server.mjs"]
