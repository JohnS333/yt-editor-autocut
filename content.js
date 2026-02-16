// YouTube Auto-Cutter Content Script
// Detects silent sections in YouTube Studio videos

class YouTubeAutoCutter {
  constructor() {
    this.silentSections = [];
    this.settings = {
      volumeThreshold: -40,
      minSilenceDuration: 0.5,
      padding: 0.1
    };
    this.controlPanel = null;
    this.isPausingCuts = false;
    this.init();
  }

  async init() {
    const stored = await chrome.storage.sync.get(['volumeThreshold', 'minSilenceDuration', 'padding']);
    if (stored.volumeThreshold) this.settings.volumeThreshold = stored.volumeThreshold;
    if (stored.minSilenceDuration) this.settings.minSilenceDuration = stored.minSilenceDuration;
    if (stored.padding) this.settings.padding = stored.padding;

    this.waitForEditor();
  }

  waitForEditor() {
    const checkInterval = setInterval(() => {
      const video = document.querySelector('video');
      if (video) {
        clearInterval(checkInterval);
        this.injectControlPanel();
      }
    }, 1000);
  }

  injectControlPanel() {
    this.controlPanel = document.createElement('div');
    this.controlPanel.id = 'yt-autocutter-panel';
    this.controlPanel.innerHTML = `
      <div id="autocutter-main-panel" style="position: fixed; top: 100px; right: 20px; background: #282828; border: 2px solid #3ea6ff; 
                  border-radius: 8px; padding: 15px; z-index: 10000; font-family: 'Roboto', sans-serif; 
                  color: #fff; width: 280px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
        <h3 style="margin: 0 0 15px 0; font-size: 16px; color: #3ea6ff;">🎬 Auto-Cutter Workflow</h3>
        
        <div style="margin-bottom: 15px; padding: 10px; background: #181818; border-radius: 4px;">
          <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">Step 1: Download Audio</div>
          <button id="download-audio-btn" style="width: 100%; padding: 8px; background: #3ea6ff; border: none; 
                                          color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                          font-size: 12px;">
            📥 Download Video Audio
          </button>
        </div>
        
        <div style="margin-bottom: 15px; padding: 10px; background: #181818; border-radius: 4px;">
          <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">Step 2: Analyze Audio</div>
          <div style="margin-bottom: 8px;">
            <label style="display: block; margin-bottom: 3px; font-size: 11px;">Volume Threshold (dB):</label>
            <input type="number" id="threshold-input" value="${this.settings.volumeThreshold}" 
                   style="width: 100%; padding: 5px; background: #0a0a0a; border: 1px solid #3ea6ff; 
                          color: #fff; border-radius: 4px; font-size: 12px;" />
          </div>
          <div style="margin-bottom: 8px;">
            <label style="display: block; margin-bottom: 3px; font-size: 11px;">Min Silence (s):</label>
            <input type="number" id="duration-input" value="${this.settings.minSilenceDuration}" 
                   step="0.1" style="width: 100%; padding: 5px; background: #0a0a0a; border: 1px solid #3ea6ff; 
                          color: #fff; border-radius: 4px; font-size: 12px;" />
          </div>
          <input type="file" id="audio-file-input" accept="audio/*" style="display: none;" />
          <button id="analyze-audio-btn" style="width: 100%; padding: 8px; background: #3ea6ff; border: none; 
                                          color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                          font-size: 12px;">
            🔍 Analyze Audio File
          </button>
        </div>
        
        <div style="margin-bottom: 15px; padding: 10px; background: #181818; border-radius: 4px;">
          <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">Step 3: Apply Cuts</div>
          
          <div style="margin-bottom: 8px;">
            <label style="display: block; margin-bottom: 3px; font-size: 11px;">Paste JSON from Step 2:</label>
            <textarea id="json-paste-input" placeholder="Paste JSON output here..." 
                      style="width: 100%; padding: 5px; background: #0a0a0a; border: 1px solid #3ea6ff; 
                             color: #fff; border-radius: 4px; font-size: 10px; resize: vertical; height: 60px;"></textarea>
            <button id="load-json-btn" style="width: 100%; padding: 6px; background: #555; border: none; 
                                             color: #fff; border-radius: 4px; cursor: pointer; 
                                             font-size: 11px; margin-top: 4px;">
              📥 Load Cuts from JSON
            </button>
          </div>
          
          <button id="manual-entry-btn" style="width: 100%; padding: 6px; background: #555; border: none; 
                                          color: #fff; border-radius: 4px; cursor: pointer; 
                                          font-size: 11px; margin-bottom: 6px;">
            ✏️ Or Enter Manually
          </button>
        
        <button id="apply-cuts-btn" style="width: 100%; padding: 10px; background: #065fd4; border: none; 
                                           color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                           margin-bottom: 10px;" disabled>
          Apply Cuts (<span id="cut-count">0</span>)
        </button>
        
        <button id="pause-cuts-btn" style="width: 100%; padding: 10px; background: #ff9800; border: none; 
                                           color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                           margin-bottom: 10px; display: none;">
          ⏸ Pause Applying Cuts
        </button>
        
        <div id="status-message" style="font-size: 11px; color: #aaa; margin-top: 10px; min-height: 20px;"></div>
        
        <button id="minimize-panel-btn" style="position: absolute; top: 10px; right: 10px; background: transparent; 
                                             border: none; color: #aaa; cursor: pointer; font-size: 18px;" 
                                             title="Minimize">−</button>
      </div>
    `;

    document.body.appendChild(this.controlPanel);
    this.createRestoreButton();

    document.getElementById('download-audio-btn').addEventListener('click', () => this.downloadAudio());
    document.getElementById('analyze-audio-btn').addEventListener('click', () => this.selectAudioFile());
    document.getElementById('audio-file-input').addEventListener('change', (e) => this.analyzeAudioFile(e));
    document.getElementById('load-json-btn').addEventListener('click', () => this.loadCutsFromJson());
    document.getElementById('manual-entry-btn').addEventListener('click', () => this.openManualCutMode());
    document.getElementById('apply-cuts-btn').addEventListener('click', () => this.applyCuts());
    document.getElementById('pause-cuts-btn').addEventListener('click', () => this.pauseApplyingCuts());
    document.getElementById('minimize-panel-btn').addEventListener('click', () => this.togglePanel(false));
    
    document.getElementById('threshold-input').addEventListener('change', (e) => {
      this.settings.volumeThreshold = parseFloat(e.target.value);
      chrome.storage.sync.set({ volumeThreshold: this.settings.volumeThreshold });
    });
    
    document.getElementById('duration-input').addEventListener('change', (e) => {
      this.settings.minSilenceDuration = parseFloat(e.target.value);
      chrome.storage.sync.set({ minSilenceDuration: this.settings.minSilenceDuration });
    });
  }

