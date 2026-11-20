# Etapa 1: dependencias (compila bcrypt y genera Prisma Client)
FROM node:20-alpine AS deps

WORKDIR /app

# openssl: lo necesita el motor de Prisma.
# python3/make/g++: bcrypt se compila desde fuente en Alpine (musl).
RUN apk add --no-cache openssl python3 make g++

# Solo se usa para "prisma generate"; no queda en la imagen final.
ENV DATABASE_URL="mysql://build:build@localhost:3306/build"

COPY package*.json ./

# npm ci respeta el package-lock.json y falla si las versiones no coinciden
RUN npm ci --omit=dev --no-audit --no-fund

COPY prisma ./prisma
RUN npx prisma generate

# Etapa 2: imagen final
FROM node:20-alpine

WORKDIR /app

# Prisma necesita openssl en tiempo de ejecución
RUN apk add --no-cache openssl

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/prisma ./prisma
COPY . .

EXPOSE 3000

CMD ["node", "start.js"]
