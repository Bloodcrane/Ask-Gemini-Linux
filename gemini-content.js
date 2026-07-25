// Content script running on gemini.google.com to auto-paste screenshots & track active chat sessions

// Track active conversation session URL
function trackGeminiSession() {
  function saveCurrentUrl() {
    const url = window.location.href;
    if (url && url.includes("gemini.google.com/app")) {
      chrome.runtime.sendMessage({ action: "saveLastGeminiUrl", url }).catch(() => {});
    }
  }

  saveCurrentUrl();

  let lastUrl = window.location.href;
  const observer = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      saveCurrentUrl();
    }
  });

  if (document.body) {
    observer.observe(document.body, { subtree: true, childList: true });
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      observer.observe(document.body, { subtree: true, childList: true });
    });
  }

  window.addEventListener("popstate", saveCurrentUrl);
  window.addEventListener("hashchange", saveCurrentUrl);
}

trackGeminiSession();

// Listen for auto-paste requests from sidepanel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "autoPasteImage" && message.dataUrl) {
    autoPasteImageToGemini(message.dataUrl).then((success) => {
      sendResponse({ success });
    });
    return true; // async response
  }
});

async function autoPasteImageToGemini(dataUrl) {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], "fullpage-screenshot.png", { type: "image/png" });

    let inputEl = document.querySelector('rich-textarea p') ||
                  document.querySelector('div[contenteditable="true"]') ||
                  document.querySelector('.input-area') ||
                  document.querySelector('textarea');

    if (!inputEl) {
      console.warn("Gemini prompt input element not found yet.");
      return false;
    }

    inputEl.focus();

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    const pasteEvent = new ClipboardEvent("paste", {
      clipboardData: dataTransfer,
      bubbles: true,
      cancelable: true
    });

    inputEl.dispatchEvent(pasteEvent);
    console.log("Successfully auto-pasted image into Gemini!");
    return true;
  } catch (err) {
    console.error("Auto paste failed:", err);
    return false;
  }
}