  createRestoreButton() {
    this.restoreButton = document.createElement('div');
    this.restoreButton.id = 'yt-autocutter-restore';
    this.restoreButton.innerHTML = `
      <button style="position: fixed; top: 100px; right: 20px; background: #3ea6ff; border: 2px solid #3ea6ff; 
                     border-radius: 50%; width: 50px; height: 50px; z-index: 9999; cursor: pointer; 
                     font-size: 24px; color: #fff; box-shadow: 0 4px 12px rgba(0,0,0,0.5); 
                     display: none; font-family: 'Roboto', sans-serif;" 
                     id="restore-panel-btn" title="Open Auto-Cutter">🎬</button>
    `;
    document.body.appendChild(this.restoreButton);
    document.getElementById('restore-panel-btn').addEventListener('click', () => this.togglePanel(true));
  }

  togglePanel(show) {
    const mainPanel = document.getElementById('autocutter-main-panel');
    const restoreBtn = document.getElementById('restore-panel-btn');
    
    if (show) {
      mainPanel.style.display = 'block';
      restoreBtn.style.display = 'none';
    } else {
      mainPanel.style.display = 'none';
      restoreBtn.style.display = 'block';
    }
  }

  updateStatus(message) {
    const statusEl = document.getElementById('status-message');
    if (statusEl) statusEl.textContent = message;
  }

