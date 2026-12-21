/**
 * Normaliza los enlaces personalizados de un cliente.
 *
 * Acepta el valor tal como llega desde el dashboard (texto JSON en multipart o
 * un arreglo en JSON) y devuelve solo enlaces válidos:
 *   - título obligatorio
 *   - descripción opcional
 *   - URL http/https (se agrega https:// si falta el protocolo)
 *   - sin duplicados y con un máximo de MAX_LINKS
 *
 * @param {*} value - Valor recibido en el body.
 * @returns {Array<{title: string, description: string|null, url: string}>|null}
 */
const MAX_LINKS = 15;
const MAX_TITLE = 40;
const MAX_DESCRIPTION = 80;
const MAX_URL = 2048;

function normalizeUrl(value) {
  let text = typeof value === "string" ? value.trim() : "";

  if (!text) {
    return null;
  }

  if (text.length > MAX_URL) {
    return null;
  }

  if (!/^https?:\/\//i.test(text)) {
    text = `https://${text}`;
  }

  try {
    const url = new URL(text);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    return url.toString();
  } catch (error) {
    return null;
  }
}

function parseCustomLinks(value) {
  let raw = value;

  if (typeof raw === "string") {
    if (!raw.trim()) {
      return null;
    }

    try {
      raw = JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  if (!Array.isArray(raw)) {
    return null;
  }

  const seen = new Set();
  const links = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const title = `${item.title ?? ""}`.trim().slice(0, MAX_TITLE);
    const description = `${item.description ?? ""}`
      .trim()
      .slice(0, MAX_DESCRIPTION);
    const url = normalizeUrl(item.url);

    if (!title || !url || seen.has(url)) {
      continue;
    }

    seen.add(url);
    links.push({
      title,
      description: description || null,
      url,
    });

    if (links.length >= MAX_LINKS) {
      break;
    }
  }

  return links.length ? links : null;
}

module.exports = { parseCustomLinks, MAX_LINKS };
