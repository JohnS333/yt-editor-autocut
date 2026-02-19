// YouTube Auto-Cutter Content Script
// Detects silent sections in YouTube Studio videos

class YouTubeAutoCutter {
  constructor() {
    this.silentSections = [];
    this.settings = {
      volumeThreshold: -49,
      minSilenceDuration: 1.5,
      padding: 0.5
    };
    this.controlPanel = null;
    this.isPausingCuts = false;
    this.resumeFromIndex = null; // Track where to resume from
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
        <h3 style="margin: 0 0 15px 0; font-size: 16px; color: #3ea6ff;">Auto-Cutter Workflow</h3>
        
        <div style="margin-bottom: 15px; padding: 10px; background: #181818; border-radius: 4px;">
          <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">Step 1: Download Audio</div>
          <button id="download-audio-btn" style="width: 100%; padding: 8px; background: #3ea6ff; border: none; 
                                          color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                          font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2v12m-5-5l5 5 5-5M2 20h20"/>
            </svg>
            Download Video Audio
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
          <div style="margin-bottom: 8px;">
            <label style="display: block; margin-bottom: 3px; font-size: 11px;">Padding (s):</label>
            <input type="number" id="padding-input" value="${this.settings.padding}" 
                   step="0.05" min="0" max="1" style="width: 100%; padding: 5px; background: #0a0a0a; border: 1px solid #3ea6ff; 
                          color: #fff; border-radius: 4px; font-size: 12px;" />
          </div>
          <input type="file" id="audio-file-input" accept="audio/*" style="display: none;" />
          <button id="analyze-audio-btn" style="width: 100%; padding: 8px; background: #3ea6ff; border: none; 
                                          color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                          font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            Analyze Audio File
          </button>
        </div>
        
        <div style="margin-bottom: 15px; padding: 10px; background: #181818; border-radius: 4px;">
          <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">Step 3: Apply Cuts</div>
          
          <div style="margin-bottom: 8px;">
            <label style="display: block; margin-bottom: 3px; font-size: 11px;">Optionally Paste JSON as Input:</label>
            <textarea id="json-paste-input" placeholder="Paste JSON output here..." 
                      style="width: 100%; padding: 5px; background: #0a0a0a; border: 1px solid #3ea6ff; 
                             color: #fff; border-radius: 4px; font-size: 10px; resize: vertical; height: 60px;"></textarea>
            <button id="load-json-btn" style="width: 100%; padding: 6px; background: #555; border: none; 
                                             color: #fff; border-radius: 4px; cursor: pointer; 
                                             font-size: 11px; margin-top: 4px; display: flex; align-items: center; justify-content: center; gap: 6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2v12m-5-5l5 5 5-5M2 20h20"/>
              </svg>
              Load Cuts from JSON
            </button>
          </div>
          
          <button id="apply-cuts-btn" style="width: 100%; padding: 10px; background: #065fd4; border: none; 
                                             color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                             margin-bottom: 10px; display: flex; align-items: center; justify-content: center; gap: 6px;" disabled>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z"/>
            </svg>
            Apply Cuts (<span id="cut-count">0</span>)
          </button>
        
        <button id="pause-cuts-btn" style="width: 100%; padding: 10px; background: #ff9800; border: none; 
                                           color: #fff; border-radius: 4px; cursor: pointer; font-weight: bold; 
                                           margin-bottom: 10px; display: none; display: flex; align-items: center; justify-content: center; gap: 6px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
          </svg>
          Pause Applying Cuts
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

    // Detect when user tabs out and auto-pause
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.isPausingCuts) {
        // Tab became inactive - auto-pause cuts
        console.log('⚠️ Tab became inactive - auto-pausing cuts');
        this.pauseApplyingCuts();
      }
    });

    window.addEventListener('blur', () => {
      if (!this.isPausingCuts) {
        // Window lost focus - auto-pause cuts
        console.log('⚠️ Window lost focus - auto-pausing cuts');
        this.pauseApplyingCuts();
      }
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
                  // Apply padding: cut starts at (silenceStart + padding) and ends at (sampleTime - padding)
                  // This creates a buffer zone on both sides of the audio peaks
                  const newSection = {
                    start: silenceStart + this.settings.padding,
                    end: Math.max(silenceStart + this.settings.padding, sampleTime - this.settings.padding),
                    duration: silenceDuration - (2 * this.settings.padding)
                  };
                  
                  console.log(`Found silence: ${silenceStart.toFixed(2)}s - ${sampleTime.toFixed(2)}s (duration: ${silenceDuration.toFixed(2)}s) → Cut: ${newSection.start.toFixed(2)}s - ${newSection.end.toFixed(2)}s (with ${this.settings.padding}s padding)`);
                  
                  // Only add if the padded section is still long enough
                  if (newSection.duration >= 0) {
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
    this.updateStatus('Applying cuts... DO NOT CLICK ON THE TIMELINE!');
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
        try {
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
        } catch (pageContextError) {
          console.warn('Page-context fallback failed, using UI automation instead:', pageContextError);
          result = await this.applyCutsViaUi();
        }
      }

      console.log('✓ Cuts applied:', result);

      // Don't show success message if we paused
      if (!this.isPausingCuts) {
        const actualCutsApplied = result?.cuts || this.silentSections.length;
        this.updateStatus(`✓ Applied ${actualCutsApplied} cuts`);
        
        this.showCutDataPopup({
          cuts: this.silentSections,
          segments: videoSegments,
          settings: this.settings,
          videoId: videoId
        });

        alert(`Success! Applied ${actualCutsApplied} cuts.\n\nRefresh the page to see the updated timeline.`);
      }

    } catch (error) {
      console.error('Error applying cuts:', error);
      this.updateStatus(`Error: ${error.message}. Click "Continue" to retry.`);
      
      // Show continue button instead of just alerting
      this.showContinueButton();
      
      // Store that we had an error and need to continue
      if (error.message.includes('New Cut button')) {
        // Likely tabbed out - offer to continue
        console.warn('New Cut button not found - user may have tabbed out. Offering continue option.');
      }
    }
  }

  async pauseApplyingCuts() {
    this.isPausingCuts = true;
    const pauseBtn = document.getElementById('pause-cuts-btn');
    if (pauseBtn) {
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pausing...';
      pauseBtn.style.cursor = 'not-allowed';
      pauseBtn.style.opacity = '0.6';
    }
    this.updateStatus('Pausing cut application...');
    
    // Wait a bit for the current iteration to notice the pause flag
    await this.sleep(300);
    
    // Clean up any incomplete cut by clicking cancel button
    const cancelBtn = document.getElementById('cancel-cut-button');
    console.log('Pause cleanup - Cancel button found:', cancelBtn ? 'Yes' : 'No');
    
    if (cancelBtn) {
      console.log('Clicking cancel to clean up incomplete cut during pause...');
      this.clickApproveButton(cancelBtn);
      await this.sleep(500);
      console.log('✓ Cleaned up incomplete cut');
    }
    
    // Hide pause button and show continue button
    if (pauseBtn) {
      pauseBtn.style.display = 'none';
    }
    this.showContinueButton();
  }

  showContinueButton() {
    const statusMsg = document.getElementById('status-message');
    if (!statusMsg) return;

    // Create or update continue button
    let continueBtn = document.getElementById('continue-cuts-btn');
    if (!continueBtn) {
      continueBtn = document.createElement('button');
      continueBtn.id = 'continue-cuts-btn';
      continueBtn.style.cssText = `
        width: 100%; 
        padding: 10px; 
        background: #4CAF50; 
        border: none; 
        color: #fff; 
        border-radius: 4px; 
        cursor: pointer; 
        font-weight: bold; 
        margin-bottom: 10px;
      `;
      continueBtn.addEventListener('click', () => this.continueCutApplication());
      
      // Insert after status message
      statusMsg.parentElement.insertBefore(continueBtn, statusMsg.nextSibling);
    }
    
    // Reset button state
    continueBtn.disabled = false;
    continueBtn.textContent = '▶️ Continue Applying Cuts';
    continueBtn.style.cursor = 'pointer';
    continueBtn.style.display = 'block';
  }

  async continueCutApplication() {
    const continueBtn = document.getElementById('continue-cuts-btn');
    if (continueBtn) {
      continueBtn.disabled = true;
      continueBtn.textContent = '⏳ Resuming...';
      continueBtn.style.cursor = 'not-allowed';
    }

    console.log('Resuming from index:', this.resumeFromIndex);
    
    // Reset pause flag
    this.isPausingCuts = false;
    
    // Re-enable pause button
    const pauseBtn = document.getElementById('pause-cuts-btn');
    if (pauseBtn) {
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause Applying Cuts';
      pauseBtn.style.cursor = 'pointer';
      pauseBtn.style.opacity = '1';
      pauseBtn.style.display = 'block';
    }

    // Hide continue button
    if (continueBtn) {
      continueBtn.style.display = 'none';
    }

    // Resume cut application from where we left off
    try {
      await this.applyCutsViaUi();
    } catch (error) {
      console.error('Error resuming cuts:', error);
      this.updateStatus(`Error resuming: ${error.message}`);
      this.showContinueButton();
    }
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
    // First, check if we need to navigate to Trim & Cut screen
    let newCutButton = this.findNewCutButton();
    
    if (!newCutButton) {
      console.log('New Cut button not found - checking if we need to navigate to Trim & Cut screen...');
      
      // Try to find and click the Trim & Cut navigation button
      const trimCutRow = document.getElementById('entrypoint-trim-row');
      if (trimCutRow) {
        const trimCutLink = trimCutRow.querySelector('a');
        if (trimCutLink) {
          console.log('Navigating to Trim & Cut screen...');
          trimCutLink.click();
          await this.sleep(1500); // Wait for screen to load
          console.log('Navigated to Trim & Cut screen');
          
          // Try finding the button again after navigation
          newCutButton = this.findNewCutButton();
        }
      }
    }
    
    // If new cut button still not found, try to cancel the current incomplete cut
    if (!newCutButton) {
      const cancelBtn = document.getElementById('cancel-cut-button');
      if (cancelBtn && cancelBtn.offsetParent !== null) {
        console.log('New Cut button not found. Clicking cancel to exit current cut...');
        this.clickApproveButton(cancelBtn);
        await this.sleep(500);
        
        // Try finding the button again after canceling
        newCutButton = this.findNewCutButton();
      }
    }
    
    // If still not found, throw error
    if (!newCutButton) {
      throw new Error('New Cut button not found. Make sure you are in Trim & Cut mode.');
    }

    const targetCutCount = this.silentSections.length;
    let addedCuts = 0;
    let startIndex = this.resumeFromIndex || 0; // Resume from saved index if available

    // Click New Cut to start the first cut (only if starting fresh, not resuming)
    if (startIndex === 0) {
      newCutButton.click();
      await this.sleep(400);
    }
    // If resuming, New Cut was already clicked in continueCutApplication()

    for (let i = startIndex; i < targetCutCount; i++) {
      if (this.isPausingCuts) {
        this.updateStatus(`⏸ Paused at cut ${i}/${targetCutCount}. Click "Continue" to resume.`);
        this.resumeFromIndex = i;
        this.showContinueButton();
        break;
      }

      const section = this.silentSections[i];
      const startTimecode = this.formatTimecode(section.start);
      const endTimecode = this.formatTimecode(section.end);
      
      console.log(`\n=== CUT ${i + 1}/${targetCutCount} ===`);
      console.log(`Setting times: ${startTimecode} - ${endTimecode}`);
      
      // Get ALL timestamp inputs on the page
      const allInputs = document.querySelectorAll('ytcp-media-timestamp-input input[type="text"]');
      const inputArray = Array.from(allInputs);
      
      // Find the cut row inputs (exclude playhead)
      let startInput = null;
      let endInput = null;
      
      // Group ytcp-media-timestamp-input elements by parent to find pairs
      const timestampContainers = document.querySelectorAll('ytcp-media-timestamp-input');
      const containerArray = Array.from(timestampContainers);
      
      const parentMap = new Map();
      containerArray.forEach(container => {
        const parent = container.parentElement?.parentElement;
        if (parent) {
          if (!parentMap.has(parent)) parentMap.set(parent, []);
          parentMap.get(parent).push(container);
        }
      });
      
      // Find parent with exactly 2 timestamp containers (cut row)
      let cutRowContainers = null;
      for (const [parent, containers] of parentMap.entries()) {
        if (containers.length === 2) {
          cutRowContainers = containers;
        }
      }
      
      if (cutRowContainers && cutRowContainers.length === 2) {
        startInput = cutRowContainers[0].querySelector('input[type="text"]');
        endInput = cutRowContainers[1].querySelector('input[type="text"]');
      }
      
      // Fallback
      if (!startInput || !endInput) {
        console.log('Fallback: Using last 2 non-playhead inputs');
        const nonPlayhead = inputArray.filter(inp => {
          const aria = inp.getAttribute('aria-label') || '';
          const match = aria.match(/(\d+)\s*hours?\s*(\d+)\s*minutes?/i);
          if (match) {
            const mins = parseInt(match[2], 10);
            return mins < 5;
          }
          return true;
        });
        if (nonPlayhead.length >= 2) {
          startInput = nonPlayhead[nonPlayhead.length - 2];
          endInput = nonPlayhead[nonPlayhead.length - 1];
        }
      }
      
      if (!startInput || !endInput) {
        console.error('Could not find inputs. All inputs:', inputArray.map(i => i.getAttribute('aria-label')));
        throw new Error(`Cut ${i + 1}: Could not find start/end time inputs. Try clicking on New Cut`);
      }

      console.log(`Cut ${i + 1}: Setting ${startTimecode} - ${endTimecode}`);
      
      // Set start time
      this.setInputValueDirect(startInput, startTimecode);
      await this.sleep(20);
      
      // Set end time  
      this.setInputValueDirect(endInput, endTimecode);
      await this.sleep(20);
      
      // Find and click the checkmark button to confirm the cut
      const checkmarkButton = this.findCheckmarkButton(endInput);
      
      // Debug: check if button exists and is visible
      console.log(`\n--- CHECKMARK BUTTON DEBUG (Cut ${i + 1}) ---`);
      console.log(`Button found?`, checkmarkButton !== null);
      if (checkmarkButton) {
        console.log(`Button visible? (offsetParent !== null):`, checkmarkButton.offsetParent !== null);
        console.log(`Button aria-disabled:`, checkmarkButton.getAttribute('aria-disabled'));
        console.log(`Button in DOM:`, document.body.contains(checkmarkButton));
        console.log(`All approve-cut-buttons on page:`, document.querySelectorAll('#approve-cut-button').length);
      }
      
      if (checkmarkButton) {
        console.log(`Found approve-cut-button, clicking it...`);
        this.clickApproveButton(checkmarkButton);
        await this.sleep(100);
        console.log(`✓ Clicked checkmark button for cut ${i + 1}`);
      } else {
        console.warn(`Checkmark button (approve-cut-button) NOT found for cut ${i + 1}!`);
        console.warn(`Trying fallback with Enter key`);
        endInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        await this.sleep(400);
      }
      
      // Wait for cut to be committed before moving playhead
      await this.sleep(50);
      
      // Move playhead to the start of the NEXT cut so "New Cut" becomes enabled
      // The playhead is a standalone ytcp-media-timestamp-input (not part of a cut row)
      const playheadInput = this.findPlayheadInput();
      if (playheadInput && i + 1 < targetCutCount) {
        // Move to the start of the next cut
        const nextSection = this.silentSections[i + 1];
        const nextStartTimecode = this.formatTimecode(nextSection.start);
        this.setInputValueDirect(playheadInput, nextStartTimecode);
        await this.sleep(50);
        console.log(`✓ Moved playhead to ${nextStartTimecode} (start of next cut)`);
      } else if (playheadInput && i + 1 === targetCutCount) {
        // Last cut - move playhead to end of this cut
        const playheadTimecode = this.addFramesToTimecode(endTimecode, 1);
        this.setInputValueDirect(playheadInput, playheadTimecode);
        await this.sleep(50);
        console.log(`✓ Moved playhead to ${playheadTimecode} (end of final cut)`);
      }
      
      // Click New Cut button to start the next one
      console.log(`Clicking New Cut button...`);
      const newCutBtn = this.findNewCutButton();
      if (!newCutBtn) {
        console.error('ERROR: New Cut button not found!');
        throw new Error(`Cut ${i + 1}: New Cut button not found after setting up cut`);
      }
      console.log(`Found button with id="${newCutBtn.id}" and aria-label="${newCutBtn.getAttribute('aria-label')}"`);
      newCutBtn.click();
      await this.sleep(100);
      
      addedCuts++;
      this.updateStatus(`Applied cut ${addedCuts}/${targetCutCount} - DO NOT CLICK ON THE TIMELINE!`);
      console.log(`✓✓✓ Cut ${addedCuts}/${targetCutCount} complete: ${section.start}s - ${section.end}s\n`);
      
      // Periodically clean up hidden DOM elements to prevent memory leaks
      if (addedCuts % 25 === 0) {
        this.cleanupHiddenElements();
      }
    }

    if (this.isPausingCuts) {
      console.log(`Paused after ${addedCuts}/${targetCutCount} cuts.`);
    }

    return { uiApplied: true, cuts: addedCuts };
  }
  
  setInputValueDirect(input, value) {
    input.focus();
    input.select();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async waitForCutInList(expectedCount, timeout) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      // Count cuts in the list by looking for elements that indicate a cut row
      const cutItems = document.querySelectorAll('[role="listitem"]');
      let cutCount = 0;
      cutItems.forEach(item => {
        const inputs = item.querySelectorAll('ytcp-media-timestamp-input');
        if (inputs.length >= 2) cutCount++;
      });
      
      if (cutCount >= expectedCount) {
        console.log(`Cut list now has ${cutCount} cuts`);
        return true;
      }
      await this.sleep(100);
    }
    console.warn(`Timeout waiting for cut ${expectedCount} to appear in list`);
    return false;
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

  async waitForTimestampInputIncrease(panelRoot, initialCount, timeout) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const newCount = this.getAllTimestampInputs(panelRoot).length;
      if (newCount > initialCount) {
        return true;
      }
      await this.sleep(100);
    }
    console.warn(`Timestamp inputs didn't increase after ${timeout}ms. Initial: ${initialCount}, Current: ${this.getAllTimestampInputs(panelRoot).length}`);
    return false;
  }

  async waitForInputs(panelRoot, timeout) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const { startInput, endInput } = this.getNewCutTimeInputs(panelRoot);
      if (startInput && endInput) return;
      await this.sleep(100);
    }
  }

  findNewCutButton() {
    // The New Cut button has id="new-cut-button" - be very specific
    const newCutButton = document.getElementById('new-cut-button');
    if (newCutButton) {
      // Make sure it's not disabled and not the edit button
      if (newCutButton.hasAttribute('aria-disabled') && newCutButton.getAttribute('aria-disabled') === 'true') {
        console.warn('New Cut button is disabled');
        return null;
      }
      // Make sure it's not an edit button
      if (newCutButton.id.includes('edit') || newCutButton.getAttribute('aria-label')?.includes('Edit')) {
        console.warn('Found edit button, not new cut button');
        return null;
      }
      return newCutButton;
    }
    
    // Fallback: look for the inner button element with exact aria-label
    const innerButton = document.querySelector('button[aria-label="New Cut"]:not([aria-disabled="true"])');
    if (innerButton) {
      return innerButton;
    }
    
    // Last resort: search, but exclude any edit buttons
    const buttons = Array.from(document.querySelectorAll('button'));
    return buttons.find((btn) => {
      const id = btn.id || '';
      const text = (btn.textContent || '').trim().toLowerCase();
      const aria = (btn.getAttribute('aria-label') || '').trim().toLowerCase();
      // Explicitly exclude edit buttons
      if (id.includes('edit') || text.includes('edit') || aria.includes('edit')) {
        return false;
      }
      return /new cut/i.test(text) || /new cut/i.test(aria) || /add cut/i.test(text) || /add cut/i.test(aria);
    });
  }

  findCheckmarkButton(endInput) {
    // There may be multiple approve-cut-buttons (old hidden ones and the current visible one)
    // Find the VISIBLE one
    const allButtons = document.querySelectorAll('#approve-cut-button');
    
    for (const btn of allButtons) {
      // Check if button is visible (offsetParent !== null means visible)
      if (btn.offsetParent !== null) {
        return btn;
      }
    }
    
    // Fallback: return the last one (most recently created)
    if (allButtons.length > 0) {
      return allButtons[allButtons.length - 1];
    }
    
    return null;
  }

  cleanupHiddenElements() {
    // Remove old hidden approve-cut-buttons to prevent memory leaks
    const allButtons = document.querySelectorAll('#approve-cut-button');
    
    // Keep only the last (current) button, remove all others
    if (allButtons.length > 1) {
      for (let i = 0; i < allButtons.length - 1; i++) {
        const btn = allButtons[i];
        if (btn.parentElement) {
          btn.parentElement.removeChild(btn);
        }
      }
      console.log(`Cleaned up ${allButtons.length - 1} hidden approve-cut-buttons`);
    }
    
    // Also try to clear any hidden ytcp-media-timestamp-input elements
    const allInputs = document.querySelectorAll('ytcp-media-timestamp-input');
    let hiddenCount = 0;
    allInputs.forEach(input => {
      if (input.offsetParent === null && input.parentElement) {
        // Only remove if it's truly not visible and not the playhead
        const parent = input.parentElement?.parentElement;
        if (parent && !parent.hasAttribute('data-keep')) {
          try {
            input.parentElement.removeChild(input);
            hiddenCount++;
          } catch (e) {
            // Ignore removal errors
          }
        }
      }
    });
    if (hiddenCount > 0) {
      console.log(`Cleaned up ${hiddenCount} hidden timestamp inputs`);
    }
    
    // Force garbage collection suggestion (browsers may ignore this)
    if (window.gc) {
      window.gc();
      console.log('Garbage collection triggered');
    }
  }

  clickApproveButton(button) {
    // The approve-cut-button is a ytcp-icon-button Web Component
    // Focus the button first, then dispatch mouse events
    
    if (!button) return false;
    
    console.log(`Attempting to click approve button:`, button.id);
    
    // Focus the button
    button.focus();
    
    // Dispatch mousedown
    button.dispatchEvent(new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    
    // Dispatch mouseup
    button.dispatchEvent(new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    
    // Dispatch click
    button.dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    
    // Also try the standard click method
    button.click();
    
    return true;
  }

  findPlayheadInput() {
    // The playhead input is the standalone ytcp-media-timestamp-input (not part of a cut row)
    // It's the one at the bottom left that shows the current playhead position
    const allTimestampContainers = document.querySelectorAll('ytcp-media-timestamp-input');
    
    // Group by parent to identify which ones are cut rows (have exactly 2 in the group)
    const parentMap = new Map();
    allTimestampContainers.forEach(container => {
      const parent = container.parentElement?.parentElement;
      if (parent) {
        if (!parentMap.has(parent)) parentMap.set(parent, []);
        parentMap.get(parent).push(container);
      }
    });
    
    // Find the standalone one (parent with only 1 container = playhead)
    for (const [parent, containers] of parentMap.entries()) {
      if (containers.length === 1) {
        const input = containers[0].querySelector('input[type="text"]');
        if (input) return input;
      }
    }
    
    return null;
  }

  getCutsPanelRoot(newCutButton) {
    let node = newCutButton;
    const fallbackCandidates = [];
    while (node && node !== document.body) {
      if (node.querySelectorAll) {
        const inputCount = node.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]').length;
        if (inputCount >= 2) {
          const isDialogLike = node.matches && node.matches('ytcp-dialog, ytcp-modal, ytcp-video-editor-trim-dialog, ytcp-video-editor-trim, ytcp-video-editor');
          const hasCutsHeader = Array.from(node.querySelectorAll('*')).some((el) => el.childElementCount === 0 && /\bcuts?\b/i.test((el.textContent || '').trim()));
          if (hasCutsHeader || isDialogLike) {
            return node;
          }
          fallbackCandidates.push(node);
        }
      }
      node = node.parentElement;
    }
    return fallbackCandidates[0] || document;
  }

  getNewCutTimeInputs(panelRoot) {
    const root = panelRoot || document;
    // 1) If focus is on a timestamp input, use its row
    const active = document.activeElement;
    if (active && active.matches('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]')) {
      const activeRow = active.closest('[role="listitem"]');
      if (activeRow && root.contains(activeRow)) {
        const rowInputs = Array.from(activeRow.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
        if (rowInputs.length >= 2) {
          const startInput = rowInputs.find((input) => /start/i.test(input.getAttribute('aria-label') || '')) || rowInputs[0];
          const endInput = rowInputs.find((input) => /end/i.test(input.getAttribute('aria-label') || '')) || rowInputs[1];
          return { startInput, endInput };
        }
      }
    }

    // 2) Find the row whose inputs are still at default (0) values
    const cutRows = this.getCutRows(root);

    for (const row of cutRows) {
      const rowInputs = Array.from(row.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
      if (rowInputs.length >= 2) {
        const values = rowInputs.map((input) => (input.value || '').trim());
        const looksZero = values.every((val) => this.isZeroTimecode(val));
        if (looksZero) {
          const startInput = rowInputs.find((input) => /start/i.test(input.getAttribute('aria-label') || '')) || rowInputs[0];
          const endInput = rowInputs.find((input) => /end/i.test(input.getAttribute('aria-label') || '')) || rowInputs[1];
          return { startInput, endInput };
        }
      }
    }

    // 3) Fallback: last cut row inputs
    return this.getLastCutTimeInputs(root);
  }

  getLastCutTimeInputs(panelRoot) {
    const root = panelRoot || document;
    // Prefer inputs within the last cut row to avoid picking unrelated timestamp inputs
    const cutRows = this.getCutRows(root);

    if (cutRows.length > 0) {
      const lastRow = cutRows[cutRows.length - 1];
      const rowInputs = Array.from(lastRow.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
      if (rowInputs.length >= 2) {
        const startInput = rowInputs.find((input) => /start/i.test(input.getAttribute('aria-label') || '')) || rowInputs[0];
        const endInput = rowInputs.find((input) => /end/i.test(input.getAttribute('aria-label') || '')) || rowInputs[1];
        return { startInput, endInput };
      }
    }

    console.warn('No cut rows found in panel root.');
    return { startInput: null, endInput: null };
  }

  getAllTimestampInputs(panelRoot) {
    const root = panelRoot || document;
    return Array.from(root.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
  }

  getCutRows(panelRoot) {
    const root = panelRoot || document;
    const listRoot = this.getCutListRoot(root);
    const rows = Array.from(listRoot.querySelectorAll('[role="listitem"]'));
    const candidates = rows.filter((row) => row.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]').length >= 2);
    if (candidates.length === 0) return [];

    const withControls = candidates.filter((row) => {
      return !!row.querySelector('button[aria-label*="delete" i], button[aria-label*="remove" i], button[aria-label*="cut" i]');
    });
    if (withControls.length > 0) return withControls;

    const withLabels = candidates.filter((row) => {
      const inputs = Array.from(row.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]'));
      return inputs.some((input) => this.inputHasStartEndLabel(input));
    });
    if (withLabels.length > 0) return withLabels;

    return candidates;
  }

  getCutListRoot(panelRoot) {
    const root = panelRoot || document;
    const rows = Array.from(root.querySelectorAll('[role="listitem"]'));
    if (rows.length === 0) return root;

    const parentCounts = new Map();
    for (const row of rows) {
      const inputs = row.querySelectorAll('ytcp-media-timestamp-input input[type="text"], .ytcp-media-timestamp-input input[type="text"]');
      if (inputs.length < 2) continue;
      const parent = row.parentElement;
      if (!parent) continue;
      const count = parentCounts.get(parent) || 0;
      parentCounts.set(parent, count + 1);
    }

    let bestParent = null;
    let bestCount = 0;
    for (const [parent, count] of parentCounts.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestParent = parent;
      }
    }

    return bestParent || root;
  }

  inputHasStartEndLabel(input) {
    const aria = (input.getAttribute('aria-label') || '').toLowerCase();
    const placeholder = (input.getAttribute('placeholder') || '').toLowerCase();
    return aria.includes('start') || aria.includes('end') || placeholder.includes('start') || placeholder.includes('end');
  }

  isZeroTimecode(value) {
    const normalized = (value || '').trim();
    if (!normalized) return true;
    return /^0+:0+(:0+)?(:0+)?(\.0+)?$/i.test(normalized);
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

  async setTimecodeWithRetry(input, value, label) {
    const maxAttempts = 4;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        input.focus();
        input.click();
      } catch (e) {
        // ignore focus errors
      }

      await this.typeTimecode(input, value);
      await this.sleep(120 + attempt * 60);

      const current = (input.value || '').trim();
      if (current && !this.isZeroTimecode(current)) {
        return;
      }
      console.warn(`Retrying ${label} timecode set (attempt ${attempt})`, { value, current });
    }
  }

  async typeTimecode(input, value) {
    // Clear existing value
    input.focus();
    try {
      input.setSelectionRange(0, input.value.length);
    } catch (e) {
      // ignore selection errors
    }
    this.setInputValue(input, '');
    await this.sleep(20);

    // Type value character by character to trigger internal mask logic
    let current = '';
    for (const ch of value) {
      current += ch;
      this.setInputValue(input, current);
      input.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keypress', { key: ch, bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true }));
      await this.sleep(10);
    }

    // Commit value
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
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

  addFramesToTimecode(timecode, framesToAdd) {
    // Parse H:MM:SS:FF format and add frames
    const parts = timecode.split(':');
    let hours = parseInt(parts[0], 10);
    let minutes = parseInt(parts[1], 10);
    let seconds = parseInt(parts[2], 10);
    let frames = parseInt(parts[3], 10);
    
    const fps = 60;
    frames += framesToAdd;
    
    // Handle frame overflow
    if (frames >= fps) {
      seconds += Math.floor(frames / fps);
      frames = frames % fps;
    }
    
    // Handle second overflow
    if (seconds >= 60) {
      minutes += Math.floor(seconds / 60);
      seconds = seconds % 60;
    }
    
    // Handle minute overflow
    if (minutes >= 60) {
      hours += Math.floor(minutes / 60);
      minutes = minutes % 60;
    }
    
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    const ff = String(frames).padStart(2, '0');
    return `${hours}:${mm}:${ss}:${ff}`;
  }

  parseTimecodeToSeconds(timecode) {
    const fps = 60;
    const parts = (timecode || '').trim().split(':').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    while (parts.length < 4) parts.unshift('0');
    const [hh, mm, ss, ff] = parts.map((p) => parseInt(p, 10) || 0);
    return hh * 3600 + mm * 60 + ss + (ff / fps);
  }

  async verifyTimecodePair(startInput, endInput, expectedStart, expectedEnd) {
    await this.sleep(120);
    const startVal = (startInput.value || '').trim();
    const endVal = (endInput.value || '').trim();
    const startSec = this.parseTimecodeToSeconds(startVal);
    const endSec = this.parseTimecodeToSeconds(endVal);
    if (startSec === null || endSec === null) return false;
    const fps = 60;
    const tol = 1 / fps + 0.0001;
    const startOk = Math.abs(startSec - expectedStart) <= tol;
    const endOk = Math.abs(endSec - expectedEnd) <= tol;
    return startOk && endOk;
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  clickOutsideInputs() {
    const target = document.querySelector('ytcp-app') || document.body;
    if (target) {
      target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }

  ensurePageBridgeLoaded() {
    return new Promise((resolve, reject) => {
      if (!window.chrome?.runtime?.getURL) {
        reject(new Error('Extension runtime unavailable. Refresh the page or reload the extension.'));
        return;
      }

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