  async downloadAudio() {
    const videoId = this.getVideoIdFromUrl();
    const publicUrl = `https://www.youtube.com/watch?v=${videoId}`;
    
    this.updateStatus('🔄 Fetching audio download link...');
    
    try {
      // Use Cobalt API to get download link
      const response = await fetch('https://api.cobalt.tools/api/json', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          url: publicUrl,
          isAudioOnly: true,
          aFormat: 'mp3',
          filenamePattern: 'basic'
        })
      });
      
      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.status === 'error' || data.status === 'rate-limit') {
        throw new Error(data.text || 'API error');
      }
      
      if (data.status === 'redirect' || data.status === 'tunnel') {
        // Got a direct download link
        const downloadUrl = data.url;
        
        // Trigger download
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${videoId}_audio.mp3`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        this.updateStatus('✓ Audio download started!');
        
        setTimeout(() => {
          alert(
            '📥 Audio download started!\n\n' +
            'Once downloaded, proceed to Step 2 to analyze the audio file.'
          );
        }, 500);
        
      } else if (data.status === 'picker') {
        // Multiple formats available
        const audioUrl = data.audio || data.picker?.find(p => p.type === 'audio')?.url;
        if (audioUrl) {
          window.open(audioUrl, '_blank');
          this.updateStatus('✓ Audio download link opened');
        } else {
          throw new Error('No audio URL found');
        }
      } else {
        throw new Error('Unexpected response format');
      }
      
    } catch (error) {
      console.error('Download error:', error);
      this.updateStatus('⚠️ API failed, using fallback...');
      
      // Show fallback UI with copyable command
      this.showDownloadFallback(publicUrl);
    }
  }
  
  showDownloadFallback(publicUrl) {
    const videoId = this.getVideoIdFromUrl();
    const command = `yt-dlp -x --audio-format mp3 "${publicUrl}"`;
    
    // Create modal
    const modal = document.createElement('div');
    modal.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.8); z-index: 999999; display: flex;
      align-items: center; justify-content: center;
    `;
    
    modal.innerHTML = `
      <div style="background: #282828; border-radius: 8px; padding: 20px; max-width: 600px; width: 90%;">
        <h3 style="margin: 0 0 15px 0; color: #fff;">⚠️ Auto-Download Failed</h3>
        <p style="color: #aaa; margin-bottom: 15px; font-size: 13px;">
          The API couldn't fetch the audio. Use one of these methods:
        </p>
        
        <div style="margin-bottom: 15px;">
          <div style="color: #3ea6ff; font-weight: bold; margin-bottom: 5px; font-size: 12px;">
            1. yt-dlp (Recommended)
          </div>
          <textarea readonly style="width: 100%; padding: 10px; background: #181818; 
                    border: 1px solid #3ea6ff; color: #fff; border-radius: 4px; 
                    font-family: monospace; font-size: 12px; resize: none; height: 45px;">${command}</textarea>
          <button id="copy-command-btn" style="margin-top: 5px; padding: 6px 12px; 
                  background: #3ea6ff; border: none; color: #fff; border-radius: 4px; 
                  cursor: pointer; font-size: 11px;">
            📋 Copy Command
          </button>
          <div style="margin-top: 5px; font-size: 10px; color: #f80;">
            ⚠️ Requires ffmpeg installed. Get it: <a href="https://ffmpeg.org/download.html" target="_blank" style="color: #3ea6ff;">ffmpeg.org</a>
          </div>
        </div>
        
        <div style="margin-bottom: 15px;">
          <div style="color: #3ea6ff; font-weight: bold; margin-bottom: 5px; font-size: 12px;">
            2. Video URL
          </div>
          <input readonly value="${publicUrl}" style="width: 100%; padding: 8px; 
                 background: #181818; border: 1px solid #555; color: #fff; 
                 border-radius: 4px; font-size: 11px;" />
          <button id="copy-url-btn" style="margin-top: 5px; padding: 6px 12px; 
                  background: #555; border: none; color: #fff; border-radius: 4px; 
                  cursor: pointer; font-size: 11px;">
            📋 Copy URL
          </button>
          <div style="margin-top: 8px; font-size: 11px; color: #888;">
            Use at: <a href="https://cobalt.tools" target="_blank" style="color: #3ea6ff;">cobalt.tools</a>,
            <a href="https://y2mate.com" target="_blank" style="color: #3ea6ff;">y2mate.com</a>, or
            <a href="https://savefrom.net" target="_blank" style="color: #3ea6ff;">savefrom.net</a>
          </div>
        </div>
        
        <button id="close-fallback-btn" style="width: 100%; padding: 10px; 
                background: #f00; border: none; color: #fff; border-radius: 4px; 
                cursor: pointer; font-weight: bold;">
          Close
        </button>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Event listeners
    modal.querySelector('#copy-command-btn').addEventListener('click', () => {
      navigator.clipboard.writeText(command).then(() => {
        modal.querySelector('#copy-command-btn').textContent = '✓ Copied!';
        setTimeout(() => {
          modal.querySelector('#copy-command-btn').textContent = '📋 Copy Command';
        }, 2000);
      });
    });
    
    modal.querySelector('#copy-url-btn').addEventListener('click', () => {
      navigator.clipboard.writeText(publicUrl).then(() => {
        modal.querySelector('#copy-url-btn').textContent = '✓ Copied!';
        setTimeout(() => {
          modal.querySelector('#copy-url-btn').textContent = '📋 Copy URL';
        }, 2000);
      });
    });
    
    modal.querySelector('#close-fallback-btn').addEventListener('click', () => {
      document.body.removeChild(modal);
    });
    
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });
  }
  
  selectAudioFile() {
    document.getElementById('audio-file-input').click();
  }
  
  async analyzeAudioFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    this.updateStatus(`Analyzing ${file.name}...`);
    this.silentSections = [];
    
    try {
      const chunkSize = 10 * 1024 * 1024; // 10MB chunks
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      let globalTimeOffset = 0;
      let prevChunkEndedInSilence = null;
      
      // Process file in chunks to avoid memory issues
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        const chunk = file.slice(offset, offset + chunkSize);
        const arrayBuffer = await chunk.arrayBuffer();
        
        try {
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          const channelData = audioBuffer.getChannelData(0);
          const sampleRate = audioBuffer.sampleRate;
          const duration = audioBuffer.duration;
          
          // Sample at 20Hz for better accuracy
          const samplesPerSecond = 20;
          const samplesPerChunk = Math.floor(sampleRate / samplesPerSecond);
          
          let silenceStart = null;
          const threshold = this.settings.volumeThreshold;
          const minDuration = this.settings.minSilenceDuration;
          const padding = this.settings.padding;
          
          // Process this chunk's samples
          for (let i = 0; i < channelData.length; i += samplesPerChunk) {
            const samples = channelData.slice(i, i + samplesPerChunk);
            
            // Calculate RMS - using more precise method
            let sum = 0;
            for (let j = 0; j < samples.length; j++) {
              sum += samples[j] * samples[j];
            }
            const rms = Math.sqrt(sum / samples.length);
            const db = rms < 0.001 ? -100 : 20 * Math.log10(rms);
            
            const sampleTime = globalTimeOffset + (i / sampleRate);
            
            // Debug: log dB values to help identify issues
            if (i % (samplesPerChunk * 100) === 0) {
              console.log(`[${sampleTime.toFixed(1)}s] RMS: ${rms.toFixed(6)}, dB: ${db.toFixed(1)}, threshold: ${this.settings.volumeThreshold}`);
            }
            
            if (db < this.settings.volumeThreshold) {
              if (silenceStart === null) {
                silenceStart = sampleTime;
              }
            } else {
              if (silenceStart !== null) {
                const silenceDuration = sampleTime - silenceStart;
                if (silenceDuration >= this.settings.minSilenceDuration) {
                  const newSection = {
                    start: Math.max(0, silenceStart - this.settings.padding),
                    end: sampleTime + this.settings.padding,
                    duration: silenceDuration
                  };
                  
                  console.log(`Found silence: ${silenceStart.toFixed(2)}s - ${sampleTime.toFixed(2)}s (duration: ${silenceDuration.toFixed(2)}s)`);
                  
                  // Merge with previous section if they overlap
                  if (this.silentSections.length > 0) {
                    const lastSection = this.silentSections[this.silentSections.length - 1];
                    if (newSection.start <= lastSection.end) {
                      lastSection.end = Math.max(lastSection.end, newSection.end);
                      lastSection.duration = lastSection.end - lastSection.start;
                    } else {
                      this.silentSections.push(newSection);
                    }
                  } else {
                    this.silentSections.push(newSection);
                  }
                }
                silenceStart = null;
              }
            }
          }
          
          // Handle silence extending to end of chunk
          if (silenceStart !== null) {
            prevChunkEndedInSilence = {
              startTime: silenceStart,
              endTime: globalTimeOffset + duration
            };
          } else {
            prevChunkEndedInSilence = null;
          }
          
          globalTimeOffset += duration;
          const progress = Math.round((offset / file.size) * 100);
          this.updateStatus(`Analyzing ${file.name}... ${progress}%`);
          
        } catch (decodeError) {
          console.warn('Skipping undecodable chunk:', decodeError);
        }
      }
      
      this.updateStatus('Finding silent sections...');
      
      // Handle silence that extended to end of file
      if (prevChunkEndedInSilence !== null) {
        const silenceDuration = prevChunkEndedInSilence.endTime - prevChunkEndedInSilence.startTime;
        if (silenceDuration >= this.settings.minSilenceDuration) {
          const newSection = {
            start: Math.max(0, prevChunkEndedInSilence.startTime - this.settings.padding),
            end: prevChunkEndedInSilence.endTime + this.settings.padding,
            duration: silenceDuration
          };
          
          if (this.silentSections.length > 0) {
            const lastSection = this.silentSections[this.silentSections.length - 1];
            if (newSection.start <= lastSection.end) {
              lastSection.end = Math.max(lastSection.end, newSection.end);
              lastSection.duration = lastSection.end - lastSection.start;
            } else {
              this.silentSections.push(newSection);
            }
          } else {
            this.silentSections.push(newSection);
          }
        }
      }
      
      console.log('Audio Analysis Complete');
      console.log('- Total Duration:', globalTimeOffset.toFixed(2), 's');
      console.log('- Silent sections found:', this.silentSections.length);
      console.log('- Threshold:', this.settings.volumeThreshold, 'dB');
      console.log('- Min Silence Duration:', this.settings.minSilenceDuration, 's');
      console.log('- All detected silence sections:');
      this.silentSections.forEach((sec, idx) => {
        console.log(`  ${idx + 1}. ${sec.start.toFixed(2)}s - ${sec.end.toFixed(2)}s (${sec.duration.toFixed(2)}s)`);
      });
      
      // Update UI
      document.getElementById('cut-count').textContent = this.silentSections.length;
      document.getElementById('apply-cuts-btn').disabled = this.silentSections.length === 0;
      
      this.updateStatus(`✓ Found ${this.silentSections.length} cuts in ${globalTimeOffset.toFixed(0)}s video`);
      
      // Show JSON data popup so user can copy/download
      this.showCutDataPopup({
        cuts: this.silentSections,
        settings: this.settings,
        videoId: this.getVideoIdFromUrl()
      });
      
      if (this.silentSections.length === 0) {
        alert(
          `No silent sections found with current threshold: ${this.settings.volumeThreshold} dB\n\n` +
          `Total video duration: ${globalTimeOffset.toFixed(0)}s\n\n` +
          `Try lowering the threshold in Step 2 settings.`
        );
      }
      
    } catch (error) {
      console.error('Analysis error:', error);
      this.updateStatus(`Error: ${error.message}`);
      alert(`Failed to analyze audio:\n${error.message}`);
    }
  }
  
  findSilentSections(volumeData) {
    this.silentSections = [];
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
  
  openManualCutMode() {
    const input = prompt(
      'Enter timestamps to cut (one per line):\n' +
      'Format: START-END (in seconds)\n\n' +
      'Example:\n' +
      '5.2-8.7\n' +
      '15.0-18.5\n' +
      '42.3-45.1'
    );
    
    if (!input) {
      this.updateStatus('Manual entry cancelled');
      return;
    }
    
    try {
      const lines = input.trim().split('\n');
      this.silentSections = [];
      
      for (const line of lines) {
        const match = line.trim().match(/^([\d.]+)-([\d.]+)$/);
        if (match) {
          const start = parseFloat(match[1]);
          const end = parseFloat(match[2]);
          if (start < end) {
            this.silentSections.push({
              start: start,
              end: end,
              duration: end - start
            });
          }
        }
      }
      
      if (this.silentSections.length === 0) {
        throw new Error('No valid timestamps found');
      }
      
      // Sort by start time
      this.silentSections.sort((a, b) => a.start - b.start);
      
      document.getElementById('cut-count').textContent = this.silentSections.length;
      document.getElementById('apply-cuts-btn').disabled = false;
      this.updateStatus(`✓ Loaded ${this.silentSections.length} cuts`);
      console.log('Manual cuts:', this.silentSections);
      
    } catch (error) {
      this.updateStatus(`Error: ${error.message}`);
      alert('Invalid format. Use: START-END (e.g., 5.2-8.7), one per line');
    }
  }

  loadCutsFromJson() {
    const jsonText = document.getElementById('json-paste-input').value.trim();
    if (!jsonText) {
      alert('Please paste JSON output from Step 2 analysis.');
      return;
    }

    try {
      const data = JSON.parse(jsonText);
      
      // Handle different JSON formats
      let cuts = [];
      
      if (Array.isArray(data)) {
        // Direct array of cuts
        cuts = data;
      } else if (data.silentSections && Array.isArray(data.silentSections)) {
        // Full analysis output
        cuts = data.silentSections;
      } else if (data.cuts && Array.isArray(data.cuts)) {
        // Alternative format
        cuts = data.cuts;
      }

      if (cuts.length === 0) {
        alert('No cuts found in JSON. Make sure it contains silentSections or cuts array.');
        return;
      }

      // Validate and load cuts
      this.silentSections = cuts.filter((cut) => {
        return typeof cut.start === 'number' && typeof cut.end === 'number' && cut.end > cut.start;
      });

      // Ensure cuts are in ascending order
      this.silentSections.sort((a, b) => a.start - b.start);

      if (this.silentSections.length === 0) {
        alert('No valid cuts in JSON. Each cut must have start and end timestamps (numbers).');
        return;
      }

      // Update UI
      document.getElementById('cut-count').textContent = this.silentSections.length;
      document.getElementById('apply-cuts-btn').disabled = false;
      document.getElementById('json-paste-input').value = '';
      
      this.updateStatus(`✓ Loaded ${this.silentSections.length} cuts from JSON`);
      console.log('Loaded cuts:', this.silentSections);

    } catch (error) {
      alert(`Failed to parse JSON: ${error.message}`);
      console.error('JSON parse error:', error);
    }
  }

  async applyCuts() {
    if (this.silentSections.length === 0) {
      this.updateStatus('No cuts to apply');
      return;
    }

    this.isPausingCuts = false;
    this.updateStatus('Applying cuts...');
    document.getElementById('apply-cuts-btn').disabled = true;
    document.getElementById('apply-cuts-btn').style.display = 'none';
    
    const pauseBtn = document.getElementById('pause-cuts-btn');
    if (pauseBtn) {
      pauseBtn.style.display = 'block';
    }

    try {
      await this.ensureStorageAccess();

      const videoId = this.getVideoIdFromUrl();
      const durationMs = this.getVideoDurationMs();
      if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
        throw new Error('Unable to determine video duration. Try pressing play once, then apply again.');
      }

      // Convert silent sections to video segments (parts to KEEP)
      const videoSegments = [];
      let currentStart = 0;

      for (const silence of this.silentSections) {
        const silenceStartMs = Math.floor(silence.start * 1000);
        const silenceEndMs = Math.floor(silence.end * 1000);

        if (silenceStartMs > currentStart) {
          videoSegments.push({
            start: { millis: currentStart },
            end: { millis: silenceStartMs }
          });
        }

        currentStart = silenceEndMs;
      }

      if (currentStart < durationMs) {
        videoSegments.push({
          start: { millis: currentStart },
          end: { millis: durationMs }
        });
      }

      const context = this.getYouTubeContext();

      const headers = await this.getAuthHeaders(context);

      const editUrl = this.getEditVideoUrl();
      const response = await fetch(editUrl, {
        method: 'POST',
        headers: headers,
        credentials: 'include',
        body: JSON.stringify({
          videoEdit: {
            trimEdit: {
              videoSegments: videoSegments
            }
          },
          externalVideoId: videoId,
          context: context
        })
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`API error: ${response.status}${errorText ? ` - ${errorText}` : ''}`);
      }

      let result = await response.json();

      const challenge = result?.responseContext?.webResponseContextExtensionData?.challenge;
      if (challenge) {
        // Fallback: try request from page context (non-isolated world)
        result = await this.applyCutsViaPageContext({
          videoEdit: {
            trimEdit: {
              videoSegments: videoSegments
            }
          },
          externalVideoId: videoId,
          context: context
        }, editUrl);

        const challengeAfterFallback = result?.responseContext?.webResponseContextExtensionData?.challenge;
        if (challengeAfterFallback) {
          // Final fallback: simulate UI actions (New Cut + fill times)
          result = await this.applyCutsViaUi();
        }
      }

      console.log('✓ Cuts applied:', result);

      this.updateStatus(`✓ Applied ${this.silentSections.length} cuts`);
      
      this.showCutDataPopup({
        cuts: this.silentSections,
        segments: videoSegments,
        settings: this.settings,
        videoId: videoId
      });

      alert(`Success! Applied ${this.silentSections.length} cuts.\n\nRefresh the page to see the updated timeline.`);

    } catch (error) {
      console.error('Error applying cuts:', error);
      this.updateStatus(`Error: ${error.message}`);
      alert(`Failed: ${error.message}`);
    } finally {
      document.getElementById('apply-cuts-btn').disabled = false;
      document.getElementById('apply-cuts-btn').style.display = 'block';
      const pauseBtn = document.getElementById('pause-cuts-btn');
      if (pauseBtn) {
        pauseBtn.style.display = 'none';
      }
    }
  }

  pauseApplyingCuts() {
    this.isPausingCuts = true;
    const pauseBtn = document.getElementById('pause-cuts-btn');
    if (pauseBtn) {
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pausing...';
    }
    this.updateStatus('Pausing cut application...');
  }

  showCutDataPopup(data) {
    const existingPopup = document.getElementById('yt-autocutter-data-popup');
    if (existingPopup) existingPopup.remove();

    const popup = document.createElement('div');
    popup.id = 'yt-autocutter-data-popup';
    popup.innerHTML = `
      <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); 
                  z-index: 10001; display: flex; align-items: center; justify-content: center;">
        <div style="background: #282828; border: 2px solid #3ea6ff; border-radius: 8px; padding: 20px; 
                    width: 600px; max-width: 90%; max-height: 80%; display: flex; flex-direction: column; 
                    font-family: 'Roboto', sans-serif; color: #fff;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
            <h3 style="margin: 0; color: #3ea6ff; font-size: 18px;">📋 Cut Data</h3>
            <button id="close-data-popup" style="background: transparent; border: none; color: #aaa; 
                                                   cursor: pointer; font-size: 24px;">×</button>
          </div>
          
          <div style="margin-bottom: 10px; font-size: 12px; color: #aaa;">
            ${data.cuts.length} cuts • Video: ${data.videoId}
          </div>
          
          <textarea id="cut-data-textarea" readonly 
                    style="flex: 1; background: #181818; border: 1px solid #3ea6ff; color: #fff; 
                           padding: 10px; font-family: monospace; font-size: 12px; 
                           border-radius: 4px; resize: none; min-height: 300px;">${JSON.stringify(data, null, 2)}</textarea>
          
          <div style="display: flex; gap: 10px; margin-top: 15px;">
            <button id="copy-data-btn" style="flex: 1; padding: 10px; background: #3ea6ff; border: none; 
                                               color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold;">
              📋 Copy
            </button>
            <button id="download-data-btn" style="flex: 1; padding: 10px; background: #065fd4; border: none; 
                                                  color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold;">
              💾 Download
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(popup);
    
    document.getElementById('close-data-popup').addEventListener('click', () => popup.remove());
    popup.addEventListener('click', (e) => { if (e.target === popup) popup.remove(); });
    
    document.getElementById('copy-data-btn').addEventListener('click', () => {
      const textarea = document.getElementById('cut-data-textarea');
      textarea.select();
      document.execCommand('copy');
      const btn = document.getElementById('copy-data-btn');
      btn.textContent = '✓ Copied!';
      btn.style.background = '#4caf50';
      setTimeout(() => { btn.textContent = '📋 Copy'; btn.style.background = '#3ea6ff'; }, 2000);
    });
    
    document.getElementById('download-data-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `youtube-cuts-${data.videoId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
    
    document.getElementById('cut-data-textarea').select();
  }

  getYouTubeContext() {
    const ytcfg = window.ytcfg?.data_ || {};
    const baseContext = ytcfg.INNERTUBE_CONTEXT ? JSON.parse(JSON.stringify(ytcfg.INNERTUBE_CONTEXT)) : null;
    const context = baseContext || {
      client: {
        clientName: ytcfg.INNERTUBE_CONTEXT_CLIENT_NAME || 62,
        clientVersion: ytcfg.INNERTUBE_CLIENT_VERSION || '1.20260211.03.00',
        hl: ytcfg.HL || 'en',
        gl: ytcfg.GL || 'US',
        experimentsToken: '',
        utcOffsetMinutes: -new Date().getTimezoneOffset(),
        userInterfaceTheme: ytcfg.INNERTUBE_CONTEXT?.client?.userInterfaceTheme || 'USER_INTERFACE_THEME_DARK',
        screenWidthPoints: window.innerWidth,
        screenHeightPoints: window.innerHeight,
        screenPixelDensity: 1,
        screenDensityFloat: window.devicePixelRatio || 1
      },
      request: {
        returnLogEntry: true,
        internalExperimentFlags: [],
        sessionInfo: {},
        consistencyTokenJars: []
      },
      user: {},
      clickTracking: {
        visualElement: { veType: 74616 }
      }
    };

    context.user = context.user || {};
    context.user.onBehalfOfUser = ytcfg.DELEGATED_SESSION_ID || context.user.onBehalfOfUser || '';
    context.user.delegationContext = ytcfg.DELEGATION_CONTEXT || context.user.delegationContext || {};
    context.user.serializedDelegationContext = ytcfg.SERIALIZED_DELEGATION_CONTEXT || context.user.serializedDelegationContext || '';
    if (ytcfg.VISITOR_DATA) {
      context.client = context.client || {};
      context.client.visitorData = ytcfg.VISITOR_DATA;
    }
    if (ytcfg.SESSION_INFO) {
      context.request = context.request || {};
      context.request.sessionInfo = ytcfg.SESSION_INFO;
    }
    context.clientScreenNonce = this.generateNonce();

    return context;
  }

  getEditVideoUrl() {
    const ytcfg = window.ytcfg?.data_ || {};
    const apiKey = ytcfg.INNERTUBE_API_KEY || '';
    const baseUrl = 'https://studio.youtube.com/youtubei/v1/video_editor/edit_video?alt=json&prettyPrint=false';
    return apiKey ? `${baseUrl}&key=${encodeURIComponent(apiKey)}` : baseUrl;
  }

  async getAuthHeaders(context) {
    const ytcfg = window.ytcfg?.data_ || {};
    const headers = {
      'Content-Type': 'application/json',
      'X-Youtube-Client-Name': String(ytcfg.INNERTUBE_CONTEXT_CLIENT_NAME || 62),
      'X-Youtube-Client-Version': context?.client?.clientVersion || ytcfg.INNERTUBE_CLIENT_VERSION || '1.20260211.03.00',
      'X-Origin': window.location.origin
    };

    if (ytcfg.SESSION_INDEX !== undefined) {
      headers['X-Goog-AuthUser'] = String(ytcfg.SESSION_INDEX);
    }
    if (ytcfg.PAGE_ID) {
      headers['X-Goog-PageId'] = ytcfg.PAGE_ID;
    }
    if (ytcfg.VISITOR_DATA) {
      headers['X-Goog-Visitor-Id'] = ytcfg.VISITOR_DATA;
    }
    if (ytcfg.INNERTUBE_API_KEY) {
      headers['X-Goog-Api-Key'] = ytcfg.INNERTUBE_API_KEY;
    }
    if (ytcfg.ID_TOKEN) {
      headers['X-Youtube-Identity-Token'] = ytcfg.ID_TOKEN;
    }
    if (ytcfg.PAGE_CL) {
      headers['X-YouTube-Page-CL'] = String(ytcfg.PAGE_CL);
    }
    if (ytcfg.PAGE_BUILD_LABEL) {
      headers['X-YouTube-Page-Label'] = ytcfg.PAGE_BUILD_LABEL;
    }

    const sapisid = this.getCookie('SAPISID') || this.getCookie('__Secure-3PAPISID') || this.getCookie('__Secure-1PAPISID');
    if (sapisid) {
      const origin = window.location.origin;
      const timestamp = Math.floor(Date.now() / 1000);
      const hash = await this.sha1(`${timestamp} ${sapisid} ${origin}`);
      headers['Authorization'] = `SAPISIDHASH ${timestamp}_${hash}`;
    }

    return headers;
  }

  async ensureStorageAccess() {
    try {
      if (typeof document.requestStorageAccess === 'function') {
        const hasAccess = typeof document.hasStorageAccess === 'function'
          ? await document.hasStorageAccess().catch(() => false)
          : false;
        if (!hasAccess) {
          await document.requestStorageAccess();
        }
      }
    } catch (error) {
      console.warn('Storage access request failed:', error);
    }
  }

  async applyCutsViaPageContext(payload, editUrl) {
    const requestId = `ytac_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    await this.ensurePageBridgeLoaded();

    return new Promise((resolve, reject) => {
      const handler = (event) => {
        if (event.source !== window) return;
        const data = event.data;
        if (!data || data.type !== 'YTAC_PAGE_RESPONSE' || data.requestId !== requestId) return;
        window.removeEventListener('message', handler);
        clearTimeout(timeoutId);
        if (data.error) {
          reject(new Error(data.error));
        } else {
          resolve(data.result);
        }
      };

      window.addEventListener('message', handler);

      const timeoutId = setTimeout(() => {
        window.removeEventListener('message', handler);
        reject(new Error('Timed out waiting for page-context response.'));
      }, 30000);

      window.postMessage({
        type: 'YTAC_PAGE_REQUEST',
        requestId,
        payload,
        editUrl
      }, '*');
    });
  }

  async applyCutsViaUi() {
    const newCutButton = this.findNewCutButton();
    if (!newCutButton) {
      throw new Error('New Cut button not found. Make sure you are in Trim & Cut mode.');
    }

    const targetCutCount = this.silentSections.length;
    let addedCuts = 0;

    for (let i = 0; i < targetCutCount; i++) {
      // Check for pause flag
      if (this.isPausingCuts) {
        this.updateStatus(`⏸ Paused at cut ${i}/${targetCutCount}`);
        break;
      }

      const section = this.silentSections[i];
      
      // Get current cut count before adding
      const cutCountBefore = this.getCutCount();
      const inputsBefore = new Set(this.getAllTimestampInputs());
      
      newCutButton.click();
      await this.sleep(300);
      await this.waitForInputs(3000);

      const inputsAfter = this.getAllTimestampInputs();
      const newInputs = inputsAfter.filter((input) => !inputsBefore.has(input));

      let startInput = null;
      let endInput = null;
      if (newInputs.length >= 2) {
        startInput = newInputs.find((input) => /start/i.test(input.getAttribute('aria-label') || '')) || newInputs[0];
        endInput = newInputs.find((input) => /end/i.test(input.getAttribute('aria-label') || '')) || newInputs[1];
      } else {
        ({ startInput, endInput } = this.getLastCutTimeInputs());
      }
      if (!startInput || !endInput) {
        throw new Error(`Cut ${i + 1}: time inputs not found.`);
      }

      const startTimecode = this.formatTimecode(section.start);
      const endTimecode = this.formatTimecode(section.end);
      
      console.log(`Setting cut ${i + 1}: ${startTimecode} - ${endTimecode} (${section.start}s - ${section.end}s)`);
      
      this.setInputValue(startInput, startTimecode);
      await this.sleep(50);
      this.setInputValue(endInput, endTimecode);
      await this.sleep(50);

      // Press Enter to confirm the cut
      endInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
      endInput.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', bubbles: true }));
      endInput.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
      
      // Wait for the cut to be added to the list
      await this.waitForCutCountChange(cutCountBefore, 3000);
      addedCuts++;
      
      console.log(`Added cut ${addedCuts}/${targetCutCount}: ${section.start}s - ${section.end}s`);
      await this.sleep(100);
    }

    if (addedCuts !== targetCutCount) {
      throw new Error(`Only added ${addedCuts}/${targetCutCount} cuts. Some cuts may not have been added properly.`);
    }

    return { uiApplied: true, cuts: addedCuts };
  }

  getCutCount() {
    // Count the number of cut rows in the Trim & Cut section
    const cutRows = Array.from(document.querySelectorAll('[role="listitem"]')).filter((row) => {
      const text = (row.textContent || '').toLowerCase();
      return text.includes('cut');
    });
    return cutRows.length;
  }

  async waitForCutCountChange(initialCount, timeout) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const newCount = this.getCutCount();
      if (newCount > initialCount) {
        return newCount;
      }
      await this.sleep(100);
    }
    console.warn(`Cut count didn't increase after ${timeout}ms. Initial: ${initialCount}, Current: ${this.getCutCount()}`);
  }

  async waitForInputs(timeout) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const { startInput, endInput } = this.getLastCutTimeInputs();
      if (startInput && endInput) return;
      await this.sleep(100);
    }
  }

  findNewCutButton() {
    const buttons = Array.from(document.querySelectorAll('button'));
    return buttons.find((btn) => {
      const text = (btn.textContent || '').trim();
      const aria = (btn.getAttribute('aria-label') || '').trim();
      return /new cut/i.test(text) || /new cut/i.test(aria) || /add cut/i.test(text) || /add cut/i.test(aria);
    });
  }

  getLastCutTimeInputs() {
    // Prefer inputs within the last cut row to avoid picking unrelated timestamp inputs
    const cutRows = Array.from(document.querySelectorAll('[role="listitem"]')).filter((row) => {
      const text = (row.textContent || '').toLowerCase();
      return text.includes('cut');
    });

    if (cutRows.length > 0) {
      const lastRow = cutRows[cutRows.length - 1];
      const rowInputs = Array.from(lastRow.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
      if (rowInputs.length >= 2) {
        const startInput = rowInputs.find((input) => /start/i.test(input.getAttribute('aria-label') || '')) || rowInputs[0];
        const endInput = rowInputs.find((input) => /end/i.test(input.getAttribute('aria-label') || '')) || rowInputs[1];
        return { startInput, endInput };
      }
    }

    // Fallback: last 2 timestamp inputs on page
    const timestampInputs = Array.from(document.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));

    if (timestampInputs.length < 2) {
      console.warn('Not enough timestamp inputs found:', timestampInputs.length);
      return { startInput: null, endInput: null };
    }

    const startInput = timestampInputs[timestampInputs.length - 2];
    const endInput = timestampInputs[timestampInputs.length - 1];

    console.log('Found timestamp inputs:', {
      startAria: startInput?.getAttribute('aria-label'),
      endAria: endInput?.getAttribute('aria-label'),
      startVisible: startInput?.offsetParent !== null,
      endVisible: endInput?.offsetParent !== null
    });

    return { startInput, endInput };
  }

  getAllTimestampInputs() {
    return Array.from(document.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
  }

  setInputValue(input, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) {
      setter.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  formatTimecode(seconds) {
    const fps = 60; // YouTube Studio uses 60fps
    const totalSeconds = Math.max(0, seconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = Math.floor(totalSeconds % 60);
    const frame = Math.min(fps - 1, Math.floor((totalSeconds - Math.floor(totalSeconds)) * fps));
    const mm = String(minutes).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    const ff = String(frame).padStart(2, '0');
    return `${hours}:${mm}:${ss}:${ff}`;
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  ensurePageBridgeLoaded() {
    return new Promise((resolve, reject) => {
      const existing = document.getElementById('ytac-page-bridge');
      if (existing) {
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.id = 'ytac-page-bridge';
      script.src = chrome.runtime.getURL('pageBridge.js');
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load page bridge script.'));
      (document.head || document.documentElement).appendChild(script);
    });
  }

  getCookie(name) {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\[\]\\\/\+^])/g, '\\$1') + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  async sha1(message) {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  generateNonce() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let nonce = '';
    for (let i = 0; i < 16; i++) {
      nonce += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return nonce;
  }

  getVideoDurationMs() {
    const video = document.querySelector('video');
    if (video && Number.isFinite(video.duration) && video.duration > 0) {
      return Math.floor(video.duration * 1000);
    }

    const ytcfg = window.ytcfg?.data_ || {};
    const lengthSeconds =
      window.ytInitialPlayerResponse?.videoDetails?.lengthSeconds ||
      window.ytplayer?.config?.args?.length_seconds ||
      ytcfg.PLAYER_CONFIG?.args?.length_seconds ||
      ytcfg.PLAYER_VARS?.length_seconds;

    const seconds = Number(lengthSeconds);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.floor(seconds * 1000);
    }

    return null;
  }

  getVideoIdFromUrl() {
    const match = window.location.pathname.match(/\/video\/([^\/]+)/);
    return match ? match[1] : 'unknown';
  }
}

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new YouTubeAutoCutter());
} else {
  new YouTubeAutoCutter();
}
