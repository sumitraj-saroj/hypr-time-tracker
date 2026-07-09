/**
 * Usage Tracker Dashboard
 *
 * Fetches aggregate data from the daemon's API and renders
 * bar charts for app/site usage.
 */

const API = "http://127.0.0.1:9876";
const REFRESH_INTERVAL = 30_000; // 30s auto-refresh

// ===== State =====

let currentView = "today"; // "today" | "week"

// ===== DOM refs =====

const statusBadge = document.getElementById("status-badge");
const statusText = document.getElementById("status-text");
const lastUpdated = document.getElementById("last-updated");

const statTotal = document.getElementById("stat-total");
const statApps = document.getElementById("stat-apps");
const statSites = document.getElementById("stat-sites");
const statTop = document.getElementById("stat-top");

const top5Bars = document.getElementById("top5-bars");
const top5Empty = document.getElementById("top5-empty");
const appBars = document.getElementById("app-bars");
const appsEmpty = document.getElementById("apps-empty");
const siteBars = document.getElementById("site-bars");
const sitesEmpty = document.getElementById("sites-empty");

// ===== Helpers =====

function formatDuration(totalSeconds) {
  if (!totalSeconds || totalSeconds < 1) return "< 1s";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function localDayStartUTC(daysOffset = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString();
}


// ===== Rendering =====

function renderBars(container, emptyEl, items, cssClass) {
  container.innerHTML = "";

  if (!items || items.length === 0) {
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";

  const maxVal = items[0].total_seconds;

  items.forEach((item) => {
    const pct = maxVal > 0 ? (item.total_seconds / maxVal) * 100 : 0;

    const row = document.createElement("div");
    row.className = "bar-item";

    row.innerHTML = `
      <span class="bar-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
      <div class="bar-track">
        <div class="bar-fill ${cssClass}" style="width: 0%"></div>
      </div>
      <span class="bar-time">${formatDuration(item.total_seconds)}</span>
    `;

    container.appendChild(row);

    // Animate bar after append
    requestAnimationFrame(() => {
      const fill = row.querySelector(".bar-fill");
      fill.style.width = `${Math.max(pct, 1.5)}%`;
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ===== Data fetching =====

async function fetchData() {
  const start = currentView === "today" ? localDayStartUTC(0) : localDayStartUTC(-6);
  const end = localDayStartUTC(1);

  try {
    const [allRes, appRes, siteRes] = await Promise.all([
      fetch(`${API}/api/aggregate?start=${start}&end=${end}`),
      fetch(`${API}/api/aggregate?start=${start}&end=${end}&type=app`),
      fetch(`${API}/api/aggregate?start=${start}&end=${end}&type=site`),
    ]);

    const all = await allRes.json();
    const apps = await appRes.json();
    const sites = await siteRes.json();

    // Update status
    statusBadge.classList.remove("offline");
    statusText.textContent = "Connected";

    // Stats
    const totalSec = all.reduce((s, r) => s + r.total_seconds, 0);
    statTotal.textContent = formatDuration(totalSec);
    statApps.textContent = apps.length;
    statSites.textContent = sites.length;
    statTop.textContent = all.length > 0 ? all[0].name : "—";

    // Top 5 (combined)
    renderBars(top5Bars, top5Empty, all.slice(0, 5), "top");

    // Apps
    renderBars(appBars, appsEmpty, apps, "");

    // Sites
    renderBars(siteBars, sitesEmpty, sites, "site");

    // Timestamp
    lastUpdated.textContent = "Updated " + new Date().toLocaleTimeString();

  } catch (err) {
    console.warn("Failed to fetch data:", err);
    statusBadge.classList.add("offline");
    statusText.textContent = "Offline";
  }
}

// ===== Tab switching =====

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelector(".tab.active").classList.remove("active");
    btn.classList.add("active");
    currentView = btn.dataset.view;
    fetchData();
  });
});

// ===== Init =====

fetchData();
setInterval(fetchData, REFRESH_INTERVAL);
