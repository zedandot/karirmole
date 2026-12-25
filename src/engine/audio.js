// Procedural Web Audio engine dengan bus routing (Master -> SFX / UI).
// Tanpa aset MP3 eksternal, tidak error saat autoplay diblokir browser.
export class AudioEngine {
  constructor(enabled = true) {
    this.enabled = !!enabled;
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.ui = null;
  }

  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.7;
      this.sfx.connect(this.master);

      this.ui = this.ctx.createGain();
      this.ui.gain.value = 0.45;
      this.ui.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0, this.ctx.currentTime, 0.02);
    }
  }

  _tone(bus, freq, dur, type = 'triangle', vol = 0.25, delay = 0, slideTo = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    const jitter = 1 + (Math.random() - 0.5) * 0.04;
    osc.frequency.setValueAtTime(freq * jitter, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo * jitter, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  play(name, pitch = 1) {
    const ctx = this._ensure();
    if (!ctx) return;
    switch (name) {
      case 'blip':
        this._tone(this.ui, 340 * pitch, 0.032, 'square', 0.055, 0, 390 * pitch);
        break;
      case 'click':
        this._tone(this.ui, 520, 0.06, 'triangle', 0.22, 0, 740);
        break;
      case 'hover':
        this._tone(this.ui, 660, 0.03, 'sine', 0.08);
        break;
      case 'toast':
        this._tone(this.ui, 784, 0.09, 'sine', 0.16);
        this._tone(this.ui, 1046, 0.11, 'sine', 0.14, 0.06);
        break;
      case 'good':
        this._tone(this.sfx, 440, 0.12, 'triangle', 0.25, 0);
        this._tone(this.sfx, 554, 0.14, 'triangle', 0.25, 0.07);
        this._tone(this.sfx, 659, 0.22, 'triangle', 0.28, 0.14);
        break;
      case 'bad':
        this._tone(this.sfx, 260, 0.16, 'sawtooth', 0.18, 0, 175);
        this._tone(this.sfx, 165, 0.24, 'triangle', 0.22, 0.1, 110);
        break;
      case 'savage':
        this._tone(this.sfx, 220, 0.22, 'sawtooth', 0.26, 0, 440);
        this._tone(this.sfx, 587, 0.18, 'square', 0.18, 0.06);
        this._tone(this.sfx, 880, 0.34, 'triangle', 0.3, 0.12);
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this._tone(this.sfx, f, 0.24, 'triangle', 0.26, i * 0.08));
        break;
      case 'lose':
        [330, 293, 246, 196].forEach((f, i) => this._tone(this.sfx, f, 0.26, 'sine', 0.22, i * 0.11));
        break;
      case 'champion':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this._tone(this.sfx, f, 0.45, 'triangle', 0.28, i * 0.09));
        this._tone(this.sfx, 261, 0.8, 'sawtooth', 0.14, 0.05);
        this._tone(this.sfx, 523, 0.9, 'sine', 0.2, 0.36);
        break;
    }
  }
}
