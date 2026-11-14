/**
 * Punto de entrada de la API en producción.
 *
 * Antes de arrancar Express aplica las migraciones de Prisma. El modo se
 * controla con la variable MIGRATION_MODE (ver tecprendimientoAPI/.env.example):
 *
 *   auto   (por defecto) migra si existe historial de Prisma o si la base está
 *          vacía. Si encuentra tablas sin historial (_prisma_migrations), avisa
 *          y arranca sin migrar para no romper un esquema creado con
 *          `prisma db push` o importado desde un dump SQL.
 *   strict siempre ejecuta `prisma migrate deploy` y falla si no puede.
 *   skip   no ejecuta migraciones.
 */
require("dotenv").config();

const path = require("path");
const { execFileSync } = require("child_process");
const { PrismaClient } = require("@prisma/client");

const MODES = ["auto", "strict", "skip"];
const SCHEMA_PATH = path.join(__dirname, "prisma", "schema.prisma");

function log(message) {
  console.log(`[startup] ${message}`);
}

function runMigrations() {
  log("Aplicando migraciones: prisma migrate deploy");
  execFileSync(
    process.execPath,
    [require.resolve("prisma"), "migrate", "deploy", "--schema", SCHEMA_PATH],
    { stdio: "inherit", env: process.env }
  );
}

async function getSchemaState() {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRawUnsafe(
      "SELECT table_name AS name FROM information_schema.tables " +
        "WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'"
    );
    const tables = rows.map((row) => row.name);
    const hasHistoryTable = tables.includes("_prisma_migrations");

    let appliedMigrations = 0;
    if (hasHistoryTable) {
      const countRows = await prisma.$queryRawUnsafe(
        "SELECT COUNT(*) AS n FROM _prisma_migrations"
      );
      appliedMigrations = Number(countRows[0].n);
    }

    return {
      hasHistoryTable,
      appliedMigrations,
      otherTables: tables.filter((name) => name !== "_prisma_migrations"),
    };
  } finally {
    await prisma.$disconnect();
  }
}

function warnAboutUnmanagedSchema() {
  console.warn(
    [
      "[startup] La base de datos tiene tablas pero no tiene historial de Prisma (_prisma_migrations).",
      "[startup] No se aplicaron migraciones para no romper el esquema existente.",
      "[startup] Para regularizarlo, marca la línea base de cada migración ya aplicada:",
      "[startup]   npx prisma migrate resolve --applied <nombre_de_migracion>",
      "[startup] Después podrás usar MIGRATION_MODE=auto (o strict).",
      "[startup] La API arrancará igualmente; verifica que el esquema coincida con prisma/schema.prisma.",
    ].join("\n")
  );
}

async function main() {
  const mode = (process.env.MIGRATION_MODE || "auto").toLowerCase();

  if (!MODES.includes(mode)) {
    throw new Error(
      `MIGRATION_MODE inválido: "${mode}". Valores permitidos: ${MODES.join(", ")}`
    );
  }

  if (mode === "skip") {
    log("MIGRATION_MODE=skip: no se ejecutan migraciones.");
  } else if (mode === "strict") {
    runMigrations();
  } else {
    const { hasHistoryTable, appliedMigrations, otherTables } = await getSchemaState();

    if ((hasHistoryTable && appliedMigrations > 0) || otherTables.length === 0) {
      runMigrations();
    } else {
      warnAboutUnmanagedSchema();
    }
  }

  require("./app.js");
}

main().catch((error) => {
  console.error("[startup] Error al preparar la base de datos:", error.message || error);
  process.exit(1);
});
