// Ask Gemini - Service Worker

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error(error));

// Save active session URL to storage
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "saveLastGeminiUrl" && message.url) {
    chrome.storage.local.set({ lastGeminiUrl: message.url });
  }
});
