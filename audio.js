/**
 * ============================================================
 *  AUDIO ENGINE: Custom MP3 + Chiptune Mario/Terraria Fallback
 * ============================================================
 *  Otomatis memakai file MP3 di assets/music/bgm.mp3 jika ada.
 *  Jika belum ada (atau diblokir), otomatis memainkan musik
 *  chiptune 2D yang hangat & ceria lewat Web Audio API!
 */

class GameAudio {
  constructor(config) {
    this.config = config || { bgmPath: "", victoryPath: "", bgmVolume: 0.45, sfxVolume: 0.55 };
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.mode = "bgm"; // 'bgm' | 'victory'

    // Custom HTML5 Audio elements
    this.bgmEl = null;
    this.victoryEl = null;
    this.hasCustomBgm = false;
    this.hasCustomVictory = false;
    this.customBgmObjectUrl = null;

    // Chiptune sequencer state
    this.seqTimer = null;
    this.seqStep = 0;
    this.activeMusicSource = "none"; // 'mp3' | 'chiptune' | 'none'

    this._preloadCustomAudio();
  }

  _preloadCustomAudio() {
    if (this.config.bgmPath) {
      const el = new Audio();
      el.preload = "auto";
      el.src = this.config.bgmPath;
      this._attachBgmElement(el);
      el.addEventListener("loadedmetadata", () => {
        if (this.bgmEl === el && !this.started) {
          this._seekBgmToStart();
        }
      }, { once: true });
      el.addEventListener("error", () => {
        if (this.bgmEl === el) {
          this.hasCustomBgm = false;
          if (this.started && this.mode === "bgm" && !this.muted && this.activeMusicSource !== "chiptune") {
            this._startChiptune("bgm");
          }
        }
      });
    }
    if (this.config.victoryPath) {
      const el = new Audio();
      el.preload = "auto";
      el.src = this.config.victoryPath;
      this.victoryEl = el;
      this.hasCustomVictory = true;
      this.victoryEl.loop = false;
      this.victoryEl.volume = this.config.bgmVolume ?? 0.45;
      el.addEventListener("loadedmetadata", () => {
        if (this.victoryEl === el && this.mode !== "victory") {
          this._seekVictoryToStart();
        }
      }, { once: true });
      el.addEventListener("ended", () => {
        if (this.mode === "victory" && !this.muted) {
          this._seekTo(this.victoryEl, this.config.victoryStartTime);
          this.victoryEl.play().catch(() => {});
        }
      });
      el.addEventListener("error", () => {
        if (this.victoryEl === el) {
          this.hasCustomVictory = false;
        }
      });
    }
  }

  _attachBgmElement(el) {
    this.bgmEl = el;
    this.hasCustomBgm = true;
    this.bgmEl.loop = false;
    this.bgmEl.volume = this.config.bgmVolume ?? 0.45;
    this._seekTo(this.bgmEl, this.config.bgmStartTime);
    this.bgmEl.addEventListener("ended", () => {
      if (this.mode === "bgm" && !this.muted) {
        this._seekTo(this.bgmEl, this.config.bgmStartTime);
        this.bgmEl.play().catch(() => {});
      }
    });
  }

  _seekTo(el, startSec) {
    if (!el) return;
    const start = Number(startSec);
    const target = Number.isFinite(start) && start > 0 ? start : 0;
    const applySeek = () => {
      try {
        if (Number.isFinite(el.duration) && el.duration > 0) {
          el.currentTime = Math.min(target, Math.max(0, el.duration - 1));
        } else {
          el.currentTime = target;
        }
      } catch (_) {
        // Ignore seek errors before metadata is ready
      }
    };
    if (el.readyState >= 1) {
      applySeek();
    } else {
      el.addEventListener("loadedmetadata", applySeek, { once: true });
    }
  }

  _seekBgmToStart() {
    this._seekTo(this.bgmEl, this.config.bgmStartTime);
  }

  _seekVictoryToStart() {
    this._seekTo(this.victoryEl, this.config.victoryStartTime);
  }

  _tryLoadAudio(src, onReady) {
    const el = new Audio();
    el.preload = "auto";
    el.addEventListener("canplay", () => onReady(el), { once: true });
    el.addEventListener("error", () => {
      // Silently fallback to chiptune
    }, { once: true });
    el.src = src;
  }

