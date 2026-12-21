# TecPrendimientoCompose

Stack completo del proyecto TecPrendimiento: landing page, dashboard, API y base
de datos, orquestado con Docker Compose y publicado detrás de Traefik.

## Arquitectura

| Servicio | Carpeta | Tecnología | Dominio (producción) |
|---|---|---|---|
| `landing` | `tecprendimiento/` | Angular 17 + Nginx | `tecprendimiento.com` |
| `dashboard` | `dashboard/` | Angular 17 + Nginx | `web.tecprendimiento.com` |
| `tecprendimiento-api` | `tecprendimientoAPI/` | Node 20 + Express + Prisma | `api.tecprendimiento.com` |
| `tecprendimiento-db` | — | MySQL 8.0 | interno (`tecprendimiento-db:3306`) |
| `traefik` | — | Traefik v2.7 (TLS con Let's Encrypt) | — |

Flujo: Traefik recibe 80/443 y enruta por host a cada contenedor. La API habla con
MySQL por la red interna de Docker y sirve las imágenes subidas desde
`data/uploads` (mapeado a `/app/src/uploads`).

## Requisitos

- Docker y Docker Compose (para levantar el stack).
- Node.js 20 (solo para compilar los frontends en local).
- Git (para versionar).

## Variables de entorno

Hay dos plantillas; ninguna se versiona con valores reales.

### 1. Raíz (`.env`)

La usa `docker-compose.yml` para inicializar MySQL. Plantilla: `.env.example`.

| Variable | Descripción |
|---|---|
| `MYSQL_ROOT_PASSWORD` | Contraseña del usuario `root` de MySQL |
| `MYSQL_DATABASE` | Base de datos que se crea al iniciar |
| `MYSQL_USER` | Usuario que usa la API |
| `MYSQL_PASSWORD` | Contraseña de ese usuario |

### 2. API (`tecprendimientoAPI/.env`)

La lee la API con `dotenv`. Plantilla: `tecprendimientoAPI/.env.example`.

| Variable | Descripción |
|---|---|
| `PORT` | Puerto de Express (en Compose debe ser `3000`) |
| `KEYSECRET` | Secreto para firmar/verificar los JWT |
| `DATABASE_URL` | Cadena de conexión de Prisma a MySQL (mismo usuario/clave/base que la raíz) |
| `PUBLIC_API_URL` | URL pública del API para construir la ruta de las fotos (`https://api.tecprendimiento.com`). Sin ella se usa `http://localhost:3000` |
| `MIGRATION_MODE` | `auto` (por defecto), `strict` o `skip`; controla las migraciones al arrancar |

> El `.env` del API **no se copia dentro de la imagen** (está en
> `.dockerignore`). `docker-compose.yml` lo inyecta al arrancar el contenedor
> con `env_file` y redefine `DATABASE_URL` para apuntar al servicio
> `tecprendimiento-db`. Así los secretos quedan fuera de la imagen y el mismo
> archivo sigue sirviendo para ejecutar la API con Node en local.
>
> Cambiar `KEYSECRET`, `DATABASE_URL`, `PUBLIC_API_URL` o `MIGRATION_MODE` no
> requiere reconstruir la imagen: se aplican al reiniciar el contenedor.

## Puesta en marcha

```bash
# 1. Crear los archivos de entorno
cp .env.example .env
cp tecprendimientoAPI/.env.example tecprendimientoAPI/.env
# ...y editar los valores

# 2. Construir y levantar
docker compose up -d --build

# 3. Ver logs
docker compose logs -f tecprendimiento-api
```

En un VPS con los DNS apuntando al servidor, Traefik emite los certificados
Let's Encrypt automáticamente. El correo usado para ACME está en
`docker-compose.yml`.

## Ejecución local sin Docker

También se puede correr todo con Node y un MySQL 8 local:

```bash
# 1. Crear tecprendimientoAPI/.env a partir de .env.example y ajustar DATABASE_URL
#    (por ejemplo: mysql://usuario:clave@127.0.0.1:3306/tecprendimiento)

# 2. Crear el esquema
cd tecprendimientoAPI
npx prisma migrate deploy

# 3. Arrancar la API (puerto 3000)
npm start

# 4. Arrancar los frontends en otra terminal
cd dashboard      && npm start                 # http://localhost:4200
cd tecprendimiento && npm start -- --port 4300 # http://localhost:4300
```

`ng serve` usa `src/environments/environment.ts`, que apunta a
`http://localhost:3000/`, así que el dashboard habla con el API local sin tocar
código. La landing no consume la API.

La tabla `Administrators` queda vacía después de migrar. Para crear el primer
usuario hay que insertar la contraseña ya hasheada con `bcrypt`:

```js
// Guardar como tecprendimientoAPI/seed-admin.js y ejecutar con `node seed-admin.js`
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

(async () => {
  const prisma = new PrismaClient();
  const hash = await bcrypt.hash("Admin1234", 10);
  await prisma.administrators.create({
    data: { email: "admin@local.dev", password: hash },
  });
  await prisma.$disconnect();
})();
```

## Base de datos y migraciones

- Las migraciones de Prisma están en `tecprendimientoAPI/prisma/migrations`.
- El contenedor del API arranca con `node start.js`, que antes de cargar
  Express ejecuta `prisma migrate deploy` para mantener el esquema al día.
- Si MySQL todavía no está listo, la API falla y se reinicia sola
  (`restart: always`) hasta que la migración se aplica.

`MIGRATION_MODE` (en `tecprendimientoAPI/.env`) controla ese comportamiento:

| Valor | Comportamiento |
|---|---|
| `auto` (por defecto) | Migra si existe historial de Prisma (`_prisma_migrations`) o si la base está vacía. Si encuentra tablas sin historial, avisa y arranca sin migrar. |
| `strict` | Siempre ejecuta `prisma migrate deploy`; si falla, la API no arranca. |
| `skip` | No ejecuta migraciones. |

El modo `auto` evita que la API entre en bucle de reinicio cuando la base de
producción ya tenía un esquema creado con `prisma db push` o importado desde un
dump SQL. En ese caso, para regularizar el historial hay que marcar la línea
base de cada migración ya aplicada:

```bash
npx prisma migrate resolve --applied 20240829022342_init
# ...y así con cada migración que ya esté reflejada en el esquema
```

Para cambios de esquema en desarrollo: `npx prisma migrate dev --name <nombre>`
y luego versionar la carpeta generada en `prisma/migrations`.

## Frontends (Angular)

Los `Dockerfile` de `landing` y `dashboard` **compilan** la aplicación dentro de la
imagen (etapa `node:20-alpine`) y sirven el resultado con Nginx. Ya no hace falta
generar ni versionar `dist/`: cada `docker compose build` produce el bundle
actualizado a partir del código fuente.

```bash
docker compose up -d --build
```

Cada frontend incluye su propio `nginx.conf` con `try_files ... /index.html`,
necesario para que las rutas de Angular (`/cards`, `/card/<userName>`) funcionen
al entrar directo o al recargar la página.

Para desarrollo local se sigue usando `ng serve` (ver *Ejecución local sin
Docker*); el `dist/` generado localmente está ignorado por git.

### URLs de la API

La URL del backend se define en los archivos de entorno de Angular:

- `dashboard/src/environments/environment.ts` → `http://localhost:3000/` (`ng serve`)
- `dashboard/src/environments/environment.production.ts` → `https://api.tecprendimiento.com/` (build de producción)

`angular.json` reemplaza el primero por el segundo al compilar en producción
(`fileReplacements`), así que el dashboard que se sirve desde Nginx apunta al
dominio real sin editar servicios.

## Gestión de tarjetas

El campo `idCard` de un cliente es una clave foránea a `card.cardId`, por lo que
la tarjeta debe existir antes de asignarla. En el dashboard, la sección
**Tarjetas** (`/cards`) lista las tarjetas y permite crear, editar y eliminar:

- `GET /listCards`: lista las tarjetas disponibles.
- `GET /listCards/:id`: devuelve una tarjeta o `404` si no existe.
- `POST /newCard`: crea una tarjeta. Requiere el token de administrador
  (`authorization`) y devuelve `201` con la tarjeta creada; `400` si faltan
  campos y `500` si falla la base de datos.
- `PATCH /updateCard/:id`: actualiza los estilos de una tarjeta. Requiere token
  y los diez campos (`400` si faltan, `404` si la tarjeta no existe).
- `DELETE /deleteCard/:id`: elimina una tarjeta. Requiere token; `404` si no
  existe. Los clientes que la tenían asignada quedan con `idCard` en `NULL`
  (`ON DELETE SET NULL`), así que su enlace muestra el aviso de "sin tarjeta"
  hasta que se les asigne otra.

El botón con el lápiz abre un modal con los diez campos precargados y una vista
previa de los colores y la forma del avatar; el botón de la papelera pide
confirmación antes de eliminar. Ambos refrescan la tabla al terminar.

El formulario de clientes muestra esas tarjetas en un `select`; al elegir
*Sin tarjeta* el campo se guarda como `NULL`. Los campos opcionales vacíos
también se guardan como `NULL` para no chocar con restricciones `UNIQUE` como
la de `userName`.

El botón de enlace de la tabla de clientes abre la tarjeta en el **mismo origen**
(`/card/<userName>`), no en un dominio fijo. Si el cliente no tiene `userName`
o no tiene `idCard`, la página muestra un aviso en lugar de quedarse en blanco.

### Errores del API

`POST /newClient` responde con códigos HTTP reales: `201` al crear, `400` si
falta la foto, `409` si el nombre completo o el `userName` ya existen y `500`
ante otros fallos. Los errores mantienen la forma
`{ title, message, status }`, así que el dashboard muestra el mensaje del
backend; el detalle técnico queda en el log del servidor. Si el registro se crea
pero la imagen no se puede guardar, la API elimina el registro para no dejarlo
apuntando a un archivo inexistente.

`POST /authentication` exige que el usuario sea un correo electrónico: devuelve
`400` con un mensaje claro si el formato no es válido y `401` si las
credenciales no coinciden. El dashboard valida el campo con `Validators.email`
antes de enviar, muestra el error debajo del campo y luego el mensaje del
backend; ya no aparece "undefined" en la alerta.

## Notas

- La imagen del API usa `node:20-alpine` en dos etapas: la primera compila
  `bcrypt`, instala dependencias de producción y genera Prisma Client; la final
  solo lleva `node_modules`, el esquema y el código, con `openssl` para Prisma.
- `data/` (base de datos y uploads) y `letsencrypt/` no se versionan; se crean
  al levantar el stack. Haz copia de seguridad de `data/` antes de recrear el
  contenedor de MySQL.
- MySQL publica el puerto `3306` al host y Traefik corre con
  `--api.insecure=true`. En producción conviene cerrar el puerto de MySQL y
  desactivar el dashboard inseguro de Traefik.
- La API sirve los archivos estáticos con rutas relativas a `__dirname`, así que
  funciona igual dentro del contenedor (`/app/src/uploads`) y en local
  (`tecprendimientoAPI/src/uploads`).

## Documentación relacionada

- [BACKUPS.md](BACKUPS.md): cómo se respaldan la base de datos y las fotos, en
  el VPS y en local, y cómo restaurarlas.
- [DEPLOY.md](DEPLOY.md): despliegue de la versión nueva sin duplicar el stack.
