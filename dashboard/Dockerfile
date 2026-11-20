# Etapa 1: compilar la aplicacion Angular dentro de la imagen
FROM node:20-alpine AS build

WORKDIR /usr/src/app

# Evita que Angular CLI intente enviar telemetria durante el build
ENV NG_CLI_ANALYTICS=false

COPY package*.json ./

# npm ci respeta el package-lock.json y falla si las versiones no coinciden
RUN npm ci --no-audit --no-fund

COPY . .

# angular.json usa la configuracion "production" por defecto
RUN npm run build

# Etapa 2: servir la aplicacion con Nginx
FROM nginx:stable-alpine

# Fallback a index.html para que funcionen las rutas de Angular (/cards, /card/xxx)
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /usr/src/app/dist/dashboard/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
