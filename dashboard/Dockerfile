# Etapa 1: compilar la aplicacion Angular dentro de la imagen
FROM node:20-alpine AS build

WORKDIR /usr/src/app

# Evita que Angular CLI intente enviar telemetria durante el build
ENV NG_CLI_ANALYTICS=false

# URL del API que queda compilada en el bundle. Por defecto, produccion; se
# puede sobreescribir desde docker build/compose con --build-arg:
#   docker build --build-arg API_URL=https://api-v2.tecprendimiento.com/ .
ARG API_URL=https://api.tecprendimiento.com/

COPY package*.json ./

# npm ci respeta el package-lock.json y falla si las versiones no coinciden
RUN npm ci --no-audit --no-fund

COPY . .

# angular.json usa la configuracion "production" por defecto
RUN sed -i "s|apiUrl: '.*'|apiUrl: '$API_URL'|" src/environments/environment.production.ts \
 && grep "apiUrl" src/environments/environment.production.ts \
 && npm run build

# Etapa 2: servir la aplicacion con Nginx
FROM nginx:stable-alpine

# Fallback a index.html para que funcionen las rutas de Angular (/cards, /card/xxx)
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /usr/src/app/dist/dashboard/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
