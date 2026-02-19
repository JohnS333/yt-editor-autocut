# YouTube Auto-Cutter Extension

A Chrome/Edge browser extension that automates the entire workflow for cutting silent sections from YouTube Studio videos. Download audio, analyze for silence, and apply cuts automatically via UI automation.

## 🎯 Features

- **Step 1: Download Audio** - Automatically downloads video audio via Cobalt API with fallback options
- **Step 2: Analyze Audio** - Detects silent sections with Web Audio API and customizable parameters:
  - Volume threshold (dB)
  - Minimum silence duration (seconds)
  - Padding for buffer zones around audio peaks
- **Step 3: Apply Cuts** - UI automation applies cuts directly in YouTube Studio with:
  - Pause/Resume functionality (handles 100+ cuts)
  - Auto-pause on tab-out detection
  - Memory cleanup to prevent browser crashes
  - Real-time status updates
  - Automatic navigation to Trim & Cut screen
- **Cut Data Export**: View, copy, and download cut data as JSON
- **Minimize/Restore**: Collapsible panel that stays out of your way
- **Settings Persistence**: Your preferences are saved locally

## 📋 Requirements

- Google Chrome or Microsoft Edge browser (Manifest V3)
- YouTube Studio access
- Videos uploaded to your YouTube channel
- FFmpeg installed (optional, for audio download fallback)

## 🚀 Installation

### Load as Unpacked Extension (Developer Mode)

1. **Open Extension Management**:
   - **Chrome**: Navigate to `chrome://extensions/`
   - **Edge**: Navigate to `edge://extensions/`

2. **Enable Developer Mode**:
   - Toggle the "Developer mode" switch in the top-right corner

3. **Load the Extension**:
   - Click "Load unpacked"
   - Navigate to and select the `yt-editor-autocut` folder
   - The extension should now appear in your extensions list

4. **Pin the Extension** (Optional):
   - Click the puzzle icon in the browser toolbar
   - Find "YouTube Auto-Cutter" and click the pin icon

## 📖 How to Use

### Complete Workflow

