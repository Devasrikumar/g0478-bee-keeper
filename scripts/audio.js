// Web Audio API synthesizer for Starfall Defender
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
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

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq, endFreq, duration, type = "square", volume = 0.08 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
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
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playShoot(rapid = false) {
    this.playTone({
      freq: rapid ? 980 : 760,
      endFreq: 210,
      duration: 0.09,
      type: "sawtooth",
      volume: 0.05,
    });
  }

  playExplosion(big = false) {
    this.playTone({
      freq: big ? 140 : 210,
      endFreq: 35,
      duration: big ? 0.32 : 0.18,
      type: "triangle",
      volume: big ? 0.16 : 0.1,
    });
  }

  playPowerUp() {
    this.playTone({ freq: 520, endFreq: 780, duration: 0.12, type: "sine", volume: 0.09 });
    setTimeout(() => {
      this.playTone({ freq: 780, endFreq: 1040, duration: 0.14, type: "sine", volume: 0.09 });
    }, 90);
  }

  playHit() {
    this.playTone({ freq: 180, endFreq: 55, duration: 0.25, type: "sawtooth", volume: 0.13 });
  }

  playWave() {
    const notes = [440, 554, 659];
    notes.forEach((n, i) => {
      setTimeout(() => {
        this.playTone({ freq: n, duration: 0.14, type: "triangle", volume: 0.07 });
      }, i * 100);
    });
  }
}

window.SoundEngine = SoundEngine;
