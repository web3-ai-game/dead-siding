FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY web web
COPY server server
# 這兩個資料夾是 ES module，Node 要看到 package.json 這行才會照 module 讀
RUN node server/build.mjs && echo '{"type":"module"}' > package.json

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist dist
COPY --from=build /app/dist.json dist.json
COPY --from=build /app/package.json package.json
COPY server server
COPY web/js/sim/profile.js web/js/sim/profile.js
COPY web/data/feel.json web/data/feel.json
USER node
CMD ["node", "server/server.mjs"]
