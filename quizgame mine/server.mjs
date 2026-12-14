import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DATABASE_DIR = join(ROOT, "database");
const DATABASE_PATH = resolve(process.env.QUIZ_DB_PATH || join(DATABASE_DIR, "quizgame.sqlite3"));
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);
const MAX_BODY_BYTES = 25 * 1024 * 1024;
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

mkdirSync(dirname(DATABASE_PATH), { recursive: true });

const database = new DatabaseSync(DATABASE_PATH);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = FULL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS game_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS config_revisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS game_sessions (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('test', 'live')),
    config_json TEXT NOT NULL,
    snapshot_json TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(value));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}

function requireRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, `${label} must be a JSON object.`);
  }
  return value;
}

function saveConfig(payload) {
  const serialized = JSON.stringify(requireRecord(payload, "Configuration"));
  const current = database.prepare("SELECT payload FROM game_config WHERE id = 1").get();
  if (current?.payload === serialized) return;

  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare(`
      INSERT INTO game_config (id, payload, updated_at)
      VALUES (1, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = CURRENT_TIMESTAMP
    `).run(serialized);
    database.prepare("INSERT INTO config_revisions (payload) VALUES (?)").run(serialized);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function readGameSession(id) {
  const row = database.prepare(`
    SELECT id, mode, config_json, snapshot_json, status, created_at, updated_at
    FROM game_sessions WHERE id = ?
  `).get(id);
  if (!row) return null;
  return {
    id: row.id,
    mode: row.mode,
    config: JSON.parse(row.config_json),
    snapshot: row.snapshot_json ? JSON.parse(row.snapshot_json) : null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/health") {
    sendJson(response, 200, { status: "ok", database: "sqlite" });
    return;
  }

  if (pathname === "/api/config" && request.method === "GET") {
    const row = database.prepare("SELECT payload, updated_at FROM game_config WHERE id = 1").get();
    sendJson(response, 200, {
      config: row ? JSON.parse(row.payload) : null,
      updatedAt: row?.updated_at || null
    });
    return;
  }

  if (pathname === "/api/config" && request.method === "PUT") {
    const body = await readJsonBody(request);
    saveConfig(body.config);
    sendJson(response, 200, { saved: true });
    return;
  }

  if (pathname === "/api/games" && request.method === "POST") {
    const body = await readJsonBody(request);
    if (body.mode !== "test" && body.mode !== "live") {
      throw new HttpError(400, "Game mode must be test or live.");
    }
    const config = requireRecord(body.config, "Game configuration");
    const id = randomUUID();
    const serialized = JSON.stringify(config);
    database.prepare(`
      INSERT INTO game_sessions (id, mode, config_json)
      VALUES (?, ?, ?)
    `).run(id, body.mode, serialized);
    saveConfig(config);
    sendJson(response, 201, { id, mode: body.mode });
    return;
  }

  const gameMatch = pathname.match(/^\/api\/games\/([0-9a-f-]{36})$/i);
  if (gameMatch && request.method === "GET") {
    const game = readGameSession(gameMatch[1]);
    if (!game) throw new HttpError(404, "Game session not found.");
    sendJson(response, 200, { game });
    return;
  }

  if (gameMatch && request.method === "PUT") {
    const body = await readJsonBody(request);
    const snapshot = body.snapshot === null ? null : requireRecord(body.snapshot, "Game snapshot");
    const serialized = snapshot === null ? null : JSON.stringify(snapshot);
    const status = snapshot?.completed === true ? "completed" : "active";
    const result = database.prepare(`
      UPDATE game_sessions
      SET snapshot_json = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(serialized, status, gameMatch[1]);
    if (Number(result.changes) === 0) throw new HttpError(404, "Game session not found.");
    sendJson(response, 200, { saved: true });
    return;
  }

  throw new HttpError(404, "API route not found.");
}

function serveStatic(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, "Invalid URL path.");
  }
  const requestedPath = decodedPath === "/" ? "/index.html" : decodedPath;
  let filePath = resolve(ROOT, `.${requestedPath}`);
  const relativePath = relative(ROOT, filePath);
  if (relativePath.startsWith(`..${sep}`) || relativePath === ".." || filePath === ROOT) {
    throw new HttpError(403, "Path is outside the site directory.");
  }
  let stat = statSync(filePath, { throwIfNoEntry: false });
  if (stat?.isDirectory()) {
    filePath = join(filePath, "index.html");
    stat = statSync(filePath, { throwIfNoEntry: false });
  }
  if (!stat?.isFile()) throw new HttpError(404, "File not found.");
  const content = readFileSync(filePath);
  response.writeHead(200, {
    "content-type": MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
    "content-length": content.length,
    "cache-control": extname(filePath).toLowerCase() === ".html" ? "no-cache" : "public, max-age=3600"
  });
  response.end(request.method === "HEAD" ? undefined : content);
}

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url || "/", `http://${request.headers.host || HOST}`);
    if (requestUrl.pathname.startsWith("/api/")) {
      await handleApi(request, response, requestUrl.pathname);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      throw new HttpError(405, "Only GET and HEAD are supported for static files.");
    }
    serveStatic(request, response, requestUrl.pathname);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status >= 500) console.error(error);
    if (!response.headersSent) sendJson(response, status, { error: error.message || "Internal server error." });
    else response.destroy(error);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Quiz game server ready at http://${HOST}:${PORT}`);
  console.log(`SQLite database: ${DATABASE_PATH}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      database.close();
      process.exit(0);
    });
  });
}
