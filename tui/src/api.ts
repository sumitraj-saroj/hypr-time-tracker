const API = "http://127.0.0.1:9876";

export interface AggregateEntry {
  name: string;
  total_seconds: number;
}

function localDayStartUTC(daysOffset = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString();
}

export async function fetchAggregate(
  view: "today" | "week",
  type?: "app" | "site",
): Promise<AggregateEntry[]> {
  const start = view === "today" ? localDayStartUTC(0) : localDayStartUTC(-6);
  const end = localDayStartUTC(1);

  let url = `${API}/api/aggregate?start=${start}&end=${end}`;
  if (type) url += `&type=${type}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return (await res.json()) as AggregateEntry[];
}

export interface HealthResponse {
  status: string;
  uptime: number;
  pid: number;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API}/api/health`);
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function checkHealth(): Promise<boolean> {
  const health = await fetchHealth();
  return health !== null && health.status === "ok";
}
