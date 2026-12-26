// Web Audio API synthesizer for Starfall Defender (Garden Edition)
const AUDIO_VOLUME_KEY = "starfall_defender_volume";

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    const savedVol = Number(localStorage.getItem(AUDIO_VOLUME_KEY));
    this.volume = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 ? savedVol : 0.7;

    this.musicTimer = null;
    this.birdTimer = null;
    this.musicStep = 0;
    this.buzzOsc = null;
    this.buzzGain = null;
    this.ambientActive = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    localStorage.setItem(AUDIO_VOLUME_KEY, String(this.volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
    return this.volume;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  playTone({ freq, endFreq, duration, type = "square", volume = 0.08, delay = 0 }) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ===== Ambient Nature Music, Birds & Bee Buzzing =====
  startAmbience() {
    this.unlock();
    if (!this.ctx || this.ambientActive) return;
    this.ambientActive = true;

    // Gentle pentatonic garden melody loop
    const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 587.33];
    this.musicTimer = setInterval(() => {
      if (!this.ambientActive || this.muted) return;
      const note = melody[this.musicStep % melody.length];
      this.playTone({ freq: note, duration: 0.42, type: "sine", volume: 0.025 });
      if (this.musicStep % 4 === 0) {
        this.playTone({ freq: note / 2, duration: 0.75, type: "triangle", volume: 0.02 });
      }
      this.musicStep += 1;
    }, 520);

    // Occasional cheerful bird chirps
    this.birdTimer = setInterval(() => {
      if (!this.ambientActive || this.muted || Math.random() > 0.65) return;
      this.playBirdChirp();
    }, 3200);

    // Soft continuous bee buzz
    this.buzzOsc = this.ctx.createOscillator();
    this.buzzGain = this.ctx.createGain();
    this.buzzOsc.type = "sawtooth";
    this.buzzOsc.frequency.value = 148;
    this.buzzGain.gain.value = 0.008;
    this.buzzOsc.connect(this.buzzGain);
    this.buzzGain.connect(this.masterGain);
    this.buzzOsc.start();
  }

  stopAmbience() {
    this.ambientActive = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.birdTimer) {
      clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.buzzOsc) {
      try {
        this.buzzOsc.stop();
        this.buzzOsc.disconnect();
      } catch (_) {}
      this.buzzOsc = null;
      this.buzzGain = null;
    }
  }

  playBirdChirp() {
    const base = 1700 + Math.random() * 600;
    this.playTone({ freq: base, endFreq: base * 1.45, duration: 0.09, type: "sine", volume: 0.035 });
    this.playTone({ freq: base * 1.15, endFreq: base * 1.6, duration: 0.1, type: "sine", volume: 0.03, delay: 0.11 });
  }

  // ===== SFX =====
  playClick() {
    this.unlock();
    this.playTone({ freq: 620, endFreq: 860, duration: 0.06, type: "triangle", volume: 0.07 });
  }

  playFlowerCollect() {
    this.playTone({ freq: 660, endFreq: 880, duration: 0.11, type: "sine", volume: 0.09 });
    this.playTone({ freq: 880, endFreq: 1320, duration: 0.14, type: "sine", volume: 0.08, delay: 0.07 });
  }

  playShoot(rapid = false) {
    this.playTone({
      freq: rapid ? 980 : 760,
      endFreq: 210,
      duration: 0.09,
      type: "sawtooth",
      volume: 0.045,
    });
  }

  playExplosion(big = false) {
    this.playTone({
      freq: big ? 140 : 210,
      endFreq: 35,
      duration: big ? 0.32 : 0.18,
      type: "triangle",
      volume: big ? 0.14 : 0.09,
    });
  }

  playPowerUp() {
    this.playFlowerCollect();
  }

  playHit() {
    this.playTone({ freq: 180, endFreq: 55, duration: 0.25, type: "sawtooth", volume: 0.12 });
  }

  playWave() {
    this.playVictory();
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone({ freq: n, duration: 0.18, type: "triangle", volume: 0.085, delay: i * 0.11 });
    });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.playTone({ freq: n, duration: 0.26, type: "sawtooth", volume: 0.07, delay: i * 0.16 });
    });
  }
}

window.SoundEngine = SoundEngine;
