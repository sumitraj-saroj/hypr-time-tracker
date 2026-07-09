import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DB } from "./db.js";
import type { Tracker } from "./tracker.js";

const PORT = 9876;

// Resolve dashboard directory: ../../../dashboard relative to this source file
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DASHBOARD_DIR = path.resolve(__dirname, "..", "..", "dashboard");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

/**
 * Minimal HTTP server for:
 *  1. Browser extension to POST site-focus events
 *  2. Dashboard static files + API
 */
export function startServer(db: DB, tracker: Tracker): http.Server {
  const server = http.createServer((req, res) => {
    // CORS for browser extension
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || "/", `http://localhost:${PORT}`);

    // ===== API routes =====

    // POST /api/site — browser extension sends domain focus events
    if (req.method === "POST" && url.pathname === "/api/site") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        try {
          const { domain } = JSON.parse(body);
          if (typeof domain !== "string") {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "missing 'domain' string" }));
            return;
          }
          tracker.onSiteChange(domain);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "invalid JSON" }));
        }
      });
      return;
    }

    // GET /api/sessions?date=YYYY-MM-DD
    if (req.method === "GET" && url.pathname === "/api/sessions") {
      const date =
        url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
      const sessions = db.getSessionsByDay(date);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(sessions));
      return;
    }

    // GET /api/aggregate?start=YYYY-MM-DD&end=YYYY-MM-DD&type=app|site
    if (req.method === "GET" && url.pathname === "/api/aggregate") {
      const today = new Date().toISOString().slice(0, 10);
      const start = url.searchParams.get("start") || today;
      const end = url.searchParams.get("end") || today;
      const type = url.searchParams.get("type") as
        | "app"
        | "site"
        | undefined;
      const data = db.getAggregated(start, end, type || undefined);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
      return;
    }

    // GET /api/health
    if (req.method === "GET" && url.pathname === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", uptime: process.uptime(), pid: process.pid }));
      return;
    }

    // ===== Dashboard static files =====
    if (req.method === "GET") {
      let filePath = url.pathname === "/"
        ? path.join(DASHBOARD_DIR, "index.html")
        : path.join(DASHBOARD_DIR, url.pathname);

      // Prevent path traversal
      if (!filePath.startsWith(DASHBOARD_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }

      try {
        const stat = fs.statSync(filePath);
        if (stat.isFile()) {
          const ext = path.extname(filePath);
          const contentType = MIME_TYPES[ext] || "application/octet-stream";
          const content = fs.readFileSync(filePath);
          res.writeHead(200, { "Content-Type": contentType });
          res.end(content);
          return;
        }
      } catch {
        // File not found — fall through to 404
      }
    }

    // 404
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log(`[server] listening on http://127.0.0.1:${PORT}`);
    console.log(`[server] dashboard at http://127.0.0.1:${PORT}/`);
  });

  return server;
}
