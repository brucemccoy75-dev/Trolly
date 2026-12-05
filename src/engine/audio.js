// Chiptune synth on the Web Audio API: NES-like square/triangle/noise voices, SFX and a looping tune.
const NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function freq(note) {
  if (!note) return 0;
  const m = /^([A-G]#?)(\d)$/.exec(note);
  const n = NOTE_INDEX[m[1]] + (parseInt(m[2], 10) + 1) * 12;
  return 440 * Math.pow(2, (n - 69) / 12);
}

// Original tune: bright and driving, 150 bpm, 8th notes. Two 8-bar phrases.
const MELODY = (
  'E5 G5 A5 G5 E5 . C5 D5 | E5 G5 A5 B5 A5 . G5 . | ' +
  'F5 A5 C6 A5 F5 . D5 E5 | G5 F5 E5 D5 C5 . . . | ' +
  'E5 G5 A5 G5 E5 . C5 D5 | E5 G5 A5 B5 C6 . B5 . | ' +
  'A5 C6 D6 C6 A5 . G5 A5 | B5 A5 G5 F5 E5 . . . | ' +
  'C6 . B5 . A5 . G5 . | A5 B5 C6 . G5 . E5 . | ' +
  'F5 . E5 . D5 . C5 . | D5 E5 F5 . G5 . A5 . | ' +
  'C6 . B5 . A5 . G5 . | A5 B5 C6 D6 E6 . D6 . | ' +
  'C6 B5 A5 G5 F5 E5 D5 C5 | G5 . . . C5 . . . '
).replace(/\|/g, '').trim().split(/\s+/);
const BASS = (
  'C3 . C3 . G3 . G3 . | A3 . A3 . E3 . E3 . | ' +
  'F3 . F3 . C3 . C3 . | G3 . G3 . C3 . C3 . | ' +
  'C3 . C3 . G3 . G3 . | A3 . A3 . E3 . E3 . | ' +
  'F3 . F3 . D3 . D3 . | G3 . G3 . C3 . C3 . | ' +
  'A3 . E3 . A3 . E3 . | F3 . C3 . F3 . C3 . | ' +
  'D3 . A3 . D3 . A3 . | G3 . D3 . G3 . D3 . | ' +
  'A3 . E3 . A3 . E3 . | F3 . C3 . F3 . C3 . | ' +
  'G3 . G3 . G3 . G3 . | C3 . . . C3 . . . '
).replace(/\|/g, '').trim().split(/\s+/);
const STEP = 60 / 150 / 2; // seconds per 8th note

export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicOn = false;
    this.step = 0;
    this.nextTime = 0;
    try { this.enabled = localStorage.getItem('ab.sound') !== 'off'; } catch (e) { /* ignore */ }
  }

  // Must be called from a user gesture.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.5 : 0;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.6; this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.35; this.musicBus.connect(this.master);
    // noise buffer
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    try { localStorage.setItem('ab.sound', this.enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
    return this.enabled;
  }

  _tone(type, f0, f1, dur, vol = 0.3, bus = null, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(dur, vol = 0.3, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 800;
    s.connect(f); f.connect(g); g.connect(this.sfxBus);
    s.start(t); s.stop(t + dur + 0.02);
  }

  // ---- SFX ----
  jump() { this._tone('square', 300, 900, 0.18, 0.25); }
  coin() { this._tone('square', 988, 988, 0.06, 0.25); this._tone('square', 1319, 1319, 0.35, 0.25, null, 0.06); }
  stomp() { this._tone('square', 400, 120, 0.12, 0.3); this._noise(0.08, 0.2); }
  bump() { this._tone('triangle', 200, 90, 0.1, 0.4); }
  brick() { this._noise(0.18, 0.35); this._tone('square', 500, 150, 0.12, 0.2); }
  powerupAppear() { for (let i = 0; i < 6; i++) this._tone('square', 400 + i * 120, 400 + i * 120, 0.08, 0.2, null, i * 0.04); }
  powerup() { const seq = [523, 659, 784, 1047, 1319, 1568]; seq.forEach((f, i) => this._tone('square', f, f, 0.1, 0.25, null, i * 0.05)); }
  oneUp() { const seq = [659, 784, 1319, 1047, 1175, 1568]; seq.forEach((f, i) => this._tone('square', f, f, 0.12, 0.25, null, i * 0.07)); }
  fireball() { this._tone('square', 900, 200, 0.1, 0.18); }
  firework() { this._noise(0.25, 0.3); this._tone('square', 1400 + Math.random() * 800, 300, 0.25, 0.12); }
  roar() { this._tone('sawtooth', 160, 50, 0.6, 0.3); this._tone('square', 80, 40, 0.6, 0.2); this._noise(0.45, 0.25); }
  hurt() { this._tone('square', 600, 150, 0.3, 0.3); this._noise(0.15, 0.2); }
  kill() { this._tone('square', 700, 200, 0.15, 0.25); }
  die() {
    this.stopMusic();
    const seq = [[523, 0], [392, 0.12], [330, 0.24], [262, 0.45], [196, 0.6], [131, 0.8]];
    seq.forEach(([f, t]) => this._tone('square', f, f, 0.2, 0.3, null, t));
  }
  speedUp() { [523, 659, 784, 1047].forEach((f, i) => this._tone('square', f, f, 0.08, 0.22, null, i * 0.05)); }
  speedDown() { [784, 659, 523, 392].forEach((f, i) => this._tone('square', f, f, 0.1, 0.22, null, i * 0.07)); }
  tick() { this._tone('square', 1200, 1200, 0.03, 0.12); }
  clear() {
    this.stopMusic();
    const seq = [392, 523, 659, 784, 1047, 1319, 1568, 2093];
    seq.forEach((f, i) => this._tone('square', f, f, 0.18, 0.25, null, i * 0.09));
    seq.forEach((f, i) => this._tone('triangle', f / 2, f / 2, 0.18, 0.3, null, i * 0.09));
  }
  gameOver() {
    const seq = [[523, 0], [494, 0.25], [466, 0.5], [440, 0.75], [262, 1.1]];
    seq.forEach(([f, t]) => this._tone('triangle', f, f, 0.3, 0.4, null, t));
  }

  // ---- music ----
  startMusic() {
    if (!this.ctx) return;
    this.musicOn = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
  }
  stopMusic() { this.musicOn = false; }

  update() {
    if (!this.ctx || !this.musicOn) return;
    const ahead = this.ctx.currentTime + 0.25;
    while (this.nextTime < ahead) {
      const i = this.step % MELODY.length;
      const m = MELODY[i], b = BASS[i];
      const when = this.nextTime - this.ctx.currentTime;
      if (m !== '.') this._tone('square', freq(m), freq(m), STEP * 0.9, 0.18, this.musicBus, when);
      if (b !== '.') this._tone('triangle', freq(b), freq(b), STEP * 1.8, 0.35, this.musicBus, when);
      this.nextTime += STEP;
      this.step++;
    }
  }
}
