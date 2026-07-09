import net from "node:net";
import path from "node:path";
import { EventEmitter } from "node:events";

/**
 * Hyprland socket2 event listener.
 *
 * socket2 streams events as newline-delimited text:
 *   eventname>>data\n
 *
 * We care about:
 *   activewindow>>CLASS,TITLE
 *   activewindowv2>>WINDOW_ADDRESS  (less useful for us)
 */

export interface FocusEvent {
  appClass: string;
  windowTitle: string;
  timestamp: Date;
}

export class HyprlandListener extends EventEmitter {
  private socket: net.Socket | null = null;
  private buffer = "";
  private socketPath: string;

  constructor() {
    super();
    this.socketPath = this.resolveSocketPath();
  }

  private resolveSocketPath(): string {
    const runtimeDir =
      process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid!()}`;
    const sig = process.env.HYPRLAND_INSTANCE_SIGNATURE;
    if (!sig) {
      throw new Error(
        "HYPRLAND_INSTANCE_SIGNATURE not set — is Hyprland running?",
      );
    }
    return path.join(runtimeDir, "hypr", sig, ".socket2.sock");
  }

  start(): void {
    console.log(`[hyprland] connecting to ${this.socketPath}`);
    this.socket = net.createConnection(this.socketPath);

    this.socket.on("connect", () => {
      console.log("[hyprland] connected to socket2");
    });

    this.socket.on("data", (data) => {
      this.buffer += data.toString();
      this.processBuffer();
    });

    this.socket.on("error", (err) => {
      console.error("[hyprland] socket error:", err.message);
      this.emit("error", err);
    });

    this.socket.on("close", () => {
      console.log("[hyprland] socket closed, ending active session");
      this.buffer = "";
      this.emit("disconnect");
      console.log("[hyprland] reconnecting in 3s...");
      setTimeout(() => this.start(), 3000);
    });
  }

  private processBuffer(): void {
    const lines = this.buffer.split("\n");
    // keep the last incomplete chunk in the buffer
    this.buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line) continue;
      this.parseLine(line);
    }
  }

  private parseLine(line: string): void {
    const sepIndex = line.indexOf(">>");
    if (sepIndex === -1) return;

    const event = line.substring(0, sepIndex);
    const data = line.substring(sepIndex + 2);

    if (event === "activewindow") {
      // format: CLASS,TITLE
      // class can't contain commas, but title can
      const commaIndex = data.indexOf(",");
      if (commaIndex === -1) return;

      const appClass = data.substring(0, commaIndex);
      const windowTitle = data.substring(commaIndex + 1);

      const focusEvent: FocusEvent = {
        appClass,
        windowTitle,
        timestamp: new Date(),
      };

      this.emit("focus", focusEvent);
    }
  }

  stop(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.destroy();
      this.socket = null;
    }
  }
}
