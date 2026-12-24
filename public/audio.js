class SoundEngine {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
    this.musicEnabled = false;
    this.musicInterval = null;
    this.stepToggle = false;
  }

  ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v)));
  }

  playTone(freq, endFreq, dur, type = "sawtooth", gainAmt = 0.2, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.volume <= 0.001) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainAmt * this.volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playNoise(dur, filterFreq = 1200, gainAmt = 0.2, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.volume <= 0.001) return;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    const now = ctx.currentTime + delay;
    g.gain.setValueAtTime(gainAmt * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  shoot(weaponId) {
    switch (weaponId) {
      case "pulse":
        this.playTone(540, 140, 0.11, "sawtooth", 0.16);
        this.playNoise(0.07, 1800, 0.12);
        break;
      case "burst":
        this.playTone(680, 180, 0.09, "square", 0.13);
        this.playNoise(0.05, 2200, 0.1);
        break;
      case "shotgun":
        this.playNoise(0.24, 650, 0.34);
        this.playTone(170, 45, 0.22, "sawtooth", 0.28);
        break;
      case "sniper":
        this.playTone(900, 75, 0.32, "sawtooth", 0.3);
        this.playNoise(0.28, 1100, 0.26);
        break;
      case "pistol":
        this.playTone(420, 120, 0.09, "triangle", 0.18);
        this.playNoise(0.06, 2000, 0.12);
        break;
      case "revolver":
        this.playTone(320, 60, 0.22, "sawtooth", 0.28);
        this.playNoise(0.18, 900, 0.24);
        break;
      case "smg":
        this.playTone(620, 210, 0.06, "square", 0.11);
        this.playNoise(0.04, 2400, 0.09);
        break;
      case "rocket":
        this.playTone(160, 50, 0.45, "sawtooth", 0.28);
        this.playNoise(0.45, 420, 0.28);
        break;
      default:
        this.playTone(500, 150, 0.1, "sawtooth", 0.16);
    }
  }

  reload() {
    this.playTone(280, 420, 0.09, "triangle", 0.14, 0);
    this.playTone(520, 320, 0.08, "triangle", 0.14, 0.28);
    this.playTone(640, 880, 0.08, "square", 0.1, 0.55);
  }

  jump() {
    this.playTone(180, 360, 0.14, "sine", 0.14);
  }

  footstep() {
    this.stepToggle = !this.stepToggle;
    this.playNoise(0.06, this.stepToggle ? 320 : 280, 0.08);
  }

  hit(headshot = false) {
    this.playTone(headshot ? 1400 : 950, headshot ? 1900 : 650, 0.06, "triangle", 0.18);
  }

  kill() {
    this.playTone(523, 784, 0.12, "triangle", 0.2, 0);
    this.playTone(784, 1046, 0.18, "triangle", 0.2, 0.09);
  }

  explosion() {
    this.playNoise(0.55, 220, 0.42);
    this.playTone(120, 28, 0.5, "sawtooth", 0.36);
  }

  door() {
    this.playTone(140, 210, 0.22, "sine", 0.12);
    this.playNoise(0.2, 480, 0.08);
  }

  matchStart() {
    this.playTone(440, 440, 0.12, "triangle", 0.16, 0);
    this.playTone(554, 554, 0.12, "triangle", 0.16, 0.14);
    this.playTone(659, 880, 0.28, "triangle", 0.18, 0.28);
  }

  matchEnd() {
    this.playTone(523, 523, 0.16, "triangle", 0.18, 0);
    this.playTone(659, 659, 0.16, "triangle", 0.18, 0.18);
    this.playTone(784, 784, 0.16, "triangle", 0.18, 0.36);
    this.playTone(1046, 1046, 0.4, "triangle", 0.2, 0.54);
  }

  toggleMenuMusic(enable) {
    this.musicEnabled = enable;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (!enable) return;
    const notes = [220, 261.63, 329.63, 293.66, 220, 196, 261.63, 329.63];
    let idx = 0;
    this.musicInterval = setInterval(() => {
      if (!this.musicEnabled) return;
      this.playTone(notes[idx % notes.length], notes[idx % notes.length] * 0.98, 0.45, "sine", 0.045);
      idx++;
    }, 520);
  }
}

window.soundEngine = new SoundEngine();
