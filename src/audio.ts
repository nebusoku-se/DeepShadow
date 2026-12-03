// All sounds are synthesized with the Web Audio API (no audio files).
type AC = AudioContext;

export class Sound {
  ctx: AC | null = null;
  private master!: GainNode;
  private verb!: GainNode;
  /** long, deep echo for creature voices */
  private hall!: GainNode;
  /** ambient bed (waves): ducked while a creature calls */
  private amb!: GainNode;
  private noise!: AudioBuffer;
  private engineG!: GainNode;
  private engineO!: OscillatorNode;
  private rumbleG!: GainNode;
  private rainG!: GainNode;
  muted = false;

  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    // master -> compressor -> speakers (keeps the louder calls from clipping)
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // cheap "underwater space": filtered feedback delay
    this.verb = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    this.verb.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(this.master);

    // ocean bed: low-passed noise breathing slowly
    // big-space echo for the creature voices: two long, dark feedback taps
    this.hall = ctx.createGain();
    for (const [dt, fbk] of [
      [0.57, 0.55],
      [0.83, 0.45],
    ]) {
      const d = ctx.createDelay(2);
      d.delayTime.value = dt;
      const fg = ctx.createGain();
      fg.gain.value = fbk;
      const hl = ctx.createBiquadFilter();
      hl.type = 'lowpass';
      hl.frequency.value = 650;
      this.hall.connect(d);
      d.connect(hl);
      hl.connect(fg);
      fg.connect(d);
      hl.connect(this.master);
    }

    this.amb = ctx.createGain();
    this.amb.connect(this.master);
    this.oceanLayer(420, 'lowpass', 0.2, 0.07, 0.09);
    this.oceanLayer(1800, 'bandpass', 0.025, 0.13, 0.018);

    // engine hum
    this.engineO = ctx.createOscillator();
    this.engineO.type = 'sawtooth';
    this.engineO.frequency.value = 40;
    const ef = ctx.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 140;
    this.engineG = ctx.createGain();
    this.engineG.gain.value = 0;
    this.engineO.connect(ef).connect(this.engineG).connect(this.master);
    this.engineO.start();

    // rain hiss (storms)
    this.rainG = ctx.createGain();
    this.rainG.gain.value = 0;
    const rn0 = this.noiseSrc(true);
    const rhp = ctx.createBiquadFilter();
    rhp.type = 'highpass';
    rhp.frequency.value = 1200;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 6500;
    rn0.connect(rhp).connect(rlp).connect(this.rainG).connect(this.master);
    rn0.start();

