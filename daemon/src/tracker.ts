import { DB } from "./db.js";
import type { FocusEvent } from "./hyprland.js";

/**
 * Tracks active window sessions.
 *
 * State machine:
 *   - On focus event: close current session (if any), open new one
 *   - On shutdown: close current session
 */

interface ActiveSession {
  dbId: number;
  appClass: string;
  windowTitle: string;
  startedAt: Date;
}

export class Tracker {
  private current: ActiveSession | null = null;
  private sessionCount = 0;

  constructor(private db: DB) {
    // Clean up any sessions left open from a previous crash
    const orphaned = db.closeOrphanedSessions();
    if (orphaned > 0) {
      console.log(`[tracker] closed ${orphaned} orphaned session(s)`);
    }
  }

  /** Handle a focus change event from Hyprland */
  onFocus(event: FocusEvent): void {
    // Skip duplicate events (same window)
    if (
      this.current &&
      this.current.appClass === event.appClass &&
      this.current.windowTitle === event.windowTitle
    ) {
      return;
    }

    // Close previous session
    this.endCurrent();

    // Skip empty focus (e.g. switching to empty workspace)
    if (!event.appClass) return;

    // Start new session
    const dbId = this.db.startSession("app", event.appClass, event.windowTitle);
    this.current = {
      dbId,
      appClass: event.appClass,
      windowTitle: event.windowTitle,
      startedAt: event.timestamp,
    };
    this.sessionCount++;

    console.log(
      `[tracker] #${this.sessionCount} focus → ${event.appClass}: ${event.windowTitle}`,
    );
  }

  /** End a site session (called from HTTP server when extension reports a domain change) */
  private siteSession: { dbId: number; domain: string } | null = null;

  onSiteChange(domain: string): void {
    // Deduplicate — extension service worker may resend after restart
    if (domain && this.siteSession?.domain === domain) return;

    // End previous site session
    if (this.siteSession) {
      this.db.endSession(this.siteSession.dbId);
    }

    if (!domain) {
      this.siteSession = null;
      return;
    }

    const dbId = this.db.startSession("site", domain, "");
    this.siteSession = { dbId, domain };
    console.log(`[tracker] site → ${domain}`);
  }

  /** Cleanly close the current session (e.g. on shutdown) */
  endCurrent(): void {
    if (this.current) {
      this.db.endSession(this.current.dbId);
      this.current = null;
    }
  }

  endCurrentSite(): void {
    if (this.siteSession) {
      this.db.endSession(this.siteSession.dbId);
      this.siteSession = null;
    }
  }

  shutdown(): void {
    this.endCurrent();
    this.endCurrentSite();
    console.log(`[tracker] shut down after ${this.sessionCount} session(s)`);
  }
}