  setCustomBgmFromFile(file) {
    if (!file) return;
    if (this.customBgmObjectUrl) {
      URL.revokeObjectURL(this.customBgmObjectUrl);
    }
    const url = URL.createObjectURL(file);
    this.customBgmObjectUrl = url;
    if (this.bgmEl) {
      this.bgmEl.pause();
    }
    const el = new Audio(url);
    el.addEventListener("loadedmetadata", () => this._seekBgmToStart(), { once: true });
    this._attachBgmElement(el);
    if (this.started && !this.muted && this.mode === "bgm") {
      this._switchToCustomBgm(true);
    }
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  startBgm() {
    this._ensureContext();
    this.started = true;
    this.mode = "bgm";
    if (this.victoryEl) {
      this.victoryEl.pause();
      this._seekVictoryToStart();
      // Prime victory audio on first user gesture so iOS Safari allows later playback
      if (!this._victoryPrimed) {
        this._victoryPrimed = true;
        const prevVol = this.victoryEl.volume;
        this.victoryEl.volume = 0;
        const p = this.victoryEl.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            this.victoryEl.volume = prevVol;
            if (this.mode !== "victory") {
              this.victoryEl.pause();
              this._seekVictoryToStart();
            }
          }).catch(() => {
            this.victoryEl.volume = prevVol;
          });
        } else {
          this.victoryEl.volume = prevVol;
        }
      }
    }
    if (this.muted) return;

    if (this.hasCustomBgm && this.bgmEl) {
      this._switchToCustomBgm(true);
    } else {
      this._startChiptune("bgm");
    }
  }

  startVictoryMusic() {
    this._ensureContext();
    this.started = true;
    this.mode = "victory";
    if (this.bgmEl) {
      this.bgmEl.pause();
    }
    this._stopChiptune();
    if (this.muted) return;

    this.playVictoryFanfare();

    setTimeout(() => {
      if (this.muted || this.mode !== "victory") return;
      if (this.hasCustomVictory && this.victoryEl) {
        this._seekVictoryToStart();
        this.victoryEl.play().catch(() => this._startChiptune("victory"));
        this.activeMusicSource = "mp3";
      } else if (this.hasCustomBgm && this.bgmEl) {
        // Keep playing user's beloved song smoothly for celebration if no separate victory.mp3
        this.bgmEl.play().catch(() => this._startChiptune("victory"));
        this.activeMusicSource = "mp3";
      } else {
        this._startChiptune("victory");
      }
    }, 1500);
  }

  _switchToCustomBgm(resetToStart = false) {
    this._stopChiptune();
    if (this.bgmEl) {
      if (resetToStart) {
        this._seekBgmToStart();
      }
      this.bgmEl.play().then(() => {
        this.activeMusicSource = "mp3";
      }).catch(() => {
        this._startChiptune("bgm");
      });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.bgmEl) this.bgmEl.pause();
      if (this.victoryEl) this.victoryEl.pause();
      this._stopChiptune();
    } else if (this.started) {
      if (this.mode === "victory") {
        if (this.hasCustomVictory && this.victoryEl) {
          this.victoryEl.play().catch(() => this._startChiptune("victory"));
        } else if (this.hasCustomBgm && this.bgmEl) {
          this.bgmEl.play().catch(() => this._startChiptune("victory"));
        } else {
          this._startChiptune("victory");
        }
      } else {
        if (this.hasCustomBgm && this.bgmEl) {
          this.bgmEl.play().catch(() => this._startChiptune("bgm"));
        } else {
          this._startChiptune("bgm");
        }
      }
    }
    return this.muted;
  }

  // ---- Cozy Mario + Terraria-inspired Chiptune Sequencer ----
  _startChiptune(track) {
    this._stopChiptune();
    if (!this.ctx || this.muted) return;
    this.activeMusicSource = "chiptune";
    this.seqStep = 0;

    // Notes in Hz
    const N = {
      _: 0,
      C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
      C6: 1046.50
    };

    // Cheerful cozy adventure melody (32 steps = 4 bars of 8th notes)
    const bgmLead = [
      N.E5, N.G5, N.C5, N._,  N.D5, N.E5, N.G5, N._,
      N.A5, N.G5, N.E5, N.C5, N.D5, N._,  N._,  N._,
      N.F5, N.E5, N.D5, N.C5, N.E5, N.G5, N.A5, N._,
      N.G5, N.E5, N.D5, N.E5, N.C5, N._,  N._,  N._
    ];
    const bgmBass = [
      N.C3, N._, N.G3, N._, N.C3, N._, N.G3, N._,
      N.F3, N._, N.C4, N._, N.G3, N._, N.D4, N._,
      N.A3, N._, N.E4, N._, N.F3, N._, N.C4, N._,
      N.G3, N._, N.D4, N._, N.C3, N.G3, N.C4, N._
    ];

    const victoryLead = [
      N.C5, N.E5, N.G5, N.C6, N._,  N.B5, N.A5, N.G5,
      N.A5, N.G5, N.F5, N.E5, N.G5, N._,  N._,  N._,
      N.F5, N.A5, N.C6, N.B5, N.A5, N.G5, N.E5, N.C5,
      N.D5, N.E5, N.G5, N.B5, N.C6, N._,  N._,  N._
    ];
    const victoryBass = [
      N.C3, N.G3, N.C4, N.G3, N.A3, N.E4, N.A3, N.E4,
      N.F3, N.C4, N.F3, N.C4, N.G3, N.D4, N.G3, N.D4,
      N.F3, N.C4, N.G3, N.D4, N.E3, N.B3, N.A3, N.E4,
      N.D3, N.A3, N.G3, N.D4, N.C3, N.G3, N.C4, N._
    ];

    const lead = track === "victory" ? victoryLead : bgmLead;
    const bass = track === "victory" ? victoryBass : bgmBass;
    const tempoMs = track === "victory" ? 175 : 205;

    const tick = () => {
      if (this.muted || !this.ctx) return;
      const i = this.seqStep % lead.length;
      const now = this.ctx.currentTime;
      const vol = (this.config.bgmVolume ?? 0.45) * 0.22;

      if (lead[i] > 0) {
        this._tone(lead[i], "triangle", now, tempoMs / 1000 * 0.85, vol);
        this._tone(lead[i] * 0.5, "sine", now, tempoMs / 1000 * 0.7, vol * 0.35);
      }
      if (bass[i] > 0) {
        this._tone(bass[i], "sine", now, tempoMs / 1000 * 0.9, vol * 0.8);
      }
      this.seqStep++;
    };

    tick();
    this.seqTimer = setInterval(tick, tempoMs);
  }

  _stopChiptune() {
    if (this.seqTimer) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  _tone(freq, type, startTime, duration, volume, endFreq = null) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // ---- Retro Sound Effects ----
  playJump(isDouble = false) {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.22;
    if (isDouble) {
      this._tone(420, "square", t, 0.12, v * 0.7, 860);
    } else {
      this._tone(270, "square", t, 0.14, v * 0.7, 580);
    }
  }

  playCollect() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.24;
    this._tone(660, "triangle", t, 0.07, v);
    this._tone(990, "triangle", t + 0.06, 0.14, v);
  }

  playBump() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.25;
    this._tone(220, "square", t, 0.08, v, 380);
    this._tone(520, "triangle", t + 0.06, 0.12, v);
  }

  playStomp() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.25;
    this._tone(300, "square", t, 0.07, v, 140);
    this._tone(540, "triangle", t + 0.05, 0.12, v, 760);
  }

  playBounce() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.24;
    this._tone(260, "sine", t, 0.18, v, 740);
  }

  playOopsy() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.2;
    this._tone(340, "triangle", t, 0.12, v, 210);
  }

  playQuestUnlock() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.28;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone(f, "triangle", t + idx * 0.09, 0.22, v);
    });
  }

  playVictoryFanfare() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.3;
    const seq = [
      [523.25, 0.00, 0.12],
      [659.25, 0.12, 0.12],
      [783.99, 0.24, 0.12],
      [1046.5, 0.38, 0.24],
      [783.99, 0.64, 0.14],
      [1046.5, 0.80, 0.55]
    ];
    seq.forEach(([f, offset, dur]) => {
      this._tone(f, "triangle", t + offset, dur, v);
      this._tone(f * 0.5, "sine", t + offset, dur, v * 0.6);
    });
  }

  playFirework() {
    this._ensureContext();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = (this.config.sfxVolume ?? 0.55) * 0.14;
    this._tone(900 + Math.random() * 500, "sine", t, 0.15, v, 240);
  }
}

window.GameAudio = GameAudio;
