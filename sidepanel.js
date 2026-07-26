// Ask Gemini - Sidebar Extension Logic (Settings Model Select + Real-Time SSE Streaming + Image Pasting + Auto-Scroll on History Load)

document.addEventListener("DOMContentLoaded", async () => {
  // UI Elements
  const viewModeToggleBtn = document.getElementById("viewModeToggleBtn");
  const viewModeIcon = document.getElementById("viewModeIcon");
  const modelSelect = document.getElementById("modelSelect");
  const settingsBtn = document.getElementById("settingsBtn");
  const settingsModal = document.getElementById("settingsModal");
  const closeSettingsBtn = document.getElementById("closeSettingsBtn");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const saveApiKeyBtn = document.getElementById("saveApiKeyBtn");
  const apiStatus = document.getElementById("apiStatus");

  const accountContainer = document.getElementById("accountContainer");
  const iframeLoader = document.getElementById("iframeLoader");
  const apiContainer = document.getElementById("apiContainer");
  const geminiIframe = document.getElementById("geminiIframe");
  const reloadIframeBtn = document.getElementById("reloadIframeBtn");
  const popoutWindowBtn = document.getElementById("popoutWindowBtn");

  const multiTabModal = document.getElementById("multiTabModal");
  const closeMultiTabBtn = document.getElementById("closeMultiTabBtn");
  const tabListContainer = document.getElementById("tabList");
  const selectAllTabsBtn = document.getElementById("selectAllTabsBtn");
  const deselectAllTabsBtn = document.getElementById("deselectAllTabsBtn");
  const confirmMultiTabBtn = document.getElementById("confirmMultiTabBtn");

  const modeChips = document.querySelectorAll(".mode-chips .chip");
  const contextBadgeText = document.getElementById("contextBadgeText");
  const captureBtn = document.getElementById("captureBtn");
  const captureBtnText = document.getElementById("captureBtnText");
  const copyContextBtn = document.getElementById("copyContextBtn");
  const refreshContextBtn = document.getElementById("refreshContextBtn");
  const quickBtns = document.querySelectorAll(".quick-btn");

  const imagePreviewContainer = document.getElementById("imagePreviewContainer");
  const imagePreview = document.getElementById("imagePreview");
  const removeImageBtn = document.getElementById("removeImageBtn");
  const previewLabel = document.getElementById("previewLabel");

  const chatStream = document.getElementById("chatStream");
  const welcomeCard = document.getElementById("welcomeCard");
  const promptInput = document.getElementById("promptInput");
  const sendBtn = document.getElementById("sendBtn");
  const inputBox = document.querySelector(".input-box");

  // State Variables
  let apiKey = "";
  let selectedModel = "gemini-2.5-flash"; // Valid production model default
  let activeMode = "fullpage";
  let extractedContext = null;
  let capturedImageDataUrl = null;
  let selectedTabIds = [];
  let apiChatHistory = [];

  // Dynamic Gemini Models Fetcher
  async function fetchAvailableModels() {
    if (!apiKey) return;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data.models || !Array.isArray(data.models)) return;

      const generateModels = data.models.filter(m => 
        m.supportedGenerationMethods?.includes("generateContent") &&
        m.name?.includes("gemini")
      );

      if (generateModels.length > 0 && modelSelect) {
        modelSelect.innerHTML = "";
        generateModels.forEach(m => {
          const modelId = m.name.replace(/^models\//, "");
          const displayName = m.displayName || modelId;
          const opt = document.createElement("option");
          opt.value = modelId;
          opt.textContent = displayName;
          if (modelId === selectedModel) opt.selected = true;
          modelSelect.appendChild(opt);
        });
      }
    } catch (err) {
      console.warn("Failed to fetch dynamic Gemini models list:", err);
    }
  }

  // Hide loader when iframe finishes loading
  if (geminiIframe) {
    geminiIframe.addEventListener("load", () => {
      if (iframeLoader) iframeLoader.classList.add("hidden");
    });
  }

  // Button Spinner Helper
  function setCaptureLoading(isLoading, msg = "Capturing...") {
    if (!captureBtn) return;
    if (isLoading) {
      captureBtn.disabled = true;
      captureBtn.innerHTML = `
        <svg class="svg-icon spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="2" x2="12" y2="6"/>
          <line x1="12" y1="18" x2="12" y2="22"/>
          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/>
          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/>
          <line x1="2" y1="12" x2="6" y2="12"/>
          <line x1="18" y1="12" x2="22" y2="12"/>
          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/>
          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/>
        </svg>
        <span>${msg}</span>
      `;
    } else {
      captureBtn.disabled = false;
      const isFull = activeMode === "fullpage";
      captureBtn.innerHTML = `
        <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        <span id="captureBtnText">${isFull ? "Capture & Copy" : "Capture Viewport"}</span>
      `;
    }
  }

  // Safe status helper
  function setStatus(msg) {
    if (contextBadgeText) {
      contextBadgeText.textContent = msg;
    }
  }

  // Robust Auto-Scroll to Bottom Helper
  function autoScrollToBottom() {
    if (!chatStream) return;
    const scroll = () => {
      chatStream.scrollTop = chatStream.scrollHeight;
    };
    scroll();
    requestAnimationFrame(scroll);
    setTimeout(scroll, 50);
    setTimeout(scroll, 200);
    setTimeout(scroll, 500);
  }

  // Load Settings & Session State
  const stored = await chrome.storage.local.get([
    "geminiApiKey",
    "geminiModel",
    "geminiViewMode",
    "lastGeminiUrl",
    "apiChatHistory"
  ]);

  if (stored.geminiApiKey) {
    apiKey = stored.geminiApiKey;
    if (apiKeyInput) apiKeyInput.value = apiKey;
    fetchAvailableModels();
  }
  if (stored.geminiModel) {
    selectedModel = stored.geminiModel;
    if (modelSelect) modelSelect.value = selectedModel;
  }
  if (stored.apiChatHistory) {
    apiChatHistory = stored.apiChatHistory;
    restoreApiChatHistory();
  }

  // Restore Last Active Session URL for Google Account Mode
  if (geminiIframe) {
    const sessionUrl = stored.lastGeminiUrl || "https://gemini.google.com/app";
    geminiIframe.src = sessionUrl;
  }

  let currentViewMode = stored.geminiViewMode || "account";
  updateViewModeUI(currentViewMode);

  // Listen to active session updates from content script
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "saveLastGeminiUrl" && message.url) {
      chrome.storage.local.set({ lastGeminiUrl: message.url });
    }
  });

  // Icon-only View Mode Toggle Handler
  if (viewModeToggleBtn) {
    viewModeToggleBtn.addEventListener("click", async () => {
      currentViewMode = currentViewMode === "account" ? "api" : "account";
      await chrome.storage.local.set({ geminiViewMode: currentViewMode });
      updateViewModeUI(currentViewMode);
      if (currentViewMode === "api") {
        fetchAvailableModels();
        autoScrollToBottom();
      }
    });
  }

  function updateViewModeUI(mode) {
    if (mode === "account") {
      if (accountContainer) accountContainer.classList.remove("hidden");
      if (apiContainer) apiContainer.classList.add("hidden");
      if (settingsBtn) settingsBtn.classList.add("hidden");
      if (viewModeToggleBtn) {
        viewModeToggleBtn.title = "Using Google Account. Click to switch to Gemini API";
        if (viewModeIcon) {
          viewModeIcon.innerHTML = `<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`;
        }
      }
    } else {
      if (accountContainer) accountContainer.classList.add("hidden");
      if (apiContainer) apiContainer.classList.remove("hidden");
      if (settingsBtn) settingsBtn.classList.remove("hidden");
      autoScrollToBottom();
      if (viewModeToggleBtn) {
        viewModeToggleBtn.title = "Using Gemini API Key. Click to switch to Google Account";
        if (viewModeIcon) {
          viewModeIcon.innerHTML = `<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.778-7.778zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>`;
        }
      }
    }
  }

  // Frame Controls
  if (reloadIframeBtn) {
    reloadIframeBtn.addEventListener("click", async () => {
      if (iframeLoader) iframeLoader.classList.remove("hidden");
      const storedData = await chrome.storage.local.get(["lastGeminiUrl"]);
      const targetUrl = storedData.lastGeminiUrl || "https://gemini.google.com/app";
      if (geminiIframe) {
        geminiIframe.src = "about:blank";
        setTimeout(() => {
          geminiIframe.src = targetUrl;
        }, 100);
      }
    });
  }

  if (popoutWindowBtn) {
    popoutWindowBtn.addEventListener("click", async () => {
      const storedData = await chrome.storage.local.get(["lastGeminiUrl"]);
      const targetUrl = storedData.lastGeminiUrl || "https://gemini.google.com/app";
      await chrome.windows.create({
        url: targetUrl,
        type: "popup",
        width: 440,
        height: 750
      });
    });
  }

  // URL Scriptability Check
  function isScriptableUrl(url) {
    if (!url) return false;
    return (
      !url.startsWith("chrome://") &&
      !url.startsWith("chrome-extension://") &&
      !url.startsWith("edge://") &&
      !url.startsWith("about:") &&
      !url.startsWith("view-source:") &&
      !url.startsWith("https://chromewebstore.google.com")
    );
  }

  // OPTIMIZED Fast Full Page Screenshot Stitching Algorithm
  async function captureFullPageScreenshot(tabId) {
    try {
      const [dimResult] = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          return {
            scrollHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
            viewportHeight: window.innerHeight,
            viewportWidth: window.innerWidth,
            devicePixelRatio: window.devicePixelRatio || 1,
            originalX: window.scrollX,
            originalY: window.scrollY
          };
        }
      });

      if (!dimResult || !dimResult.result) {
        return await chrome.tabs.captureVisibleTab(null, { format: "png" });
      }

      const { scrollHeight, viewportHeight, viewportWidth, devicePixelRatio, originalX, originalY } = dimResult.result;
      const targetHeight = Math.min(scrollHeight, 15000);

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewportWidth * devicePixelRatio);
      canvas.height = Math.round(targetHeight * devicePixelRatio);
      const ctx = canvas.getContext("2d");

      let currentY = 0;
      while (currentY < targetHeight) {
        await chrome.scripting.executeScript({
          target: { tabId },
          func: (y) => window.scrollTo(0, y),
          args: [currentY]
        });

        await new Promise((r) => setTimeout(r, 40));

        const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: "png" });
        const img = await loadImage(dataUrl);

        const drawY = Math.round(currentY * devicePixelRatio);
        ctx.drawImage(img, 0, drawY);

        currentY += viewportHeight;
      }

      await chrome.scripting.executeScript({
        target: { tabId },
        func: (x, y) => window.scrollTo(x, y),
        args: [originalX, originalY]
      });

      return canvas.toDataURL("image/png");
    } catch (err) {
      console.warn("Full page scroll failed, falling back to viewport capture:", err);
      return await chrome.tabs.captureVisibleTab(null, { format: "png" });
    }
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = src;
    });
  }

  // Screenshot Capture Controller
  async function performTabCapture(isFullPage = true) {
    setCaptureLoading(true, isFullPage ? "Stitching..." : "Capturing...");
    setStatus(isFullPage ? "Stitching full page..." : "Capturing viewport...");
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !isScriptableUrl(tab.url)) {
        setStatus("Cannot capture restricted system pages");
        setCaptureLoading(false);
        return null;
      }

      let dataUrl;
      if (isFullPage) {
        dataUrl = await captureFullPageScreenshot(tab.id);
      } else {
        dataUrl = await chrome.tabs.captureVisibleTab(null, { format: "png" });
      }

      capturedImageDataUrl = dataUrl;
      if (imagePreview) imagePreview.src = dataUrl;
      if (imagePreviewContainer) imagePreviewContainer.classList.remove("hidden");
      if (previewLabel) {
        previewLabel.textContent = isFullPage ? "Full Page Screenshot Copied" : "Viewport Screenshot Copied";
      }
      setStatus(`${isFullPage ? "Full Page" : "Viewport"}: ${tab.title.slice(0, 18)}...`);
      setCaptureLoading(false);
      return dataUrl;
    } catch (err) {
      console.error("Screenshot capture failed:", err);
      setStatus("Failed to capture screenshot");
      setCaptureLoading(false);
      return null;
    }
  }

  // Copy Image to System Clipboard
  async function copyImageToClipboard(dataUrl) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      return true;
    } catch (err) {
      console.warn("Clipboard copy failed:", err);
      return false;
    }
  }

  if (captureBtn) {
    captureBtn.addEventListener("click", async () => {
      const isFullPage = activeMode === "fullpage";
      const dataUrl = await performTabCapture(isFullPage);
      if (dataUrl) {
        await copyImageToClipboard(dataUrl);
        const captureBtnSpan = captureBtn.querySelector("span");
        if (captureBtnSpan) {
          const origText = captureBtnSpan.textContent;
          captureBtnSpan.textContent = "✓ Copied!";
          setTimeout(() => (captureBtnSpan.textContent = origText), 2000);
        }
      }
    });
  }

  if (removeImageBtn) {
    removeImageBtn.addEventListener("click", () => {
      capturedImageDataUrl = null;
      if (imagePreview) imagePreview.src = "";
      if (imagePreviewContainer) imagePreviewContainer.classList.add("hidden");
      setStatus("Screenshot removed");
    });
  }

  // Copy Context Button
  if (copyContextBtn) {
    copyContextBtn.addEventListener("click", async () => {
      if ((activeMode === "fullpage" || activeMode === "viewport") && capturedImageDataUrl) {
        await copyImageToClipboard(capturedImageDataUrl);
        showCopyToast("✓ Copied!");
        return;
      }

      if (extractedContext && extractedContext.text) {
        const textToCopy = `PAGE CONTEXT:\nTitle: ${extractedContext.title}\nURL: ${extractedContext.url}\n\n${extractedContext.text}`;
        await navigator.clipboard.writeText(textToCopy);
        showCopyToast("✓ Text Copied!");
        return;
      }

      const dataUrl = await performTabCapture(activeMode === "fullpage");
      if (dataUrl) {
        await copyImageToClipboard(dataUrl);
        showCopyToast("✓ Copied!");
      }
    });
  }

  function showCopyToast(msg) {
    if (!copyContextBtn) return;
    const origText = copyContextBtn.innerHTML;
    copyContextBtn.textContent = msg;
    setTimeout(() => (copyContextBtn.innerHTML = origText), 2000);
  }

  // Handle Clipboard Image Paste in API Mode Input (Ctrl+V)
  if (promptInput) {
    promptInput.addEventListener("paste", async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.indexOf("image") !== -1) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              capturedImageDataUrl = event.target.result;
              if (imagePreview) imagePreview.src = capturedImageDataUrl;
              if (imagePreviewContainer) imagePreviewContainer.classList.remove("hidden");
              if (previewLabel) previewLabel.textContent = `Pasted Image Attached (${file.name || "Clipboard Image"})`;
            };
            reader.readAsDataURL(file);
          }
          break;
        }
      }
    });
  }

  // Handle Drag & Drop Image onto Input Box in API Mode
  if (inputBox) {
    inputBox.addEventListener("dragover", (e) => {
      e.preventDefault();
      inputBox.style.borderColor = "var(--g-blue)";
    });
    inputBox.addEventListener("dragleave", () => {
      inputBox.style.borderColor = "";
    });
    inputBox.addEventListener("drop", (e) => {
      e.preventDefault();
      inputBox.style.borderColor = "";
      const files = e.dataTransfer?.files;
      if (files && files[0] && files[0].type.startsWith("image/")) {
        const file = files[0];
        const reader = new FileReader();
        reader.onload = (event) => {
          capturedImageDataUrl = event.target.result;
          if (imagePreview) imagePreview.src = capturedImageDataUrl;
          if (imagePreviewContainer) imagePreviewContainer.classList.remove("hidden");
          if (previewLabel) previewLabel.textContent = `Dropped Image Attached (${file.name})`;
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // Handle Mode Chips
  modeChips.forEach((chip) => {
    chip.addEventListener("click", async () => {
      modeChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeMode = chip.getAttribute("data-mode");

      if (activeMode === "multi") {
        await openMultiTabSelector();
      } else {
        await loadContext();
      }
    });
  });

  async function loadContext(autoCapture = false) {
    extractedContext = null;

    if (activeMode === "fullpage" || activeMode === "viewport") {
      if (captureBtn) captureBtn.classList.remove("hidden");
      const isFull = activeMode === "fullpage";
      if (captureBtnText) {
        captureBtnText.textContent = isFull ? "Capture & Copy" : "Capture Viewport";
      }
      if (autoCapture) {
        await performTabCapture(isFull);
      }
      return;
    } else {
      if (captureBtn) captureBtn.classList.add("hidden");
      if (imagePreviewContainer) imagePreviewContainer.classList.add("hidden");
    }

    if (activeMode === "none") {
      setStatus("No page context attached");
      return;
    }

    setStatus("Loading context...");

    try {
      if (activeMode === "current" || activeMode === "selection") {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.id) {
          setStatus("No active tab found");
          return;
        }

        if (!isScriptableUrl(tab.url)) {
          setStatus(`Restricted page: ${tab.title || "Chrome System Page"}`);
          return;
        }

        const data = await extractTabInfo(tab.id);
        if (!data) {
          setStatus(`Unable to extract: ${tab.title || "Restricted Tab"}`);
          return;
        }

        if (activeMode === "selection") {
          if (!data.selection) {
            setStatus("No text currently selected on page");
            extractedContext = { title: data.title, url: data.url, text: "" };
          } else {
            extractedContext = { title: data.title, url: data.url, text: data.selection };
            setStatus(`Selection: ${data.title.slice(0, 18)}... (${data.selection.length} chars)`);
          }
        } else {
          extractedContext = data;
          setStatus(`Tab: ${data.title.slice(0, 18)}... (~${Math.round(data.text.length / 5)} words)`);
        }
      } else if (activeMode === "multi") {
        if (selectedTabIds.length === 0) {
          setStatus("No tabs selected. Click to select tabs.");
          return;
        }

        const tabDataPromises = selectedTabIds.map((id) => extractTabInfo(id));
        const results = await Promise.all(tabDataPromises);
        const validResults = results.filter(Boolean);

        if (validResults.length === 0) {
          setStatus("Selected tabs could not be extracted (System pages)");
          return;
        }

        const combinedText = validResults
          .map((item, idx) => `--- TAB ${idx + 1}: ${item.title} (${item.url}) ---\n${item.text}`)
          .join("\n\n");

        extractedContext = {
          title: `${validResults.length} Tabs Combined`,
          url: "Multi-tab selection",
          text: combinedText
        };

        setStatus(`Multi-tab: ${validResults.length} tabs (~${Math.round(combinedText.length / 5)} words)`);
      }
    } catch (err) {
      console.error("Error loading context:", err);
      setStatus("Failed to load page context");
    }
  }

  // Scripting Helper
  async function extractTabInfo(tabId) {
    try {
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (!tab || !isScriptableUrl(tab.url)) return null;

      const [execResult] = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: () => {
          return {
            title: document.title || "",
            url: window.location.href || "",
            selection: window.getSelection()?.toString()?.trim() || "",
            text: document.body?.innerText?.replace(/\s+/g, " ")?.trim()?.slice(0, 15000) || ""
          };
        }
      });
      return execResult?.result || null;
    } catch (err) {
      return null;
    }
  }

  // Multi-Tab Modal
  async function openMultiTabSelector() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    if (!tabListContainer) return;
    tabListContainer.innerHTML = "";

    tabs.forEach((tab) => {
      const canScript = isScriptableUrl(tab.url);
      const isChecked = selectedTabIds.includes(tab.id) && canScript;
      const div = document.createElement("div");
      div.className = "tab-item";
      div.innerHTML = `
        <input type="checkbox" id="tab-${tab.id}" value="${tab.id}" ${isChecked ? "checked" : ""} ${!canScript ? "disabled" : ""}>
        <label for="tab-${tab.id}" class="tab-title" style="${!canScript ? "opacity: 0.5;" : ""}">
          ${escapeHtml(tab.title || tab.url)} ${!canScript ? "<em>(Restricted)</em>" : ""}
        </label>
      `;
      tabListContainer.appendChild(div);
    });

    if (multiTabModal) multiTabModal.classList.remove("hidden");
  }

  if (closeMultiTabBtn) {
    closeMultiTabBtn.addEventListener("click", () => {
      if (multiTabModal) multiTabModal.classList.add("hidden");
    });
  }
  if (selectAllTabsBtn) {
    selectAllTabsBtn.addEventListener("click", () => {
      if (tabListContainer) {
        tabListContainer.querySelectorAll('input[type="checkbox"]:not(:disabled)').forEach((cb) => (cb.checked = true));
      }
    });
  }
  if (deselectAllTabsBtn) {
    deselectAllTabsBtn.addEventListener("click", () => {
      if (tabListContainer) {
        tabListContainer.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = false));
      }
    });
  }

  if (confirmMultiTabBtn) {
    confirmMultiTabBtn.addEventListener("click", async () => {
      if (tabListContainer) {
        const checkboxes = tabListContainer.querySelectorAll('input[type="checkbox"]:checked');
        selectedTabIds = Array.from(checkboxes).map((cb) => parseInt(cb.value, 10));
      }
      if (multiTabModal) multiTabModal.classList.add("hidden");
      await loadContext(true);
    });
  }

  // Settings Modal Handlers
  if (settingsBtn) {
    settingsBtn.addEventListener("click", () => {
      if (settingsModal) settingsModal.classList.remove("hidden");
    });
  }
  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener("click", () => {
      if (settingsModal) settingsModal.classList.add("hidden");
    });
  }
  if (saveApiKeyBtn) {
    saveApiKeyBtn.addEventListener("click", async () => {
      if (!apiKeyInput) return;
      const key = apiKeyInput.value.trim();
      if (!key) {
        showStatus("Please enter a valid API key.", "error");
        return;
      }
      apiKey = key;
      if (modelSelect) selectedModel = modelSelect.value;
      await chrome.storage.local.set({ 
        geminiApiKey: apiKey,
        geminiModel: selectedModel
      });
      showStatus("Settings saved successfully!", "success");
      await fetchAvailableModels();
      setTimeout(() => {
        if (settingsModal) settingsModal.classList.add("hidden");
        if (apiStatus) apiStatus.textContent = "";
      }, 1000);
    });
  }

  if (modelSelect) {
    modelSelect.addEventListener("change", async () => {
      selectedModel = modelSelect.value;
      await chrome.storage.local.set({ geminiModel: selectedModel });
    });
  }

  function showStatus(msg, type) {
    if (apiStatus) {
      apiStatus.textContent = msg;
      apiStatus.className = `status-msg ${type}`;
    }
  }

  // Quick Action Handlers (API Mode)
  quickBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.getAttribute("data-action");
      let promptText = "";
      switch (action) {
        case "summarize":
          promptText = "Provide a concise executive summary of this screenshot/page with main points.";
          break;
        case "keypoints":
          promptText = "List the top 5 key takeaways and highlights from this visual screenshot in bullet points.";
          break;
        case "explain":
          promptText = "Explain the core visual and text content shown in this screenshot.";
          break;
        case "actionitems":
          promptText = "Extract any actionable tasks, recommendations, or key decisions visible in this image.";
          break;
      }
      handleSend(promptText);
    });
  });

  // Send Message Logic (API Mode)
  if (sendBtn) {
    sendBtn.addEventListener("click", () => {
      if (!promptInput) return;
      const text = promptInput.value.trim();
      if (text || capturedImageDataUrl) {
        handleSend(text || "Please analyze this image.");
        promptInput.value = "";
        promptInput.style.height = "auto";
      }
    });
  }

  if (promptInput) {
    promptInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (sendBtn) sendBtn.click();
      }
    });
  }

  async function handleSend(userPrompt) {
    if (!apiKey) {
      appendMessage("system", "⚠️ Please set your Gemini API Key first by clicking the ⚙️ settings icon.");
      if (settingsModal) settingsModal.classList.remove("hidden");
      return;
    }

    if (welcomeCard) welcomeCard.style.display = "none";

    let displayPrompt = userPrompt;
    let imageForDisplay = null;

    if (capturedImageDataUrl) {
      imageForDisplay = capturedImageDataUrl;
    }

    appendMessage("user", displayPrompt, imageForDisplay);

    const activeImage = capturedImageDataUrl;
    capturedImageDataUrl = null;
    if (imagePreview) imagePreview.src = "";
    if (imagePreviewContainer) imagePreviewContainer.classList.add("hidden");

    // Create live response placeholder for SSE streaming
    const geminiMsgObj = createLiveMessageElement("gemini");
    const bubbleTextNode = geminiMsgObj.textNode;

    try {
      let accumulatedText = "";
      await streamGeminiMultimodalApi(userPrompt, activeImage, (chunkText) => {
        accumulatedText = chunkText;
        bubbleTextNode.innerHTML = formatMarkdown(accumulatedText);
        autoScrollToBottom();
      });

      // Save complete message into chat history
      apiChatHistory.push({ sender: "gemini", text: accumulatedText, timestamp: Date.now() });
      chrome.storage.local.set({ apiChatHistory });
    } catch (err) {
      bubbleTextNode.innerHTML = formatMarkdown(`❌ Error: ${err.message || "Failed to stream Gemini API response."}`);
      autoScrollToBottom();
    }
  }

  // Real-Time SSE Streamer (:streamGenerateContent)
  async function streamGeminiMultimodalApi(promptText, imageAttachment, onChunk) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:streamGenerateContent?alt=sse&key=${apiKey}`;

    const parts = [];

    if (imageAttachment) {
      const base64Data = imageAttachment.replace(/^data:image\/(png|jpeg|webp);base64,/, "");
      parts.push({
        inline_data: {
          mime_type: "image/png",
          data: base64Data
        }
      });
    }

    if (extractedContext && extractedContext.text && activeMode !== "fullpage" && activeMode !== "viewport") {
      parts.push({
        text: `CONTEXT FROM USER PAGE(S):\nTitle: ${extractedContext.title}\nURL: ${extractedContext.url}\n\nCONTENT:\n${extractedContext.text}\n\n-------------------`
      });
    }

    parts.push({ text: promptText });

    const payload = { contents: [{ parts }] };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `HTTP ${res.status} ${res.statusText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let accumulatedText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") continue;
          try {
            const data = JSON.parse(jsonStr);
            const chunkText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (chunkText) {
              accumulatedText += chunkText;
              onChunk(accumulatedText);
            }
          } catch (e) {
            // Ignore partial JSON chunks
          }
        }
      }
    }

    return accumulatedText;
  }

  // Create message element for live streaming
  function createLiveMessageElement(sender) {
    const msgDiv = document.createElement("div");
    msgDiv.className = `message ${sender}`;

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    const textNode = document.createElement("div");
    textNode.innerHTML = `<span class="dot-flashing"></span> <em>Thinking...</em>`;
    bubble.appendChild(textNode);

    const meta = document.createElement("div");
    meta.className = "message-meta";
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    meta.innerHTML = `<span>${timeStr}</span>`;

    if (sender === "gemini") {
      const copyBtn = document.createElement("button");
      copyBtn.className = "copy-btn";
      copyBtn.textContent = "📋 Copy";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(textNode.innerText);
        copyBtn.textContent = "✓ Copied";
        setTimeout(() => (copyBtn.textContent = "📋 Copy"), 1500);
      });
      meta.appendChild(copyBtn);
    }

    msgDiv.appendChild(bubble);
    msgDiv.appendChild(meta);
    if (chatStream) chatStream.appendChild(msgDiv);
    autoScrollToBottom();

    return { msgDiv, bubble, textNode };
  }

  // Render UI Messages & Persist API Chat History
  function appendMessage(sender, text, imageUrl = null) {
    if (!chatStream) return;
    apiChatHistory.push({ sender, text, imageUrl, timestamp: Date.now() });
    chrome.storage.local.set({ apiChatHistory });

    renderMessageItem(sender, text, imageUrl);
  }

  function restoreApiChatHistory() {
    if (!apiChatHistory || apiChatHistory.length === 0) return;
    if (welcomeCard) welcomeCard.style.display = "none";
    apiChatHistory.forEach((msg) => {
      renderMessageItem(msg.sender, msg.text, msg.imageUrl);
    });
    autoScrollToBottom();
  }

  function renderMessageItem(sender, text, imageUrl = null) {
    const msgDiv = document.createElement("div");
    msgDiv.className = `message ${sender}`;

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    if (imageUrl) {
      const img = document.createElement("img");
      img.onload = () => autoScrollToBottom();
      img.src = imageUrl;
      bubble.appendChild(img);
    }

    const textNode = document.createElement("div");
    textNode.innerHTML = formatMarkdown(text);
    bubble.appendChild(textNode);

    const meta = document.createElement("div");
    meta.className = "message-meta";
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    meta.innerHTML = `<span>${timeStr}</span>`;

    if (sender === "gemini") {
      const copyBtn = document.createElement("button");
      copyBtn.className = "copy-btn";
      copyBtn.textContent = "📋 Copy";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(text);
        copyBtn.textContent = "✓ Copied";
        setTimeout(() => (copyBtn.textContent = "📋 Copy"), 1500);
      });
      meta.appendChild(copyBtn);
    }

    msgDiv.appendChild(bubble);
    msgDiv.appendChild(meta);
    chatStream.appendChild(msgDiv);
    autoScrollToBottom();
  }

  // Full-featured Markdown Formatter
  function formatMarkdown(str) {
    if (!str) return "";
    let html = escapeHtml(str);

    // Code blocks
    html = html.replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>");
    // Inline code
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Horizontal rules
    html = html.replace(/^---$/gm, "<hr>");
    // Headings
    html = html.replace(/^### (.*$)/gm, "<h3>$1</h3>");
    html = html.replace(/^## (.*$)/gm, "<h2>$1</h2>");
    html = html.replace(/^# (.*$)/gm, "<h1>$1</h1>");
    // Bold
    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    // Italic
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    // Bullet lists
    html = html.replace(/^\* (.*$)/gm, "<li>$1</li>");
    html = html.replace(/^- (.*$)/gm, "<li>$1</li>");
    // Wrap consecutive li into ul
    html = html.replace(/(<li>.*<\/li>)/g, "<ul>$1</ul>");
    html = html.replace(/<\/ul>\s*<ul>/g, "");

    // Line breaks
    html = html.replace(/\n\n/g, "<br><br>");
    html = html.replace(/\n/g, "<br>");

    return html;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Instant Launch (<50ms startup time)
  await loadContext(false);
});
