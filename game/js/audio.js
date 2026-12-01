// NEON RIFT — every sound is synthesized with WebAudio. No audio files,
// no network: oscillators and filtered noise, plus a quiet bass sequencer
// that keeps the arcade floor humming while you play.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicStep = 0;
    this.musicTimer = 0;
    this.bassLine = [55.0, 0, 65.41, 0, 49.0, 0, 58.27, 73.42];
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    } catch (err) {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  tone(freq, freqEnd, duration, type, volume, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), start);
    if (freqEnd && freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), start + duration);
    }
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  noiseBurst(duration, volume, filterFreq, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  shoot() {
    this.tone(880, 320, 0.09, 'square', 0.10);
  }

  explode(big) {
    this.noiseBurst(big ? 0.45 : 0.25, big ? 0.5 : 0.28, big ? 900 : 1400);
    this.tone(big ? 160 : 220, 40, big ? 0.4 : 0.25, 'sine', 0.5);
  }

  flip() {
    this.tone(240, 920, 0.16, 'sine', 0.22);
  }

  powerup() {
    this.tone(523.25, 523.25, 0.09, 'triangle', 0.2);
    this.tone(659.25, 659.25, 0.09, 'triangle', 0.2, 0.08);
    this.tone(783.99, 783.99, 0.16, 'triangle', 0.22, 0.16);
  }

  hit() {
    this.noiseBurst(0.3, 0.5, 700);
    this.tone(140, 55, 0.35, 'sawtooth', 0.35);
  }

  graze() {
    this.tone(1560, 1560, 0.05, 'sine', 0.12);
  }

  waveStart() {
    this.tone(392, 392, 0.1, 'triangle', 0.18);
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.18, 0.1);
  }

  gameOver() {
    const notes = [392, 311.13, 261.63, 196];
    notes.forEach((freq, i) => this.tone(freq, freq, 0.28, 'triangle', 0.22, i * 0.22));
  }

  click() {
    this.tone(1200, 900, 0.05, 'sine', 0.12);
  }

  musicUpdate(dt) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer += 0.24;
    const note = this.bassLine[this.musicStep % this.bassLine.length];
    this.musicStep += 1;
    if (note > 0) this.tone(note, note, 0.2, 'triangle', 0.07);
    if (this.musicStep % 2 === 0) this.noiseBurst(0.03, 0.03, 6000);
  }
}
