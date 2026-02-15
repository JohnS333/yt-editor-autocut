// YouTube Auto-Cutter Content Script
// Analyzes video audio and detects silent sections for automatic cutting

class YouTubeAutoCutter {
  constructor() {
    this.isAnalyzing = false;
    this.silentSections = [];
    this.settings = {
      volumeThreshold: -40, // dB threshold
      minSilenceDuration: 0.5, // seconds
      padding: 0.1 // seconds to keep before/after silence
    };
    this.controlPanel = null;
    this.init();
  }

  async init() {
    // Load settings from storage
    const stored = await chrome.storage.sync.get(['volumeThreshold', 'minSilenceDuration', 'padding']);
    if (stored.volumeThreshold) this.settings.volumeThreshold = stored.volumeThreshold;
    if (stored.minSilenceDuration) this.settings.minSilenceDuration = stored.minSilenceDuration;
    if (stored.padding) this.settings.padding = stored.padding;

    // Wait for YouTube Studio page to load
    this.waitForEditor();
  }

  waitForEditor() {
    // Check if we're on the editor page and it's loaded
    const checkInterval = setInterval(() => {
      const video = document.querySelector('video');
      if (video) {
        clearInterval(checkInterval);
        this.injectControlPanel();
      }
    }, 1000);
  }

  injectControlPanel() {
    // Create a control panel UI
    this.controlPanel = document.createElement('div');
    this.controlPanel.id = 'yt-autocutter-panel';
    this.controlPanel.innerHTML = `
      <div style="position: fixed; top: 100px; right: 20px; background: #282828; border: 2px solid #3ea6ff; 
                  border-radius: 8px; padding: 15px; z-index: 10000; font-family: 'Roboto', sans-serif; 
                  color: #fff; width: 280px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
        <h3 style="margin: 0 0 15px 0; font-size: 16px; color: #3ea6ff;">🎬 Auto-Cutter</h3>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-size: 12px;">Volume Threshold (dB):</label>
          <input type="number" id="threshold-input" value="${this.settings.volumeThreshold}" 
                 style="width: 100%; padding: 5px; background: #181818; border: 1px solid #3ea6ff; 
                        color: #fff; border-radius: 4px;" />
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-size: 12px;">Min Silence Duration (s):</label>
          <input type="number" id="duration-input" value="${this.settings.minSilenceDuration}" 
                 step="0.1" style="width: 100%; padding: 5px; background: #181818; border: 1px solid #3ea6ff; 
                        color: #fff; border-radius: 4px;" />
        </div>
        
        <button id="analyze-btn" style="width: 100%; padding: 10px; background: #3ea6ff; border: none; 
                                        color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                        margin-bottom: 10px;">
          Analyze Audio
        </button>
        
        <button id="apply-cuts-btn" style="width: 100%; padding: 10px; background: #065fd4; border: none; 
                                           color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                           margin-bottom: 10px;" disabled>
          Apply Cuts (<span id="cut-count">0</span>)
        </button>
        
        <div id="status-message" style="font-size: 11px; color: #aaa; margin-top: 10px; min-height: 20px;"></div>
        
        <button id="close-panel-btn" style="position: absolute; top: 10px; right: 10px; background: transparent; 
                                             border: none; color: #aaa; cursor: pointer; font-size: 18px;">×</button>
      </div>
    `;

    document.body.appendChild(this.controlPanel);

    // Add event listeners
    document.getElementById('analyze-btn').addEventListener('click', () => this.analyzeAudio());
    document.getElementById('apply-cuts-btn').addEventListener('click', () => this.applyCuts());
    document.getElementById('close-panel-btn').addEventListener('click', () => this.controlPanel.remove());
    
    document.getElementById('threshold-input').addEventListener('change', (e) => {
      this.settings.volumeThreshold = parseFloat(e.target.value);
      chrome.storage.sync.set({ volumeThreshold: this.settings.volumeThreshold });
    });
    
    document.getElementById('duration-input').addEventListener('change', (e) => {
      this.settings.minSilenceDuration = parseFloat(e.target.value);
      chrome.storage.sync.set({ minSilenceDuration: this.settings.minSilenceDuration });
    });
  }

  updateStatus(message) {
    const statusEl = document.getElementById('status-message');
    if (statusEl) statusEl.textContent = message;
  }

