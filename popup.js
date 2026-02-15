// Popup script for YouTube Auto-Cutter extension

const defaultSettings = {
  volumeThreshold: -40,
  minSilenceDuration: 0.5,
  padding: 0.1
};

// Load saved settings
async function loadSettings() {
  const settings = await chrome.storage.sync.get(['volumeThreshold', 'minSilenceDuration', 'padding']);
  
  document.getElementById('volumeThreshold').value = settings.volumeThreshold ?? defaultSettings.volumeThreshold;
  document.getElementById('minSilenceDuration').value = settings.minSilenceDuration ?? defaultSettings.minSilenceDuration;
  document.getElementById('padding').value = settings.padding ?? defaultSettings.padding;
}

// Save settings
async function saveSettings() {
  const settings = {
    volumeThreshold: parseFloat(document.getElementById('volumeThreshold').value),
    minSilenceDuration: parseFloat(document.getElementById('minSilenceDuration').value),
    padding: parseFloat(document.getElementById('padding').value)
  };
  
  // Validate settings
  if (settings.minSilenceDuration < 0.1) {
    showStatus('Minimum silence duration must be at least 0.1 seconds', false);
    return;
  }
  
  if (settings.padding < 0 || settings.padding > 1) {
    showStatus('Padding must be between 0 and 1 second', false);
    return;
  }
  
  await chrome.storage.sync.set(settings);
  showStatus('Settings saved successfully!', true);
}

// Reset to defaults
async function resetSettings() {
  await chrome.storage.sync.set(defaultSettings);
  await loadSettings();
  showStatus('Settings reset to defaults', true);
}

// Show status message
function showStatus(message, isSuccess) {
  const statusEl = document.getElementById('status');
  statusEl.textContent = message;
  statusEl.className = `status ${isSuccess ? 'success' : 'error'}`;
  statusEl.style.display = 'block';
  
  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 3000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', loadSettings);
document.getElementById('saveBtn').addEventListener('click', saveSettings);
document.getElementById('resetBtn').addEventListener('click', resetSettings);

// Save on Enter key
document.querySelectorAll('input').forEach(input => {
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      saveSettings();
    }
  });
});
