ARG NODE_IMAGE=node:24-alpine@sha256:a0b9bf06e4e6193cf7a0f58816cc935ff8c2a908f81e6f1a95432d679c54fbfd

FROM ${NODE_IMAGE} AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS server-dependencies

WORKDIR /app

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

FROM ${NODE_IMAGE}

ARG APP_VERSION=2.16.0
ARG APP_COMMIT=unknown

# Alpine keeps only the latest patch release of a package, so pinning versions here would break
# rebuilds. A cached layer gets no security updates: rebuild regularly with --no-cache.
RUN apk add --no-cache nginx supervisor \
    && rm -rf /usr/local/lib/node_modules/npm /opt/yarn-v* \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg

RUN addgroup -g 10001 -S app \
    && adduser -u 10001 -S -D -H -G app app \
    && mkdir -p /data && chown 10001:10001 /data

WORKDIR /app

COPY nginx.conf /etc/nginx/http.d/default.conf
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --chown=10001:10001 --from=build /app/dist /usr/share/nginx/html
COPY --chown=10001:10001 --from=server-dependencies /app/server/node_modules ./server/node_modules
COPY --chown=10001:10001 server/src/ ./server/src/
COPY --chown=10001:10001 src/types/ ./src/types/
COPY docker/supervisord.conf /etc/supervisord.conf
COPY docker/start.sh docker/exit-on-fatal.sh /usr/local/lib/infrabinder/

ENV NODE_ENV=production \
    PORT=4000 \
    GATEWAY_BIND_HOST=127.0.0.1 \
    TRUST_PROXY_HOPS=1 \
    STATE_DIR=/data \
    APP_VERSION=${APP_VERSION} \
    APP_COMMIT=${APP_COMMIT}

LABEL org.opencontainers.image.title="InfraBinder" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${APP_COMMIT}"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null && wget -qO- http://127.0.0.1:8080/api/health >/dev/null && wget -qO- http://127.0.0.1:8080/api/ready >/dev/null || exit 1

USER 10001:10001

CMD ["/bin/sh", "/usr/local/lib/infrabinder/start.sh", "/usr/bin/supervisord", "-c", "/etc/supervisord.conf"]
