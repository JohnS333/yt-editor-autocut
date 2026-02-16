# YouTube Auto-Cutter Extension

A Chrome/Edge browser extension that helps apply cuts to YouTube Studio videos at specified timestamps.

## 🎯 Features

- **Manual Timestamp Entry**: Enter cut timestamps directly
- **API Integration**: Automatically applies cuts via YouTube Studio's API
- **Cut Data Export**: View and export cut data as JSON
- **Minimize/Restore**: Collapsible panel that stays out of your way
- **Settings Persistence**: Your preferences are saved

## ⚠️ Important Note

Due to browser security (CORS), this extension **cannot automatically analyze video audio**. YouTube serves videos from different domains which blocks direct audio access. 

**To find silent sections, use:**
- Desktop audio editors (Audacity, Adobe Audition, etc.)
- Online tools that can analyze audio
- Manual review of your video

The extension will then **apply those cuts automatically** to your YouTube video.

## 📋 Requirements

- Google Chrome or Microsoft Edge browser
- YouTube Studio access
- Videos uploaded to your YouTube channel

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

### Step 1: Open YouTube Studio Editor

1. Go to [YouTube Studio](https://studio.youtube.com/)
2. Select a video from your content
3. Click "Editor" in the left sidebar
4. You should see the video editor interface

### Step 2: Configure Settings (Optional)

1. Click the extension icon in your browser toolbar
2. Adjust settings as needed:
   - **Volume Threshold**: Audio level in dB below which is considered silent (default: -40 dB)
   - **Min Silence Duration**: Minimum length of silence to create a cut (default: 0.5 seconds)
   - **Padding**: Time to preserve before/after detected silence (default: 0.1 seconds)
3. Click "Save Settings"

### Step 3: Enter Cut Timestamps

1. On the YouTube Studio editor page, the Auto-Cutter panel appears in the top-right
2. Click **"Enter Cut Timestamps"**
3. Enter your silent section timestamps in the format:
   ```
   5.2-8.7
   15.0-18.5
   42.3-45.1
   ```
   (One per line, START-END in seconds)
4. Click OK

### Step 4: Apply Cuts

1. Review the cut count shown in the panel
2. Click **"Apply Cuts"**
3. Cuts are applied automatically via YouTube's API
4. Refresh the page to see the updated timeline

## 🔍 How to Find Silent Sections

Since the extension can't analyze audio directly (CORS limitation), use these tools:

### Audacity (Free)
1. Import your video audio
2. Analyze → Silence Finder
3. Export timestamps

### Adobe Audition
1. Open audio file
2. Use Amplitude Statistics
3. Note silent section timestamps

### Online Tools
- TuneBat Silence Remover
- Audio Trimmer silence detection
- FFmpeg silence detect command

### Understanding the Settings

#### Volume Threshold (dB)
- **Range**: Typically -50 to -30 dB
- **Default**: -40 dB
- **Lower values** (e.g., -50): More sensitive, catches quieter sections
- **Higher values** (e.g., -30): Less sensitive, only catches very quiet sections

#### Min Silence Duration (seconds)
- **Range**: 0.1 to 5.0 seconds
- **Default**: 0.5 seconds
- **Use cases**:
  - **0.3-0.5s**: Good for fast-paced content, removing brief pauses
  - **1.0-2.0s**: Better for lectures/talks, keeping natural pauses

#### Padding (seconds)
- **Range**: 0.0 to 1.0 seconds
- **Default**: 0.1 seconds
- **Purpose**: Adds buffer time before/after silence to avoid abrupt cuts

## 🛠️ Technical Details

### Files Structure

```
yt-editor-autocut/
├── manifest.json          # Extension configuration
├── content.js            # Main audio analysis logic
├── popup.html            # Settings UI
├── popup.js              # Settings logic
├── background.js         # Background service worker
├── create_icons.py       # Icon generator script
├── icons/
│   ├── icon16.png       # 16x16 icon
│   ├── icon48.png       # 48x48 icon
│   └── icon128.png      # 128x128 icon
└── README.md            # This file
```

### How It Works

1. **Content Script Injection**: When you visit a YouTube Studio editor page, `content.js` is automatically injected
2. **Audio Context Creation**: Uses Web Audio API to create an AudioContext and connect to the video element
3. **Volume Sampling**: Samples audio at 10 Hz, calculating RMS volume and converting to dB
4. **Silent Section Detection**: Identifies continuous segments below the threshold for the minimum duration
5. **Data Export**: Compiles timestamps and exports as downloadable JSON

### Limitations

- **Manual Cut Application**: Due to YouTube Studio's complex DOM and lack of public API, cuts must be applied manually
- **Analysis Speed**: Analysis happens in real-time as the video plays (sped up via programmatic seeking)
- **Browser Security**: Some browsers may require user gesture to access audio context

## 🔧 Troubleshooting

### Extension Not Appearing
- Verify you're on the correct URL: `https://studio.youtube.com/video/*/editor`
- Refresh the page after loading the extension
- Check browser console (F12) for errors

### No Audio Detected
- Ensure the video has audio
- Try adjusting the volume threshold to a lower value (e.g., -50 dB)
- Check that your browser allows audio access

### Analysis Stuck
- Refresh the page and try again
- Check browser console for error messages
- Ensure video is fully loaded before analyzing

## 🚧 Future Enhancements

- Automatic cut application (if YouTube Studio API becomes available)
- Visual timeline preview of detected silent sections
- Batch processing for multiple videos
- Export to other video editing formats (Adobe Premiere, DaVinci Resolve)
- Real-time visualization of audio levels

## 📄 License

This project is provided as-is for educational and personal use.

## 🤝 Contributing

Feel free to fork this project and submit pull requests with improvements!

## ⚠️ Disclaimer

This extension is not affiliated with, endorsed by, or officially connected to YouTube or Google. Use at your own risk. Always review detected cuts before applying them to your videos.

## 📞 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review browser console for error messages
3. Ensure you're using the latest version of Chrome/Edge

---

**Happy editing! 🎬✂️**
