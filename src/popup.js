import './popup.css';

const ENABLED_KEY = 'texGmailEnabled';

const toggleEnabled = document.getElementById('toggle-enabled');

// Load saved state
chrome.storage.sync.get([ENABLED_KEY], (result) => {
  toggleEnabled.checked = result[ENABLED_KEY] !== false;
});

// Persist and notify active tab
function notifyTab(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id) {
      chrome.tabs.sendMessage(tabs[0].id, message).catch(() => {});
    }
  });
}

toggleEnabled.addEventListener('change', () => {
  const enabled = toggleEnabled.checked;
  chrome.storage.sync.set({ [ENABLED_KEY]: enabled });
  notifyTab({ type: 'SET_ENABLED', enabled });
});