    // pressure rumble (presence of something big)
    this.rumbleG = ctx.createGain();
    this.rumbleG.gain.value = 0;
    this.rumbleG.connect(this.master);
    for (const f of [33, 49]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.5;
      o.connect(og).connect(this.rumbleG);
      o.start();
    }
    const rn = this.noiseSrc(true);
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 90;
    const rg = ctx.createGain();
    rg.gain.value = 0.8;
    rn.connect(rf).connect(rg).connect(this.rumbleG);
    rn.start();
  }

  private oceanLayer(freq: number, type: BiquadFilterType, base: number, lfoHz: number, depth: number) {
    const ctx = this.ctx!;
    const src = this.noiseSrc(true);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = 0.7;
    const gn = ctx.createGain();
    gn.gain.value = base;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = lfoHz;
    const lg = ctx.createGain();
    lg.gain.value = depth;
    lfo.connect(lg).connect(gn.gain);
    src.connect(f).connect(gn).connect(this.amb);
    src.start();
    lfo.start();
  }

  private noiseSrc(loop = false) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = loop;
    if (loop) s.loopStart = Math.random();
    return s;
  }

  private env(gn: GainNode, at: number, peak: number, attack: number, decay: number) {
    gn.gain.setValueAtTime(0.0001, at);
    gn.gain.exponentialRampToValueAtTime(peak, at + attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  setEngine(v: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineG.gain.setTargetAtTime(v * 0.06, now, 0.25);
    this.engineO.frequency.setTargetAtTime(36 + v * 32, now, 0.3);
  }

  /** pull the wave bed down while something calls, then let it come back */
  duck(sec: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.amb.gain.cancelScheduledValues(now);
    this.amb.gain.setTargetAtTime(0.3, now, 0.4);
    this.amb.gain.setTargetAtTime(1, now + sec, 1.2);
  }

  setRain(v: number) {
    if (!this.ctx) return;
    this.rainG.gain.setTargetAtTime(Math.min(1, v) * 0.16, this.ctx.currentTime, 0.8);
  }

  setRumble(v: number) {
    if (!this.ctx) return;
    this.rumbleG.gain.setTargetAtTime(Math.min(1, v) * 0.45, this.ctx.currentTime, 0.6);
  }

  /** sonar: low-frequency pulse with echoes */
  ping() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(105, t + 1.6);
    const gn = ctx.createGain();
    this.env(gn, t, 0.5, 0.02, 2.2);
    o.connect(gn);
    gn.connect(this.master);
    gn.connect(this.verb);
    o.start(t);
    o.stop(t + 2.4);
    const o2 = ctx.createOscillator();
    o2.frequency.value = 880;
    const g2 = ctx.createGain();
    this.env(g2, t, 0.06, 0.005, 0.5);
    o2.connect(g2);
    g2.connect(this.verb);
    o2.start(t);
    o2.stop(t + 0.6);
  }

  splash() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = this.noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 800;
    const gn = ctx.createGain();
    this.env(gn, t, 0.3, 0.01, 0.45);
    n.connect(f).connect(gn).connect(this.master);
    n.start(t);
    n.stop(t + 0.6);
    for (let k = 0; k < 6; k++) {
      const at = t + 0.05 + Math.random() * 0.7;
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(500 + Math.random() * 300, at);
      o.frequency.exponentialRampToValueAtTime(180, at + 0.08);
      const og = ctx.createGain();
      this.env(og, at, 0.05, 0.005, 0.09);
      o.connect(og).connect(this.master);
      o.start(at);
      o.stop(at + 0.12);
    }
  }

  click(on: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = on ? 1400 : 900;
    const gn = ctx.createGain();
    this.env(gn, t, 0.04, 0.002, 0.04);
    o.connect(gn).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  shutter() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const dt of [0, 0.075]) {
      const n = this.noiseSrc();
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1800;
      const gn = ctx.createGain();
      this.env(gn, t + dt, 0.3, 0.002, 0.045);
      n.connect(f).connect(gn).connect(this.master);
      n.start(t + dt);
      n.stop(t + dt + 0.08);
    }
    const o = ctx.createOscillator();
    o.frequency.value = 130;
    const og = ctx.createGain();
    this.env(og, t, 0.15, 0.003, 0.06);
    o.connect(og).connect(this.master);
    o.start(t);
    o.stop(t + 0.1);
  }

  /** one-shot pressure swell when something rises */
  swell() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(42, t);
    o.frequency.linearRampToValueAtTime(30, t + 4);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(0.5, t + 1.6);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    o.connect(gn).connect(this.master);
    o.start(t);
    o.stop(t + 5.2);
  }

  /** distant creature voice */
  call(kind: 'whale' | 'deep' | 'eerie') {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.3;
    const voice = (f0: number, f1: number, dur: number, type: OscillatorType, peak: number, vib: number, cutoff: number, at = t) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, at);
      o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.5;
      const lg = ctx.createGain();
      lg.gain.value = vib;
      lfo.connect(lg).connect(o.frequency);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, at);
      gn.gain.exponentialRampToValueAtTime(peak, at + dur * 0.35);
      gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(f).connect(gn);
      gn.connect(this.master);
      gn.connect(this.verb);
      const send = ctx.createGain();
      send.gain.value = 0.9;
      gn.connect(send).connect(this.hall);
      o.start(at);
      lfo.start(at);
      o.stop(at + dur + 0.1);
      lfo.stop(at + dur + 0.1);
    };
    if (kind === 'whale') {
      // a two-phrase song: a long falling moan, then a rising answer
      voice(210, 120, 3.4, 'sine', 0.38, 6, 1400);
      voice(105, 70, 3.6, 'triangle', 0.22, 3, 700, t + 0.2);
      voice(140, 185, 2.4, 'sine', 0.26, 5, 1200, t + 3.0);
      this.duck(6.5);
    } else if (kind === 'deep') {
      voice(62, 44, 4.8, 'sawtooth', 0.42, 1.5, 260);
      voice(41, 36, 5.2, 'sine', 0.55, 0.5, 220, t + 0.4);
      this.duck(6);
    } else {
      voice(330, 250, 2.6, 'sine', 0.08, 9, 1400);
      voice(415, 290, 2.8, 'sine', 0.06, 7, 1400, t + 0.6);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
  suspend() {
    void this.ctx?.suspend();
  }
  resume() {
    void this.ctx?.resume();
  }
}
