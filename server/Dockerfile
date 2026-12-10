# InfraBinder auth + protected Homelab data gateway.
ARG NODE_IMAGE=node:24-alpine@sha256:a0b9bf06e4e6193cf7a0f58816cc935ff8c2a908f81e6f1a95432d679c54fbfd
FROM ${NODE_IMAGE}

WORKDIR /app

RUN addgroup -g 10001 -S app \
    && adduser -u 10001 -S -D -H -G app app

# Install server dependencies (tsx runtime included).
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

# Server source + the shared modules it imports at runtime.
COPY --chown=10001:10001 server/src/ ./server/src/
COPY --chown=10001:10001 src/types/ ./src/types/

WORKDIR /app/server

ENV NODE_ENV=production \
    PORT=4000 \
    GATEWAY_BIND_HOST=0.0.0.0 \
    TRUST_PROXY_HOPS=0 \
    STATE_DIR=/data

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/health >/dev/null || exit 1

USER 10001:10001

CMD ["./node_modules/.bin/tsx", "src/index.ts"]
