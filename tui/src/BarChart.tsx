import React from "react";
import { Box, Text } from "ink";

interface BarChartProps {
  items: { name: string; total_seconds: number }[];
  maxBars?: number;
  barChar?: string;
  color?: string;
  width?: number;
  nameLimit?: number;
}

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 1) return "< 1s";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function BarChart({
  items,
  maxBars = 10,
  barChar = "█",
  color = "magenta",
  width = 30,
  nameLimit = 24,
}: BarChartProps) {
  if (items.length === 0) {
    return (
      <Box paddingLeft={2}>
        <Text dimColor>No data</Text>
      </Box>
    );
  }

  const visible = items.slice(0, maxBars);
  const maxVal = visible[0]?.total_seconds || 1;
  const maxNameLen = Math.min(
    nameLimit,
    Math.max(4, ...visible.map((i) => i.name.length)),
  );

  return (
    <Box flexDirection="column" gap={1}>
      {visible.map((item, idx) => {
        const pct = item.total_seconds / maxVal;
        const barLen = Math.max(1, Math.round(pct * width));
        const bar = barChar.repeat(barLen);
        const name = item.name.length > maxNameLen
          ? item.name.slice(0, maxNameLen - 1) + "…"
          : item.name.padEnd(maxNameLen);
        const time = formatDuration(item.total_seconds);

        return (
          <Box key={idx} gap={1}>
            <Text dimColor wrap="truncate">{name}</Text>
            <Text color={color}>{bar}</Text>
            <Text bold>{time}</Text>
          </Box>
        );
      })}
    </Box>
  );
}
