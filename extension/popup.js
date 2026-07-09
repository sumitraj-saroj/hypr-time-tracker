const dot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const domainValue = document.getElementById("domain-value");
const reconnectBtn = document.getElementById("reconnect-btn");

function updateUI(connected, domain) {
  dot.className = "dot " + (connected ? "connected" : "disconnected");
  statusText.textContent = connected
    ? "Daemon connected"
    : "Daemon offline";
  domainValue.textContent = domain || "—";
  reconnectBtn.style.display = connected ? "none" : "block";
}

// Get current status from service worker
chrome.runtime.sendMessage({ type: "getStatus" }, (res) => {
  if (res) {
    updateUI(res.connected, res.currentDomain);
  } else {
    updateUI(false, null);
  }
});

// Reconnect button
reconnectBtn.addEventListener("click", () => {
  statusText.textContent = "Checking…";
  chrome.runtime.sendMessage({ type: "checkHealth" }, (res) => {
    updateUI(res?.connected ?? false, null);
  });
});
