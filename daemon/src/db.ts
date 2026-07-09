import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";

const DATA_DIR = path.join(
  os.homedir(),
  ".local",
  "share",
  "usage-tracker",
);

export interface Session {
  id?: number;
  type: "app" | "site";
  name: string;
  title: string;
  start_time: string; // ISO 8601
  end_time: string | null;
  duration: number | null; // seconds
}

export class DB {
  private db: DatabaseSync;

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const dbPath = path.join(DATA_DIR, "usage.db");
    this.db = new DatabaseSync(dbPath);
    this.migrate();
    console.log(`[db] opened ${dbPath}`);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        type       TEXT NOT NULL CHECK(type IN ('app', 'site')),
        name       TEXT NOT NULL,
        title      TEXT NOT NULL DEFAULT '',
        start_time TEXT NOT NULL,
        end_time   TEXT,
        duration   REAL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_start
        ON sessions(start_time);

      CREATE INDEX IF NOT EXISTS idx_sessions_type
        ON sessions(type);
    `);
  }

  /** Start a new session, returns the row id */
  startSession(type: "app" | "site", name: string, title: string): number {
    const stmt = this.db.prepare(`
      INSERT INTO sessions (type, name, title, start_time)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(type, name, title, new Date().toISOString());
    return Number(result.lastInsertRowid);
  }

  /** End an open session by id */
  endSession(id: number): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET end_time = ?,
          duration = (julianday(?) - julianday(start_time)) * 86400
      WHERE id = ?
    `);
    stmt.run(now, now, id);
  }

  /** Close any sessions left open (e.g. after a crash) */
  closeOrphanedSessions(): number {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET end_time = ?,
          duration = (julianday(?) - julianday(start_time)) * 86400
      WHERE end_time IS NULL
    `);
    const result = stmt.run(now, now);
    return Number(result.changes);
  }

  /** Get sessions for a given day (YYYY-MM-DD) */
  getSessionsByDay(date: string): Session[] {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions
      WHERE start_time >= ? AND start_time < date(?, '+1 day')
      ORDER BY start_time
    `);
    return stmt.all(date, date) as unknown as Session[];
  }

  /** Aggregate time per app/site for a date range */
  getAggregated(
    startDate: string,
    endDate: string,
    type?: "app" | "site",
  ): { name: string; total_seconds: number }[] {
    let query = `
      SELECT name, SUM(duration) as total_seconds
      FROM sessions
      WHERE start_time >= ? AND start_time < ?
        AND duration IS NOT NULL
    `;
    const params: string[] = [startDate, endDate];
    if (type) {
      query += ` AND type = ?`;
      params.push(type);
    }
    query += ` GROUP BY name ORDER BY total_seconds DESC`;

    const stmt = this.db.prepare(query);
    return stmt.all(...params) as unknown as { name: string; total_seconds: number }[];
  }

  close(): void {
    this.db.close();
  }
}