#### **Step 1: Download Audio**
1. Go to [YouTube Studio](https://studio.youtube.com/) and open the editor for your video
2. In the Auto-Cutter panel (top-right), click **"📥 Download Video Audio"**
3. Browser will download the audio file (MP3 format)
4. Save it for Step 2 analysis

**Fallback Options:**
- If auto-download fails, copy the command from the popup and run: `yt-dlp -x --audio-format mp3 "URL"`
- Or visit [cobalt.tools](https://cobalt.tools), [y2mate.com](https://y2mate.com), or [savefrom.net](https://savefrom.net)

#### **Step 2: Analyze Audio**
1. In the Auto-Cutter panel, configure analysis settings:
   - **Volume Threshold**: -49 dB (default) - detect audio below this level as silence
   - **Min Silence Duration**: 1.5s (default) - minimum duration to create a cut
   - **Padding**: 0.5s (default) - buffer zone before/after silence to preserve context
2. Click **"🔍 Analyze Audio File"**
3. Select the downloaded audio file
4. Wait for analysis to complete (shows progress %)
5. View the JSON output with detected cuts and copy/download for your records

#### **Step 3: Apply Cuts**
1. Load the cuts from Step 2:
   - Paste the JSON output into the "Paste JSON from Step 2" field
   - Click **"📥 Load Cuts from JSON"**
2. Click **"Apply Cuts (X)"** where X is the number of cuts detected
3. Extension automatically navigates to Trim & Cut screen if needed
4. Cuts are applied via UI automation with real-time progress
5. **⚠️ Warning**: Do NOT click on the timeline while cuts are applying
6. Pause at any time with **"⏸ Pause Applying Cuts"** button
7. Resume later with **"▶️ Continue Applying Cuts"** button
8. After completion, refresh the page to see the updated timeline

### Settings Explained

#### Volume Threshold (dB)
- **Default**: -49 dB
- **Range**: Typically -60 to -20 dB
- **Lower values** (e.g., -60): More sensitive, catches quieter sections
- **Higher values** (e.g., -30): Less sensitive, only catches very quiet sections
- **Tip**: Start at -49 and adjust based on your audio content

#### Min Silence Duration (seconds)
- **Default**: 1.5 seconds
- **Range**: 0.1 to 5.0 seconds
- **Use cases**:
  - **0.5-1.0s**: Fast-paced content, removes brief pauses
  - **1.5-2.0s**: Lectures/talks, preserves natural pauses
  - **2.0+s**: Only removes long silences

#### Padding (seconds)
- **Default**: 0.5 seconds
- **Range**: 0.0 to 1.0 seconds
- **Purpose**: Adds buffer time before/after detected silence to avoid cutting into speech
- **Tip**: Increase if cuts are too close to actual audio

## 🛠️ Technical Details

### Architecture

- **Manifest V3**: Modern extension standard for Chrome/Edge
- **Content Script**: Injected into YouTube Studio for DOM automation
- **Web Audio API**: Processes audio in 10MB chunks with 20Hz sampling
- **UI Automation**: Direct DOM manipulation with synthetic mouse events for Web Components
- **Memory Management**: Periodic cleanup every 25 cuts to handle 100+ cuts

### Files Structure

```
yt-editor-autocut/
├── manifest.json          # Extension configuration
├── content.js            # Main automation & analysis logic (~1950 lines)
├── popup.html            # Settings UI
├── popup.js              # Settings logic
├── background.js         # Background service worker
├── icons/
│   ├── icon16.svg       # 16x16 icon
│   ├── icon48.svg       # 48x48 icon
│   └── icon128.svg      # 128x128 icon
└── README.md            # This file
```

### How It Works

**Step 1 - Audio Download:**
- Uses Cobalt API to fetch direct download link from YouTube
- Falls back to manual methods if API rate-limited

**Step 2 - Audio Analysis:**
- Decodes audio chunks using Web Audio API
- Calculates RMS volume and converts to dB for each sample
- Identifies continuous silence segments below threshold
- Applies padding to create cut boundaries
- Exports detected sections as JSON

**Step 3 - Cut Application:**
- Navigates to Trim & Cut screen if needed
- For each cut:
  1. Clicks "New Cut" to initialize
  2. Fills start/end timestamps (H:MM:SS:FF format at 60fps)
  3. Clicks checkmark to confirm
  4. Moves playhead to start of next cut
  5. Repeats for next cut
- Monitors for user pause or tab-out events
- Automatically pauses and shows Continue button if needed
- Cleans up hidden DOM elements periodically to prevent memory issues

### Limitations & Considerations

- **YouTube DOM Changes**: Extension may break if YouTube Studio interface changes significantly
- **Browser Memory**: Hard limit around 170-200 cuts per session (YouTube Studio architectural limit)
- **Automation Speed**: Each cut takes ~1-2 seconds depending on browser performance
- **Tab-Out Handling**: Auto-pauses when you switch tabs; just click Continue to resume

## 🔧 Troubleshooting

### Extension Not Appearing
- Verify you're on YouTube Studio editor: `studio.youtube.com`
- Refresh the page after loading the extension
- Check browser console (F12 → Console) for errors

### Audio Download Fails
- API rate limits may apply; wait a few minutes and retry
- Use fallback method: yt-dlp or online tools (see Step 1)
- Ensure video URL is correct and public/unlisted

### Analysis Shows No Cuts
- Audio may not have significant silent sections
- Try lowering Volume Threshold to -60 dB (more sensitive)
- Increase Min Silence Duration to 2.0s if false positives occur
- Check audio file in Audacity to verify silent sections exist

### Cuts Stop Applying Midway
- Browser may have hit memory limit (170+ cuts)
- Click "Continue" button to resume from where it paused
- Refresh page if Continue doesn't work
- Consider breaking into multiple batches (100-150 cuts at a time)

### Continue Button Doesn't Work
- Ensure you're still on the Trim & Cut screen
- Check browser console for error messages
- Try refreshing the page and reloading the JSON

## 🚧 Future Enhancements

- Batch processing for multiple videos
- Visual timeline preview of detected cuts
- Advanced audio processing (noise removal, normalization)
- Export to video editing software formats
- Real-time audio visualization

## 📄 License

This project is provided as-is for educational and personal use.

## ⚠️ Disclaimer

This extension is not affiliated with, endorsed by, or officially connected to YouTube or Google. Use at your own risk. Always review your original video before publishing cuts. This tool automates but doesn't replace human judgment.

## 📞 Support

For issues:
1. Check the troubleshooting section above
2. Review browser console (F12) for error messages
3. Verify you're using the latest version of Chrome/Edge

---

**Happy cutting! 🎬✂️**