  async analyzeAudio() {
    if (this.isAnalyzing) {
      this.updateStatus('Analysis already in progress...');
      return;
    }

    const video = document.querySelector('video');
    if (!video) {
      this.updateStatus('Error: Video not found');
      return;
    }

    this.isAnalyzing = true;
    this.silentSections = [];
    this.updateStatus('Analyzing audio...');
    document.getElementById('analyze-btn').textContent = 'Analyzing...';
    document.getElementById('analyze-btn').disabled = true;

    try {
      // Create audio context
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContext.createMediaElementSource(video);
      const analyser = audioContext.createAnalyser();
      const destination = audioContext.createMediaStreamDestination();
      
      // Connect nodes
      source.connect(analyser);
      analyser.connect(destination);
      source.connect(audioContext.destination); // Keep audio playing

      analyser.fftSize = 2048;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      // Calculate volume over time
      const sampleRate = 10; // samples per second
      const sampleInterval = 1000 / sampleRate;
      const videoDuration = video.duration;
      
      let currentTime = video.currentTime;
      const originalTime = currentTime;
      video.currentTime = 0;

      const volumeData = [];
      let sampleIndex = 0;

      await new Promise((resolve) => {
        const sampleAudio = () => {
          if (video.currentTime >= videoDuration) {
            resolve();
            return;
          }

          // Get frequency data
          analyser.getByteFrequencyData(dataArray);
          
          // Calculate RMS (Root Mean Square) volume
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i] * dataArray[i];
          }
          const rms = Math.sqrt(sum / bufferLength);
          
          // Convert to dB (approximate)
          const db = 20 * Math.log10(rms / 255);
          
          volumeData.push({
            time: video.currentTime,
            db: db
          });

          sampleIndex++;
          
          // Update progress
          const progress = Math.round((video.currentTime / videoDuration) * 100);
          this.updateStatus(`Analyzing: ${progress}%`);

          // Skip forward
          video.currentTime += 1 / sampleRate;
          
          setTimeout(sampleAudio, sampleInterval);
        };

        video.addEventListener('seeked', function onSeeked() {
          sampleAudio();
          video.removeEventListener('seeked', onSeeked);
        }, { once: true });
        
        video.currentTime = 0;
      });

      // Restore original time
      video.currentTime = originalTime;

      // Find silent sections
      this.findSilentSections(volumeData);

      // Update UI
      document.getElementById('cut-count').textContent = this.silentSections.length;
      document.getElementById('apply-cuts-btn').disabled = this.silentSections.length === 0;
      
      this.updateStatus(`Found ${this.silentSections.length} silent sections`);
      console.log('Silent sections:', this.silentSections);

    } catch (error) {
      console.error('Analysis error:', error);
      this.updateStatus(`Error: ${error.message}`);
    } finally {
      this.isAnalyzing = false;
      document.getElementById('analyze-btn').textContent = 'Analyze Audio';
      document.getElementById('analyze-btn').disabled = false;
    }
  }

  findSilentSections(volumeData) {
    let silenceStart = null;
    const threshold = this.settings.volumeThreshold;
    const minDuration = this.settings.minSilenceDuration;
    const padding = this.settings.padding;

    for (let i = 0; i < volumeData.length; i++) {
      const sample = volumeData[i];
      
      if (sample.db < threshold) {
        // Below threshold - start or continue silence
        if (silenceStart === null) {
          silenceStart = sample.time;
        }
      } else {
        // Above threshold - end silence if it was long enough
        if (silenceStart !== null) {
          const silenceDuration = sample.time - silenceStart;
          if (silenceDuration >= minDuration) {
            this.silentSections.push({
              start: Math.max(0, silenceStart - padding),
              end: sample.time + padding,
              duration: silenceDuration
            });
          }
          silenceStart = null;
        }
      }
    }

    // Handle silence that extends to the end
    if (silenceStart !== null) {
      const lastSample = volumeData[volumeData.length - 1];
      const silenceDuration = lastSample.time - silenceStart;
      if (silenceDuration >= minDuration) {
        this.silentSections.push({
          start: Math.max(0, silenceStart - padding),
          end: lastSample.time + padding,
          duration: silenceDuration
        });
      }
    }
  }

  async applyCuts() {
    if (this.silentSections.length === 0) {
      this.updateStatus('No cuts to apply');
      return;
    }

    this.updateStatus('Attempting to apply cuts...');

    // Note: This is the challenging part - YouTube Studio's editor UI is complex
    // and doesn't have a public API. This is a placeholder that demonstrates
    // the concept. In practice, you would need to:
    // 1. Detect the "Trim & Cut" mode button and activate it
    // 2. Programmatically interact with the timeline
    // 3. Add cuts at the detected timestamps

    // Example approach (may need adjustment based on YouTube Studio's actual DOM):
    try {
      // Try to find and click the Trim & Cut button
      const trimButton = Array.from(document.querySelectorAll('button, ytcp-button'))
        .find(btn => btn.textContent.includes('Trim') || btn.textContent.includes('Cut'));
      
      if (trimButton) {
        trimButton.click();
        await this.sleep(500);
      }

      // Log the cuts for manual application
      console.log('Cuts to apply:', this.silentSections);
      
      // Create a downloadable JSON file with cut timestamps
      const cutData = {
        cuts: this.silentSections,
        settings: this.settings,
        videoId: this.getVideoIdFromUrl()
      };
      
      this.downloadCutData(cutData);
      
      this.updateStatus(`Found ${this.silentSections.length} cuts. Data downloaded. See console for timestamps.`);
      
      alert(`Found ${this.silentSections.length} silent sections!\n\n` +
            `Cut data has been downloaded as JSON.\n\n` +
            `Due to YouTube Studio's restrictions, cuts must be applied manually.\n` +
            `Check the browser console for timestamp details.`);

    } catch (error) {
      console.error('Error applying cuts:', error);
      this.updateStatus(`Error: ${error.message}`);
    }
  }

  downloadCutData(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `youtube-cuts-${this.getVideoIdFromUrl()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  getVideoIdFromUrl() {
    const match = window.location.pathname.match(/\/video\/([^\/]+)/);
    return match ? match[1] : 'unknown';
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Initialize when the page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new YouTubeAutoCutter();
  });
} else {
  new YouTubeAutoCutter();
}
