/**
 * Usage Tracker — Background Service Worker
 *
 * Tracks the active tab's domain and sends focus events to the daemon
 * at http://127.0.0.1:9876/api/site
 *
 * Listens to:
 *   - chrome.tabs.onActivated   (tab switch)
 *   - chrome.tabs.onUpdated     (URL change / page navigation)
 *   - chrome.windows.onFocusChanged (window focus/blur)
 */

const DAEMON_URL = "http://127.0.0.1:9876/api/site";
const HEALTH_URL = "http://127.0.0.1:9876/api/health";

let currentDomain = null;
let daemonConnected = false;

// --- Domain extraction ---

function extractDomain(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    // Skip browser-internal pages
    if (
      parsed.protocol === "chrome:" ||
      parsed.protocol === "chrome-extension:" ||
      parsed.protocol === "about:" ||
      parsed.protocol === "edge:" ||
      parsed.protocol === "brave:" ||
      parsed.protocol === "devtools:"
    ) {
      return null;
    }
    return parsed.hostname || null;
  } catch {
    return null;
  }
}

// --- Daemon communication ---

async function sendDomainChange(domain) {
  // Skip if unchanged
  if (domain === currentDomain) return;
  currentDomain = domain;

  try {
    const res = await fetch(DAEMON_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: domain || "",
        timestamp: new Date().toISOString(),
      }),
    });

    if (res.ok) {
      daemonConnected = true;
    } else {
      console.warn("[usage-tracker] daemon returned", res.status);
      daemonConnected = false;
    }
  } catch (err) {
    console.warn("[usage-tracker] daemon unreachable:", err.message);
    daemonConnected = false;
  }
}

async function checkHealth() {
  try {
    const res = await fetch(HEALTH_URL);
    daemonConnected = res.ok;
  } catch {
    daemonConnected = false;
  }
  return daemonConnected;
}

// --- Resolve active tab's domain ---

async function resolveActiveTab(windowId) {
  try {
    const query = { active: true };
    if (windowId && windowId !== chrome.windows.WINDOW_ID_NONE) {
      query.windowId = windowId;
    } else {
      query.lastFocusedWindow = true;
    }
    const [tab] = await chrome.tabs.query(query);
    if (tab && tab.url) {
      const domain = extractDomain(tab.url);
      await sendDomainChange(domain);
    }
  } catch (err) {
    // Can fail if no window is focused
    console.warn("[usage-tracker] could not resolve active tab:", err.message);
  }
}

// --- Event listeners ---

// Tab switched
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await resolveActiveTab(activeInfo.windowId);
});

// URL changed in current tab (navigation, SPA route change)
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url && tab.active) {
    const domain = extractDomain(changeInfo.url);
    await sendDomainChange(domain);
  }
});

// Browser window focus changed
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus — clear site tracking (daemon still tracks the app)
    await sendDomainChange(null);
  } else {
    await resolveActiveTab(windowId);
  }
});

// --- Startup ---

// On install/update, immediately resolve
chrome.runtime.onInstalled.addListener(async () => {
  console.log("[usage-tracker] extension installed/updated");
  await checkHealth();
  await resolveActiveTab();
});

// On service worker startup
checkHealth().then(() => resolveActiveTab());

// --- Message handler for popup ---

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "getStatus") {
    sendResponse({
      connected: daemonConnected,
      currentDomain: currentDomain,
    });
    return true;
  }
  if (msg.type === "checkHealth") {
    checkHealth().then((ok) => sendResponse({ connected: ok }));
    return true; // async response
  }
});
