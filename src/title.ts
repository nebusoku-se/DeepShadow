// Title screen: a side-view cross-section of the sea, drawn live on its own canvas.
import { Creature, specById, drawSilhouette, type SpeciesId } from './creatures';
import { rand, seeded, TAU } from './util';

interface Gull { x: number; y: number; s: number; v: number; ph: number }
interface Mote { x: number; y: number; r: number; v: number; ph: number }

export class TitleScene {
  private g: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private t = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  private shadow: Creature | null = null;
  private ppm = 1; // px per meter for the shadow
  private dir = 1;
  private gap = 0.8;
  private order: SpeciesId[] = ['serpent', 'whale', 'plesio', 'serpent', 'shark', 'whale'];
  private next = 0;
  private gulls: Gull[] = [];
  private motes: Mote[] = [];

  constructor(private cv: HTMLCanvasElement) {
    this.g = cv.getContext('2d', { alpha: false })!;
    const r = seeded(4);
    for (let i = 0; i < 4; i++) this.gulls.push({ x: r(), y: 0.25 + r() * 0.55, s: 0.7 + r() * 0.6, v: 0.006 + r() * 0.01, ph: r() * TAU });
    for (let i = 0; i < 70; i++) this.motes.push({ x: r(), y: r(), r: 0.4 + r() * 1.2, v: 0.002 + r() * 0.006, ph: r() * TAU });
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** advance the scene without drawing (dev screenshots) */
  skip(sec: number) {
    for (let k = 0; k < sec / 0.05; k++) this.step(0.05);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private get horizon() {
    return this.H * (this.H > this.W ? 0.12 : 0.2);
  }
  private get shadowDepth() {
    return this.H * (this.H > this.W ? 0.74 : 0.8);
  }

  private spawnShadow() {
    const id = this.order[this.next++ % this.order.length];
    const def = specById(id);
    const size = def.max * rand(0.85, 1);
    // the body should span more than the screen width for the long ones
    const span = id === 'serpent' || id === 'plesio' ? 0.95 : 0.6;
    this.ppm = (Math.min(this.W, 900) * (this.W > this.H ? 1.05 : 1.25)) / (size * (1 / span));
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const wm = this.W / this.ppm;
    const x0 = this.dir > 0 ? -wm * 0.05 : wm * 1.05;
    const c = new Creature({ ...def, wobAmp: id === 'serpent' ? 0.5 : def.wobAmp, wobFreq: id === 'serpent' ? 0.7 : def.wobFreq }, size, x0, this.shadowDepth / this.ppm, this.dir > 0 ? 0 : Math.PI);
    c.turnRate = 0.2;
    c.emerge = 1;
    // cross the whole screen in roughly 26 seconds
    c.speed = (wm + size) / 26;
    c.preroll(2);
    let my = 0;
    for (const p of c.pts) my += p.y;
    my /= c.pts.length;
    for (const p of c.pts) p.y += this.shadowDepth / this.ppm - my;
    this.shadow = c;
  }

  private step(dt: number) {
    this.t += dt;
    if (this.shadow) {
      this.shadow.stepMotion(dt);
      // keep it level at its depth: recentre the whole chain without flattening the wave
      this.shadow.desired = this.dir > 0 ? 0 : Math.PI;
      const pts = this.shadow.pts;
      let my = 0;
      for (const p of pts) my += p.y;
      my /= pts.length;
      const dy = (this.shadowDepth / this.ppm - my) * Math.min(1, dt * 1.5);
      for (const p of pts) p.y += dy;
      const tailX = this.shadow.tail.x * this.ppm;
      if ((this.dir > 0 && tailX > this.W + 40) || (this.dir < 0 && tailX < -40)) this.shadow = null;
    } else {
      this.gap -= dt;
      if (this.gap <= 0) {
        this.gap = 2.5;
        this.spawnShadow();
      }
    }
  }

  private waveY(x: number) {
    const t = this.t;
    return this.horizon + Math.sin(x * 0.018 + t * 1.1) * 1.6 + Math.sin(x * 0.047 - t * 1.7) * 0.9;
  }

  private draw() {
    const { g, W, H, t } = this;
    const hz = this.horizon;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // ---- water column
    const wg = g.createLinearGradient(0, hz, 0, H);
    wg.addColorStop(0, '#73a7ab');
    wg.addColorStop(0.06, '#5a959c');
    wg.addColorStop(0.3, '#2f6676');
    wg.addColorStop(0.55, '#183f56');
    wg.addColorStop(0.8, '#0c2135');
    wg.addColorStop(1, '#060e19');
    g.fillStyle = wg;
    g.fillRect(0, hz - 6, W, H - hz + 6);

    // ---- shafts of light slanting down from the surface
    g.save();
    g.globalCompositeOperation = 'screen';
    const sx = W * 0.58;
    for (let i = 0; i < 9; i++) {
      const sway = Math.sin(t * 0.25 + i * 1.7) * 0.03;
      const a = -0.42 + i * 0.1 + sway;
      const top = sx + (i - 4) * W * 0.055;
      const len = H * (0.55 + 0.15 * Math.sin(i * 2.3));
      const wTop = W * (0.012 + 0.012 * ((i * 7) % 3));
      const wBot = wTop * 3.2;
      const bx = top + Math.tan(a) * len;
      const lg = g.createLinearGradient(0, hz, 0, hz + len);
      const al = 0.05 + 0.03 * Math.sin(t * 0.6 + i);
      lg.addColorStop(0, `rgba(205,238,240,${al})`);
      lg.addColorStop(1, 'rgba(205,238,240,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(top - wTop / 2, hz);
      g.lineTo(top + wTop / 2, hz);
      g.lineTo(bx + wBot / 2, hz + len);
      g.lineTo(bx - wBot / 2, hz + len);
      g.closePath();
      g.fill();
    }
    g.restore();

    // ---- marine snow
    for (const m of this.motes) {
      const y = ((m.y + t * m.v) % 1) * (H - hz) + hz;
      const x = (m.x * W + Math.sin(t * 0.3 + m.ph) * 6 + W) % W;
      const depthK = (y - hz) / (H - hz);
      g.fillStyle = `rgba(210,235,240,${0.25 * (1 - depthK * 0.7)})`;
      g.fillRect(x, y, m.r, m.r);
    }

    // ---- the shadow in the deep
    if (this.shadow) {
      g.save();
      g.scale(this.ppm, this.ppm);
      drawSilhouette(g, this.shadow, {
        rgb: '20,26,50',
        alpha: 0.62,
        soft: this.shadow.size * 0.025,
        core: 0.3,
        marks: 0.05,
        markRgb: '120,140,170',
        rim: 0.035,
        lw: 1 / this.ppm,
      });
      g.restore();
    }

    // ---- sky (drawn over the water above the wavy surface line)
    const sg = g.createLinearGradient(0, 0, 0, hz);
    sg.addColorStop(0, '#dde5e9');
    sg.addColorStop(1, '#f2f4f4');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, 0);
    for (let x = W; x > 0; x -= 8) g.lineTo(x, this.waveY(x));
    g.lineTo(0, this.waveY(0));
    g.closePath();
    g.fill();
    // surface sheen
    g.beginPath();
    g.moveTo(0, this.waveY(0));
    for (let x = 8; x < W; x += 8) g.lineTo(x, this.waveY(x));
    g.lineTo(W, this.waveY(W));
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = 'rgba(150,200,205,0.35)';
    g.fillRect(0, hz + 3, W, 4);

    // ---- gulls
    for (const gl of this.gulls) {
      const x = ((gl.x + t * gl.v) % 1.1) * W * 1.0 - W * 0.05;
      const y = hz * gl.y + Math.sin(t * 0.7 + gl.ph) * 3;
      const s = gl.s * Math.max(4, W * 0.009);
      const flap = Math.sin(t * 5 + gl.ph) * 0.5;
      g.strokeStyle = 'rgba(110,122,130,0.75)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x - s, y - s * (0.2 + flap * 0.6));
      g.quadraticCurveTo(x - s * 0.45, y - s * (0.55 + flap * 0.3), x, y);
      g.quadraticCurveTo(x + s * 0.45, y - s * (0.55 + flap * 0.3), x + s, y - s * (0.2 + flap * 0.6));
      g.stroke();
    }

    // ---- research boat (heading left) with its wake
    this.drawBoat(W * 0.5, this.waveY(W * 0.5), Math.max(46, Math.min(W, H) * 0.12));
  }

  private drawBoat(x: number, y: number, s: number) {
    const { g, t } = this;
    // wake trailing to the right
    for (let i = 0; i < 14; i++) {
      const wx = x + s * 0.45 + i * s * 0.22 + ((t * 30) % (s * 0.22));
      const a = 0.6 * (1 - i / 14);
      const len = s * (0.1 + 0.06 * Math.sin(i * 3.1 + t * 2));
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(wx, this.waveY(wx) + 1, len, 1.3);
    }
    g.save();
    g.translate(x, y + Math.sin(t * 1.3) * 0.8);
    g.rotate(Math.sin(t * 1.1) * 0.012);
    g.scale(-1, 1); // bow points left
    // hull
    g.beginPath();
    g.moveTo(-0.5 * s, -0.13 * s);
    g.lineTo(0.36 * s, -0.13 * s);
    g.lineTo(0.5 * s, -0.19 * s);
    g.quadraticCurveTo(0.46 * s, -0.03 * s, 0.38 * s, 0.02 * s);
    g.lineTo(-0.47 * s, 0.03 * s);
    g.closePath();
    g.fillStyle = '#f3f5f6';
    g.fill();
    g.strokeStyle = 'rgba(80,95,105,0.5)';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#9aa7ae';
    g.fillRect(-0.47 * s, -0.035 * s, 0.86 * s, 0.025 * s);
    // cabin + windows
    g.fillStyle = '#f7f8f8';
    g.fillRect(-0.28 * s, -0.31 * s, 0.38 * s, 0.18 * s);
    g.strokeRect(-0.28 * s, -0.31 * s, 0.38 * s, 0.18 * s);
    g.fillStyle = '#2e3d47';
    for (let k = 0; k < 3; k++) g.fillRect((-0.24 + k * 0.11) * s, -0.27 * s, 0.07 * s, 0.06 * s);
    // mast
    g.strokeStyle = '#7b8a92';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-0.12 * s, -0.31 * s);
    g.lineTo(-0.12 * s, -0.47 * s);
    g.moveTo(-0.17 * s, -0.42 * s);
    g.lineTo(-0.07 * s, -0.42 * s);
    g.stroke();
    g.restore();
    // waterline overlap so the hull sits in the water
    g.fillStyle = 'rgba(115,167,171,0.75)';
    g.fillRect(x - s * 0.52, y + 1.5, s * 1.04, s * 0.05);
  }
}

