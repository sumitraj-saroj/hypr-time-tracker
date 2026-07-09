#!/usr/bin/env node
import React from "react";
import { render } from "ink";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { App } from "./App.js";
import { checkHealth, fetchHealth } from "./api.js";

async function waitForDaemon(retries = 15, delay = 200): Promise<boolean> {
  for (let i = 0; i < retries; i++) {
    if (await checkHealth()) return true;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return false;
}

async function main() {
  const args = process.argv.slice(2);

  // Help command
  if (args.includes("-h") || args.includes("--help")) {
    console.log("Usage: time-tracker [options]");
    console.log("\nOptions:");
    console.log("  --status        Check if the background tracking daemon is running");
    console.log("  --stop-daemon   Stop the background tracking daemon");
    console.log("  --help, -h      Show this help message");
    process.exit(0);
  }

  // Status command
  if (args.includes("--status")) {
    const health = await fetchHealth();
    if (health) {
      console.log(`Daemon status: \x1b[32mRUNNING\x1b[0m`);
      console.log(`PID:           ${health.pid}`);
      console.log(`Uptime:        ${Math.round(health.uptime)} seconds`);
    } else {
      console.log("Daemon status: \x1b[31mSTOPPED\x1b[0m");
    }
    process.exit(0);
  }

  // Stop command
  if (args.includes("--stop-daemon")) {
    const health = await fetchHealth();
    if (health) {
      try {
        process.kill(health.pid, "SIGTERM");
        console.log(`Sent SIGTERM to daemon (PID: ${health.pid}). Stopped successfully.`);
      } catch (err) {
        console.error(`Failed to stop daemon (PID: ${health.pid}):`, err instanceof Error ? err.message : err);
        process.exit(1);
      }
    } else {
      console.log("Daemon is not running.");
    }
    process.exit(0);
  }

  // Normal dashboard startup
  const alive = await checkHealth();
  if (!alive) {
    console.log("Daemon is not running. Starting daemon in the background...");
    
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const daemonPath = path.resolve(__dirname, "..", "..", "daemon", "dist", "index.js");
    const daemonDir = path.resolve(__dirname, "..", "..", "daemon");
    
    try {
      const logDir = path.join(os.homedir(), ".local", "share", "usage-tracker");
      fs.mkdirSync(logDir, { recursive: true });
      const logFile = path.join(logDir, "daemon.log");
      const logStream = fs.openSync(logFile, "a");
      
      const child = spawn("node", ["--experimental-sqlite", daemonPath], {
        detached: true,
        stdio: ["ignore", logStream, logStream],
        cwd: daemonDir,
      });
      
      child.unref();
      
      const started = await waitForDaemon();
      if (!started) {
        console.error("Error: Started daemon process but it failed to respond within timeout.");
        console.error(`Check logs at: ${logFile}`);
        process.exit(1);
      }
      
      console.log("Daemon started successfully.");
    } catch (err) {
      console.error("Failed to start daemon:", err);
      process.exit(1);
    }
  }

  render(React.createElement(App));
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
