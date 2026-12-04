// HELIOPAUSE — synthesized Web Audio effects; no audio files anywhere.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});

  class AudioSynthesizer {
    constructor() {
      this.ctx = null;
      this.master = null;
    }
    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    }
    tone(freqFrom, freqTo, duration, type, volume, delay = 0) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + duration);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }
    playScanPulse() {
      this.tone(620, 1180, 0.16, 'sine', 0.5);
    }
    playDiscoveryChime() {
      this.tone(523, 523, 0.14, 'triangle', 0.55);
      this.tone(784, 784, 0.22, 'triangle', 0.55, 0.11);
    }
    playRelicFanfare() {
      const notes = [392, 523, 659, 784];
      notes.forEach((f, i) => this.tone(f, f, 0.24, 'triangle', 0.6, i * 0.09));
      this.tone(1046, 1046, 0.4, 'sine', 0.4, 0.38);
    }
    playHazardHit() {
      this.tone(140, 48, 0.28, 'square', 0.7);
      this.tone(90, 40, 0.32, 'sawtooth', 0.4, 0.02);
    }
    playUpgradeClick() {
      this.tone(880, 660, 0.07, 'square', 0.3);
      this.tone(1320, 1320, 0.1, 'sine', 0.35, 0.05);
    }
    playWarpJump() {
      this.tone(160, 1440, 0.7, 'sawtooth', 0.35);
      this.tone(80, 720, 0.7, 'sine', 0.5, 0.05);
      this.tone(1200, 2400, 0.5, 'triangle', 0.25, 0.25);
    }
  }

  H.AudioSynthesizer = AudioSynthesizer;
})();
