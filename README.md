# Ask Gemini for Linux

Ask Gemini is a Chrome Extension built with Manifest V3 and the native Chrome Side Panel API that brings the Google Gemini side panel experience to Linux builds of Google Chrome and Chromium-based browsers.

## Overview

On Linux distributions, Google Chrome does not ship with the native integrated Ask Gemini side panel feature available on other platforms. This extension resolves that limitation by providing a side panel interface with support for Google Account authentication and direct Gemini Developer API access.

## Features

- **Google Account Integration:** Access `gemini.google.com` directly within the Chrome side panel using your active logged-in Google account with full chat history and Gemini Advanced capabilities.
- **Gemini Developer API Mode:** Direct integration using a Google AI Studio API key with real-time response streaming for supported Gemini models.
- **Full-Page Screenshot Stitching:** Capture top-to-bottom screenshots of long web pages via automatic slice-by-slice scrolling, copied directly to the system clipboard for easy pasting into Gemini.
- **Multi-Tab Context Extraction:** Extract web content or screenshots from active tabs, selected text, or multiple open tabs simultaneously.
- **Multimodal Image Support:** Paste images directly from the system clipboard (Ctrl+V) or drag and drop image files directly into the API prompt input box.
- **Neural Expressive Styling:** Dark theme styled with Google Sans Flex typography and vector SVG icons designed for low-friction desktop use.

## Installation

1. Clone or download the repository:
   ```bash
   git clone https://github.com/bloodcrane/Ask-Gemini-Linux.git
   ```

2. Open Google Chrome or any Chromium-based web browser.
3. Navigate to `chrome://extensions/` in the address bar.
4. Enable **Developer mode** using the toggle switch in the top-right corner.
5. Click **Load unpacked** in the top-left menu.
6. Select the `Ask-Gemini-Linux` project directory.
7. Pin **Ask Gemini** from the Chrome extension toolbar.

## Usage

1. **Open the Side Panel:** Click the Ask Gemini extension icon in your browser toolbar.
2. **Select Mode:**
   - **Google Account Mode:** Use the embedded Gemini web application authenticated through your existing Google session.
   - **Gemini API Mode:** Switch to API mode via the header toggle, enter your Google AI Studio API key and preferred model in API Settings, and interact directly with real-time response streaming.
3. **Capture Web Content:** Click **Capture & Copy** to take a full-page scroll screenshot of the active tab. The resulting image is copied to your clipboard.

## Project Structure

```text
├── manifest.json         # Extension manifest and permissions
├── background.js          # Service worker for side panel management
├── gemini-content.js      # Content script for Gemini session tracking
├── rules.json             # DeclarativeNetRequest framing rules
├── sidepanel.html         # Side panel markup
├── sidepanel.css          # Dark interface styles
├── sidepanel.js           # Main application and API streaming logic
├── icons/                 # SVG and PNG icons
├── LICENSE                # License details
└── README.md              # Documentation
```

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for details.
