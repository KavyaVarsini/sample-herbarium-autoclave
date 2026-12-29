/**
 * Lightweight zero-dependency Web Audio API synthesizer for Herbarium Autoclave.
 * Gracefully degrades if audio is blocked or unsupported.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = 'sine', gainPeak = 0.08, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(520, 0.06, 'triangle', 0.06, 360);
  }

  playSeal() {
    this.playTone(220, 0.22, 'sine', 0.07, 440);
  }

  playSterile() {
    this.playTone(523.25, 0.18, 'sine', 0.07);
    setTimeout(() => this.playTone(659.25, 0.24, 'sine', 0.07), 90);
  }

  playFault() {
    this.playTone(170, 0.24, 'sawtooth', 0.06, 110);
  }

  playVictory() {
    this.playTone(523.25, 0.18, 'triangle', 0.08);
    setTimeout(() => this.playTone(659.25, 0.18, 'triangle', 0.08), 110);
    setTimeout(() => this.playTone(783.99, 0.32, 'triangle', 0.09), 220);
  }
}

export const sound = new SoundEngine();
