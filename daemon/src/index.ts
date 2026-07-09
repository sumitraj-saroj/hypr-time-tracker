import { DB } from "./db.js";
import { HyprlandListener } from "./hyprland.js";
import { Tracker } from "./tracker.js";
import { startServer } from "./server.js";

console.log("=== Usage Tracker Daemon ===");
console.log(`PID: ${process.pid}`);
console.log(`Time: ${new Date().toISOString()}`);
console.log();

// --- Initialize components ---
const db = new DB();
const tracker = new Tracker(db);
const listener = new HyprlandListener();
const server = startServer(db, tracker);

// --- Wire Hyprland events to tracker ---
listener.on("focus", (event) => {
  tracker.onFocus(event);
});

listener.on("disconnect", () => {
  tracker.endCurrent();
  tracker.endCurrentSite();
});

listener.on("error", (err) => {
  console.error("[main] hyprland error:", err);
});

// --- Start listening ---
listener.start();

// --- Graceful shutdown ---
function shutdown(signal: string): void {
  console.log(`\n[main] received ${signal}, shutting down...`);
  listener.stop();
  tracker.shutdown();
  server.close();
  db.close();
  console.log("[main] goodbye.");
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
