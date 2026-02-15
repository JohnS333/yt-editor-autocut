// Background service worker for YouTube Auto-Cutter extension

// Initialize default settings on installation
chrome.runtime.onInstalled.addListener(async () => {
  const defaultSettings = {
    volumeThreshold: -40,
    minSilenceDuration: 0.5,
    padding: 0.1
  };
  
  // Only set defaults if not already set
  const existing = await chrome.storage.sync.get(['volumeThreshold', 'minSilenceDuration', 'padding']);
  
  if (existing.volumeThreshold === undefined) {
    await chrome.storage.sync.set(defaultSettings);
    console.log('YouTube Auto-Cutter: Default settings initialized');
  }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SETTINGS') {
    chrome.storage.sync.get(['volumeThreshold', 'minSilenceDuration', 'padding'])
      .then(settings => sendResponse(settings))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Indicates async response
  }
  
  if (message.type === 'LOG') {
    console.log('Content Script:', message.data);
  }
  
  if (message.type === 'ANALYSIS_COMPLETE') {
    console.log('Analysis completed:', message.data);
    // Could add notification here if desired
  }
});

// Handle extension icon click (optional - opens popup by default)
chrome.action.onClicked.addListener((tab) => {
  // Check if we're on a YouTube Studio page
  if (tab.url && tab.url.includes('studio.youtube.com')) {
    console.log('Extension clicked on YouTube Studio page');
  }
});

console.log('YouTube Auto-Cutter background service worker loaded');
