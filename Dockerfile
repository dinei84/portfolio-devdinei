# Site em produção. Nenhum segredo entra aqui: tudo vem do ambiente quando o contêiner sobe.
FROM node:24-alpine AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
# Usados por scripts/admin.mjs: migrar o banco e criar a senha.
COPY scripts/admin.mjs ./scripts/admin.mjs
COPY db ./db
COPY src/server/auth/passwords.ts ./src/server/auth/passwords.ts
USER node
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
