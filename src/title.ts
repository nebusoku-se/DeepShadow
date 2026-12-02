// Title screen: a side-view cross-section of the sea, drawn live on its own canvas.
import { Creature, specById, drawSilhouette, sideBody, shape, angAt, type SpeciesId, type Poly } from './creatures';
import { rand, seeded, TAU } from './util';

interface Gull { x: number; y: number; s: number; v: number; ph: number }
interface Mote { x: number; y: number; r: number; v: number; ph: number }
interface Cloud { x: number; y: number; w: number; v: number }

const pl = (u: number, k: number[][]) => {
  if (u <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (u <= k[i][0]) {
      const [a, va] = k[i - 1];
      const [b, vb] = k[i];
      return va + ((vb - va) * (u - a)) / (b - a);
    }
  }
  return k[k.length - 1][1];
};

/**
 * Side-view silhouettes for the title cross-section (the in-game shapes are
 * seen from above). Dorsal fins point up, pectoral fins down, tails stand vertical.
 * Fin coordinates are [forward, side] * body length; positive side = downward.
 */
function sidePolys(c: Creature, inf: number, down: number): Poly[] {
  const L = c.size;
  const P = c.pts;
  const n = P.length;
  const t = c.t;
  const at = (u: number) => Math.round(u * (n - 1));
  const fin = inf > 0 ? inf : 0;
  const mir = down < 0;
  const f = (u: number, loc: number[][]) => shape(P[at(u)], angAt(P, at(u)), loc, L, fin, mir);
  const out: Poly[] = [];
  switch (c.def.id) {
    case 'serpent': {
      const w = (u: number) => c.bodyW(u);
      out.push(sideBody(P, w, w, inf, down));
      for (let i = 5; i < n * 0.86; i += 3) {
        const ww = w(i / (n - 1)) / L;
        const sp = 0.012 + 0.005 * Math.sin(i);
        out.push(shape(P[i], angAt(P, i), [[0.004, -ww * 0.7], [-0.013, -(ww + sp)], [-0.011, -ww * 0.55]], L, fin, mir));
      }
      out.push(f(0.016, [[0, -0.012], [-0.04, -0.038], [-0.07, -0.044], [-0.03, -0.016]])); // mane
      out.push(f(0.01, [[0.012, 0.006], [-0.02, 0.02], [-0.035, 0.012]])); // jaw
      for (const u of [0.13, 0.2]) out.push(f(u, [[0, 0.012], [-0.025, 0.036], [-0.04, 0.032], [-0.02, 0.01]]));
      out.push(f(1, [[0.004, 0], [-0.02, -0.02], [-0.04, 0], [-0.02, 0.02]]));
      break;
    }
    case 'whale': {
      const top = (u: number) => L * pl(u, [[0, 0.04], [0.08, 0.09], [0.3, 0.11], [0.6, 0.075], [0.85, 0.03], [1, 0.014]]);
      const bot = (u: number) => L * pl(u, [[0, 0.045], [0.1, 0.085], [0.35, 0.095], [0.6, 0.055], [0.85, 0.022], [1, 0.012]]);
      out.push(sideBody(P, top, bot, inf, down));
      out.push(f(0.5, [[0.03, -0.07], [-0.02, -0.18], [-0.06, -0.17], [-0.07, -0.06]]));
      const fl = 0.015 * Math.sin(t * 0.9);
      out.push(f(0.22, [[0.02, 0.07], [-0.08 + fl, 0.2], [-0.13 + fl, 0.21], [-0.06, 0.08]]));
      out.push(f(1, [[0.03, 0], [-0.03, -0.17], [-0.085, -0.2], [-0.045, -0.02], [-0.045, 0.02], [-0.085, 0.16], [-0.03, 0.13]]));
      break;
    }
    case 'shark': {
      const top = (u: number) => L * pl(u, [[0, 0.008], [0.06, 0.04], [0.22, 0.08], [0.5, 0.06], [0.85, 0.02], [1, 0.012]]);
      const bot = (u: number) => L * pl(u, [[0, 0.008], [0.06, 0.03], [0.25, 0.06], [0.5, 0.04], [0.85, 0.015], [1, 0.01]]);
      out.push(sideBody(P, top, bot, inf, down));
      out.push(f(0.36, [[0.04, -0.07], [-0.02, -0.2], [-0.06, -0.19], [-0.07, -0.06]]));
      out.push(f(0.72, [[0.01, -0.03], [-0.01, -0.07], [-0.03, -0.065], [-0.035, -0.025]]));
      out.push(f(0.25, [[0.02, 0.05], [-0.06, 0.17], [-0.1, 0.17], [-0.05, 0.05]]));
      out.push(f(1, [[0.03, 0], [-0.04, -0.2], [-0.08, -0.21], [-0.04, -0.01], [-0.04, 0.01], [-0.06, 0.12], [-0.03, 0.1]]));
      break;
    }
    case 'plesio':
    default: {
      const top = (u: number) => L * pl(u, [[0, 0.012], [0.02, 0.02], [0.045, 0.012], [0.36, 0.018], [0.45, 0.06], [0.58, 0.08], [0.72, 0.055], [0.85, 0.02], [1, 0.004]]);
      const bot = (u: number) => L * pl(u, [[0, 0.012], [0.02, 0.016], [0.045, 0.012], [0.36, 0.018], [0.45, 0.055], [0.58, 0.07], [0.72, 0.045], [0.85, 0.018], [1, 0.004]]);
      out.push(sideBody(P, top, bot, inf, down));
      const f1 = 0.05 * Math.sin(t * 1.3);
      const f2 = 0.05 * Math.sin(t * 1.3 + 1.6);
      out.push(f(0.47, [[0.02, 0.05], [-0.04 + f1, 0.2], [-0.1 + f1, 0.24], [-0.12 + f1, 0.21], [-0.04, 0.06]]));
      out.push(f(0.69, [[0.02, 0.04], [-0.03 + f2, 0.16], [-0.08 + f2, 0.19], [-0.1 + f2, 0.17], [-0.03, 0.05]]));
      break;
    }
  }
  return out;
}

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
  private gap = 0;
  // only the most striking silhouettes; the serpent comes round most often
  private order: SpeciesId[] = ['serpent', 'whale'];
  private next = 0;
  private gulls: Gull[] = [];
  private clouds: Cloud[] = [];
  private motes: Mote[] = [];

  constructor(private cv: HTMLCanvasElement) {
    this.g = cv.getContext('2d', { alpha: false })!;
    const r = seeded(4);
    for (let i = 0; i < 4; i++) this.gulls.push({ x: r(), y: 0.25 + r() * 0.55, s: 0.7 + r() * 0.6, v: 0.006 + r() * 0.01, ph: r() * TAU });
    for (let i = 0; i < 5; i++) this.clouds.push({ x: r(), y: 0.15 + r() * 0.55, w: 0.18 + r() * 0.22, v: 0.002 + r() * 0.004 });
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

  /** dev: only show this species */
  force(id: SpeciesId) {
    this.order = [id];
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

  private first = true;

  private spawnShadow() {
    const id = this.order[this.next++ % this.order.length];
    const def = specById(id);
    const size = def.max * rand(0.85, 1);
    // the body should span more than the screen width for the long ones
    const span = id === 'serpent' ? 0.72 : id === 'plesio' ? 0.95 : 0.6;
    this.ppm = (Math.min(this.W, 900) * (this.W > this.H ? 1.05 : 1.25)) / (size * (1 / span));
    // never let the silhouette grow taller than ~25% of the screen (keeps clear of the title text)
    const tall: Partial<Record<SpeciesId, number>> = { serpent: 0.1, whale: 0.45, plesio: 0.5, shark: 0.42 };
    this.ppm = Math.min(this.ppm, (this.H * 0.25) / (size * (tall[id] ?? 0.4)));
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const wm = this.W / this.ppm;
    // the very first shadow is already mid-screen so the title never looks empty
    const x0 = this.first ? (this.dir > 0 ? wm * 0.62 : wm * 0.38) : this.dir > 0 ? -wm * 0.05 : wm * 1.05;
    const pre = this.first ? 14 : 2;
    this.first = false;
    const c = new Creature({ ...def, wobAmp: id === 'serpent' ? 0.5 : def.wobAmp, wobFreq: id === 'serpent' ? 0.7 : def.wobFreq }, size, x0, this.shadowDepth / this.ppm, this.dir > 0 ? 0 : Math.PI);
    c.turnRate = 0.2;
    c.emerge = 1;
    // cross the whole screen in roughly 26 seconds
    c.speed = (wm + size) / 26;
    // swim it in from further back so the body already has its undulation
    for (const p of c.pts) p.x -= this.dir * c.speed * pre;
    c.preroll(pre);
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
      const sh = this.shadow;
      const down = this.dir > 0 ? 1 : -1;
      drawSilhouette(
        g,
        sh,
        { rgb: '20,26,50', alpha: 0.64, soft: 0, core: 0.3, marks: 0, rim: 0.04, markRgb: '120,140,170', lw: 1 / this.ppm },
        (inf) => sidePolys(sh, inf, down),
      );
      g.restore();
    }

    // ---- sky (drawn over the water above the wavy surface line)
    const sg = g.createLinearGradient(0, 0, 0, hz);
    sg.addColorStop(0, '#6fa6cf');
    sg.addColorStop(0.6, '#a6cbe2');
    sg.addColorStop(1, '#d7e9f1');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, 0);
    for (let x = W; x > 0; x -= 8) g.lineTo(x, this.waveY(x));
    g.lineTo(0, this.waveY(0));
    g.closePath();
    g.fill();
    // soft drifting clouds (clipped to the sky)
    g.save();
    g.clip();
    for (const cl of this.clouds) {
      const cw = cl.w * W;
      const x = ((cl.x + t * cl.v) % 1.3) * W - cw * 0.6;
      const y = hz * cl.y;
      for (let k = 0; k < 4; k++) {
        const bx = x + (k - 1.5) * cw * 0.28;
        const by = y + (k % 2 ? -cw * 0.04 : cw * 0.02);
        const r = cw * (0.22 + 0.06 * ((k * 5) % 3));
        const rg = g.createRadialGradient(bx, by, 0, bx, by, r);
        rg.addColorStop(0, 'rgba(255,255,255,0.55)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.fillRect(bx - r, by - r, r * 2, r * 2);
      }
    }
    g.restore();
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
      g.strokeStyle = 'rgba(70,88,102,0.8)';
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
    // navy sheer stripe + red boot-top line
    g.fillStyle = '#2c6690';
    g.beginPath();
    g.moveTo(-0.5 * s, -0.1 * s);
    g.lineTo(0.42 * s, -0.115 * s);
    g.lineTo(0.47 * s, -0.135 * s);
    g.lineTo(0.46 * s, -0.095 * s);
    g.lineTo(-0.495 * s, -0.075 * s);
    g.closePath();
    g.fill();
    g.fillStyle = '#b2473c';
    g.fillRect(-0.47 * s, -0.012 * s, 0.86 * s, 0.018 * s);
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

