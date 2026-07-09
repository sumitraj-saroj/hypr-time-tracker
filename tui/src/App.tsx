import React, { useState, useEffect, useCallback } from "react";
import { Box, Text, useInput, useApp } from "ink";
import { fetchAggregate, checkHealth } from "./api.js";
import { BarChart } from "./BarChart.js";
import type { AggregateEntry } from "./api.js";

const REFRESH_INTERVAL = 30_000;

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 1) return "0s";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

type View = "today" | "week";

export function App() {
  const { exit } = useApp();
  const [view, setView] = useState<View>("today");
  const [connected, setConnected] = useState(false);
  const [all, setAll] = useState<AggregateEntry[]>([]);
  const [apps, setApps] = useState<AggregateEntry[]>([]);
  const [sites, setSites] = useState<AggregateEntry[]>([]);
  const [lastUpdate, setLastUpdate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (v: View) => {
    try {
      const [allData, appData, siteData, health] = await Promise.all([
        fetchAggregate(v),
        fetchAggregate(v, "app"),
        fetchAggregate(v, "site"),
        checkHealth(),
      ]);
      setAll(allData);
      setApps(appData);
      setSites(siteData);
      setConnected(health);
      setError(null);
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (err) {
      setConnected(false);
      const msg = err instanceof Error ? err.message : "Unknown error";
      if (msg.includes("fetch failed") || msg.includes("connect")) {
        setError("Cannot connect to daemon (is it running? Start it with 'npm run dev' in daemon/)");
      } else {
        setError(msg);
      }
    }
  }, []);

  // Initial fetch + auto-refresh
  useEffect(() => {
    refresh(view);
    const timer = setInterval(() => refresh(view), REFRESH_INTERVAL);
    return () => clearInterval(timer);
  }, [view, refresh]);

  // Keyboard input
  useInput((input, key) => {
    if (input === "q" || key.escape) exit();
    if (input === "t") setView("today");
    if (input === "w") setView("week");
    if (input === "r") refresh(view);
  }, { isActive: process.stdin.isTTY === true });

  const totalSec = all.reduce((s, r) => s + r.total_seconds, 0);

  return (
    <Box flexDirection="column" paddingX={2} paddingY={0}>
      {/* Ultra-Compact Header Panel */}
      <Box
        borderStyle="round"
        borderColor="gray"
        paddingX={2}
        justifyContent="space-between"
        marginBottom={0}
      >
        <Box gap={1}>
          <Text bold color="magentaBright">⏱ TRACKER</Text>
          <Text
            backgroundColor={view === "today" ? "magenta" : undefined}
            color={view === "today" ? "black" : "magenta"}
            bold
          >
            {" T:Today "}
          </Text>
          <Text
            backgroundColor={view === "week" ? "magenta" : undefined}
            color={view === "week" ? "black" : "magenta"}
            bold
          >
            {" W:Week "}
          </Text>
        </Box>
        <Box gap={1}>
          <Text dimColor>R:Ref</Text>
          <Text dimColor>Q:Quit</Text>
          <Text dimColor>│</Text>
          <Text color={connected ? "green" : "red"} bold>
            ● {connected ? "RUNNING" : "OFFLINE"}
          </Text>
        </Box>
      </Box>

      {/* Ultra-Compact Stats Row */}
      <Box
        borderStyle="single"
        borderColor="blue"
        paddingX={2}
        gap={2}
        marginBottom={0}
      >
        <Text bold color="cyan">TOTAL: <Text color="white">{formatDuration(totalSec)}</Text></Text>
        <Text bold color="cyan">APPS: <Text color="white">{apps.length}</Text></Text>
        <Text bold color="cyan">SITES: <Text color="white">{sites.length}</Text></Text>
        <Text bold color="magenta" wrap="truncate">
          TOP: <Text color="magentaBright">{all.length > 0 ? (all[0].name.length > 15 ? all[0].name.slice(0, 15) + "…" : all[0].name) : "—"}</Text>
        </Text>
      </Box>

      {/* Error Message */}
      {error && (
        <Box
          borderStyle="single"
          borderColor="red"
          paddingX={2}
          marginBottom={0}
        >
          <Text color="red" bold>⚠ Error: {error}</Text>
        </Box>
      )}

      {/* Top 3 Section (Full Width) */}
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor="gray"
        paddingX={2}
        paddingY={0}
        marginBottom={0}
      >
        <Box marginBottom={0}>
          <Text bold color="magentaBright">🔥 TOP 3 TIME SINKS</Text>
        </Box>
        <BarChart
          items={all.slice(0, 3)}
          color="magentaBright"
          barChar="█"
          width={40}
          nameLimit={24}
        />
      </Box>

      {/* Side-by-Side Breakdown: Apps & Websites */}
      <Box gap={2}>
        {/* Apps Column */}
        <Box
          flexDirection="column"
          flexGrow={1}
          flexBasis={0}
          minWidth={44}
          borderStyle="round"
          borderColor="gray"
          paddingX={2}
          paddingY={0}
        >
          <Box marginBottom={0}>
            <Text bold color="cyan">🖥  TOP APPLICATIONS</Text>
          </Box>
          <BarChart items={apps} color="cyan" barChar="█" width={12} maxBars={4} nameLimit={14} />
        </Box>

        {/* Websites Column */}
        <Box
          flexDirection="column"
          flexGrow={1}
          flexBasis={0}
          minWidth={44}
          borderStyle="round"
          borderColor="gray"
          paddingX={2}
          paddingY={0}
        >
          <Box marginBottom={0}>
            <Text bold color="blue">🌐  TOP WEBSITES</Text>
          </Box>
          <BarChart items={sites} color="blue" barChar="█" width={12} maxBars={4} nameLimit={14} />
        </Box>
      </Box>
    </Box>
  );
}
