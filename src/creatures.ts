import { TAU, rand, clamp, angleDiff, type Vec } from './util';

export type SpeciesId = 'ray' | 'shark' | 'whale' | 'squid' | 'octopus' | 'serpent' | 'plesio';

export interface SpeciesDef {
  id: SpeciesId;
  no: number;
  name: string;
  min: number;
  max: number;
  segs: number; // spine joints
  chain: number; // fraction of body length covered by the spine
  speed: number; // m/s
  wobAmp: number; // heading oscillation (rad)
  wobFreq: number; // rad/s
  maxVis: number; // max silhouette opacity factor
  rare?: boolean;
  where: string;
  item: string;
  hint: string;
  reaction: string;
}

export const SPECIES: SpeciesDef[] = [
  { id: 'ray', no: 1, name: 'エイ型', min: 8, max: 15, segs: 14, chain: 1, speed: 3.2, wobAmp: 0.06, wobFreq: 0.5, maxVis: 0.8,
    where: '浅瀬（A1〜B2）', item: 'なし（徘徊）', hint: 'A1〜B2の浅い海域を悠々と滑空する影。', reaction: '船体直下の通過' },
  { id: 'shark', no: 2, name: 'サメ型', min: 10, max: 25, segs: 16, chain: 1, speed: 6.5, wobAmp: 0.16, wobFreq: 2.2, maxVis: 0.85,
    where: '外洋（A3〜B3）', item: '餌', hint: 'A3〜B3付近で餌を撒くと、鋭い影が近づいてくる。', reaction: '餌への接近行動' },
  { id: 'whale', no: 3, name: 'クジラ型', min: 25, max: 45, segs: 16, chain: 1, speed: 3.6, wobAmp: 0.05, wobFreq: 0.5, maxVis: 0.9,
    where: '外洋（全域）', item: '音', hint: '外洋で音を鳴らすと、低い響きとともに巨大な影が応える。', reaction: '音波への応答' },
  { id: 'squid', no: 4, name: 'イカ型', min: 20, max: 35, segs: 10, chain: 0.42, speed: 3.5, wobAmp: 0.08, wobFreq: 1.2, maxVis: 0.8,
    where: '深海（C3：観測ブイ）', item: 'ライト', hint: 'C3の点滅するブイ付近。強い光に引き寄せられる細長い影。', reaction: 'ライトへの走光反応' },
  { id: 'octopus', no: 5, name: 'タコ型', min: 30, max: 55, segs: 5, chain: 0.2, speed: 0.7, wobAmp: 0.2, wobFreq: 0.3, maxVis: 0.85,
    where: '深海（A4：難破船の影）', item: '音＋餌', hint: 'A4の沈没船付近。音と餌に反応し、無数の腕が広がる。', reaction: '音と餌への反応' },
  { id: 'serpent', no: 6, name: 'サーペント型', min: 80, max: 150, segs: 64, chain: 1, speed: 8, wobAmp: 0.65, wobFreq: 1.0, maxVis: 0.85, rare: true,
    where: '深海（D4：泡の噴出孔）', item: 'ライト', hint: 'D4の底なし沼。泡が昇る穴を照らすと、終わりのない影が横切る。', reaction: 'ライトへの反応' },
  { id: 'plesio', no: 7, name: '首長竜型', min: 40, max: 70, segs: 24, chain: 1, speed: 3, wobAmp: 0.22, wobFreq: 0.55, maxVis: 0.85, rare: true,
    where: '外洋〜深海（B4：三本の岩柱）', item: '音', hint: 'B4の三本の岩柱の中央。音の響きに呼応し、異質な長い影が浮上する。', reaction: '音響への呼応' },
];
export const specById = (id: SpeciesId) => SPECIES.find((s) => s.id === id)!;

// ---------------------------------------------------------------------------
// geometry helpers — every shape is a closed polygon in world meters
// ---------------------------------------------------------------------------
export type Poly = Vec[];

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

/** direction of the spine at joint i, pointing toward the head */
function angAt(p: Vec[], i: number) {
  const a = p[Math.max(0, i - 1)];
  const b = p[Math.min(p.length - 1, i + 1)];
  return Math.atan2(a.y - b.y, a.x - b.x);
}

/** outline of a tapered body around a spine; w(u) = half width in meters */
function body(p: Vec[], w: (u: number) => number, inf: number): Poly {
  const n = p.length;
  const Ls: Vec[] = [];
  const Rs: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = angAt(p, i);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const ww = w(i / (n - 1)) + inf;
    Ls.push({ x: p[i].x - s * ww, y: p[i].y + c * ww });
    Rs.push({ x: p[i].x + s * ww, y: p[i].y - c * ww });
  }
  const a0 = angAt(p, 0);
  const a1 = angAt(p, n - 1);
  const e0 = w(0) * 0.9 + inf;
  const e1 = w(1) * 0.9 + inf;
  const tip = { x: p[0].x + Math.cos(a0) * e0, y: p[0].y + Math.sin(a0) * e0 };
  const tail = { x: p[n - 1].x - Math.cos(a1) * e1, y: p[n - 1].y - Math.sin(a1) * e1 };
  return [tip, ...Ls, tail, ...Rs.reverse()];
}

/** local polygon ([forward, side] * s) attached at o, rotated by ang */
function shape(o: Vec, ang: number, loc: number[][], s: number, inf: number, mirror = false): Poly {
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const pts = loc.map(([f, sd]) => {
    const side = (mirror ? -sd : sd) * s;
    const fw = f * s;
    return { x: o.x + c * fw - sn * side, y: o.y + sn * fw + c * side };
  });
  if (inf > 0) {
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    cx /= pts.length;
    cy /= pts.length;
    for (const p of pts) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const m = Math.hypot(dx, dy) || 1;
      p.x += (dx / m) * inf;
      p.y += (dy / m) * inf;
    }
  }
  return pts;
}
const both = (o: Vec, ang: number, loc: number[][], s: number, inf: number) => [
  shape(o, ang, loc, s, inf),
  shape(o, ang, loc, s, inf, true),
];

/** kinematic tentacle: a sine-curled chain hanging off a root */
function arm(root: Vec, ang: number, len: number, n: number, t: number, phase: number, curl: number): Vec[] {
  const seg = len / (n - 1);
  const out: Vec[] = [{ x: root.x, y: root.y }];
  let a = ang;
  let x = root.x;
  let y = root.y;
  for (let j = 1; j < n; j++) {
    const u = j / (n - 1);
    a += curl * Math.sin(t * 1.1 + phase + u * 3.2) * (1.6 / n) * (0.4 + u);
    x += Math.cos(a) * seg;
    y += Math.sin(a) * seg;
    out.push({ x, y });
  }
  return out;
}

function orient(p: Poly) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return a < 0 ? p.slice().reverse() : p;
}

/** add smoothed closed polygons to the current path (all same winding -> union with nonzero fill) */
export function tracePolys(g: CanvasRenderingContext2D, polys: Poly[]) {
  g.beginPath();
  for (const raw of polys) {
    const p = orient(raw);
    const n = p.length;
    if (n < 3) continue;
    g.moveTo((p[n - 1].x + p[0].x) / 2, (p[n - 1].y + p[0].y) / 2);
    for (let i = 0; i < n; i++) {
      const q = p[(i + 1) % n];
      g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + q.x) / 2, (p[i].y + q.y) / 2);
    }
    g.closePath();
  }
}

// ---------------------------------------------------------------------------
// Creature: spine chain (each joint follows the previous one at fixed distance)
// ---------------------------------------------------------------------------
let NEXT = 1;
export type Phase = 'rise' | 'swim' | 'sink' | 'dead';

export class Creature {
  id = NEXT++;
  def: SpeciesDef;
  size: number;
  pts: Vec[] = [];
  seg: number;
  heading: number;
  desired: number;
  speed: number;
  turnRate = 0.5;
  t = rand(0, 100);
  age = 0;
  emerge = 0;
  phase: Phase = 'rise';
  riseT = 5;
  life = 22;
  sinkT = 5;
  spread = 0.3;
  target: Vec | null = null;
  fleeAt = Infinity;
  fled = false;
  trigger = '';

  constructor(def: SpeciesDef, size: number, x: number, y: number, heading: number) {
    this.def = def;
    this.size = size;
    this.seg = (size * def.chain) / (def.segs - 1);
    this.heading = this.desired = heading;
    this.speed = def.speed * rand(0.9, 1.1);
    for (let i = 0; i < def.segs; i++) {
      this.pts.push({ x: x - Math.cos(heading) * this.seg * i, y: y - Math.sin(heading) * this.seg * i });
    }
  }

  get head() {
    return this.pts[0];
  }
  get tail() {
    return this.pts[this.pts.length - 1];
  }
  /** effective opacity of the silhouette 0..1 */
  get vis() {
    return this.emerge * this.def.maxVis;
  }

  stepMotion(dt: number) {
    this.t += dt;
    if (this.target) {
      const want = Math.atan2(this.target.y - this.head.y, this.target.x - this.head.x);
      this.desired = want;
      if (Math.hypot(this.target.x - this.head.x, this.target.y - this.head.y) < 10) this.target = null;
    }
    const d = angleDiff(this.heading, this.desired);
    this.heading += clamp(d, -this.turnRate * dt, this.turnRate * dt);
    const h = this.heading + this.def.wobAmp * Math.sin(this.t * this.def.wobFreq);
    const p = this.pts[0];
    p.x += Math.cos(h) * this.speed * dt;
    p.y += Math.sin(h) * this.speed * dt;
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1];
      const b = this.pts[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const m = Math.hypot(dx, dy) || 1;
      b.x = a.x + (dx / m) * this.seg;
      b.y = a.y + (dy / m) * this.seg;
    }
  }

  preroll(sec: number) {
    for (let k = 0; k < sec / 0.05; k++) this.stepMotion(0.05);
  }

  update(dt: number) {
    this.age += dt;
    if (!this.fled && this.age > this.fleeAt) {
      this.fled = true;
      this.target = null;
      this.desired = this.heading + Math.PI * (Math.random() < 0.5 ? 0.8 : -0.8);
      this.turnRate = 1.3;
      this.speed *= 2.4;
    }
    this.stepMotion(dt);
    if (this.phase === 'rise') {
      this.emerge = Math.min(1, this.emerge + dt / this.riseT);
      if (this.emerge >= 1) this.phase = 'swim';
    } else if (this.phase === 'swim') {
      if (this.age > this.riseT + this.life) this.phase = 'sink';
    } else if (this.phase === 'sink') {
      this.emerge -= dt / this.sinkT;
      if (this.emerge <= 0) {
        this.emerge = 0;
        this.phase = 'dead';
      }
    }
    if (this.def.id === 'octopus') {
      const goal = this.phase === 'swim' ? 1 : 0.35;
      this.spread += clamp(goal - this.spread, -0.2 * dt, 0.2 * dt);
    }
  }

  /** silhouette polygons; inf = outward inflation in meters (used for soft layered "blur") */
  polys(inf = 0): Poly[] {
    const L = this.size;
    const P = this.pts;
    const n = P.length;
    const t = this.t;
    const out: Poly[] = [];
    const at = (u: number) => Math.round(u * (n - 1));

    switch (this.def.id) {
      case 'ray': {
        const flap = 1 + 0.1 * Math.sin(t * 1.7);
        out.push(
          body(P, (u) =>
            L * (u < 0.16 ? (0.07 + 0.43 * Math.pow(u / 0.16, 0.75)) * flap : u < 0.5 ? 0.5 * (1 - (u - 0.16) / 0.34) * flap + 0.02 : 0.011),
          inf),
        );
        out.push(...both(P[0], angAt(P, 0), [[0, 0.035], [0.07, 0.06], [0.08, 0.035], [0, 0.01]], L, inf));
        break;
      }
      case 'shark': {
        out.push(
          body(P, (u) =>
            L * (u < 0.22 ? 0.085 * Math.pow(Math.sin(((u / 0.22) * Math.PI) / 2), 0.8) : 0.085 * Math.pow(1 - (u - 0.22) / 0.78, 1.3) + 0.006),
          inf),
        );
        const i1 = at(0.3);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.05], [-0.09, 0.21], [-0.14, 0.22], [-0.07, 0.06]], L, inf));
        const i2 = at(0.64);
        out.push(...both(P[i2], angAt(P, i2), [[0, 0.02], [-0.04, 0.065], [-0.065, 0.06], [-0.04, 0.02]], L, inf));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.04, 0.012], [-0.08, 0.14], [-0.035, 0], [-0.08, -0.14], [0.04, -0.012]], L, inf));
        break;
      }
      case 'whale': {
        out.push(
          body(P, (u) =>
            L * (u < 0.12 ? 0.09 + 0.03 * (u / 0.12) : u < 0.35 ? 0.12 : 0.12 * Math.pow(1 - (u - 0.35) / 0.65, 1.1) + 0.012),
          inf),
        );
        const i1 = at(0.28);
        const fl = 0.02 * Math.sin(t * 0.9);
        out.push(...both(P[i1], angAt(P, i1), [[0, 0.1], [-0.12 + fl, 0.31], [-0.18 + fl, 0.33], [-0.07, 0.11]], L, inf));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.03, 0], [-0.03, 0.19], [-0.1, 0.21], [-0.055, 0.02], [-0.055, -0.02], [-0.1, -0.21], [-0.03, -0.19]], L, inf));
        break;
      }
      case 'squid': {
        out.push(body(P, (u) => L * pl(u, [[0, 0.004], [0.15, 0.03], [0.8, 0.045], [0.92, 0.04], [1, 0.05]]), inf));
        out.push(...both(P[1], angAt(P, 1), [[0.03, 0.008], [-0.07, 0.11], [-0.14, 0.02]], L, inf));
        const root = P[n - 1];
        const back = angAt(P, n - 1) + Math.PI;
        for (let k = 0; k < 8; k++) {
          const off = ((k - 3.5) / 3.5) * 0.38;
          const a = arm(root, back + off, L * 0.2, 9, t, k * 0.9, 0.5);
          out.push(body(a, (u) => L * 0.012 * (1 - 0.85 * u), inf));
        }
        for (const s of [-1, 1]) {
          const a = arm(root, back + s * 0.1, L * 0.52, 16, t * 0.8, s * 2, 0.35);
          out.push(body(a, (u) => L * (u > 0.84 ? 0.012 * Math.sin(((u - 0.84) / 0.16) * Math.PI) + 0.003 : 0.0055 * (1 - 0.4 * u)), inf));
        }
        break;
      }
      case 'octopus': {
        out.push(body(P, (u) => L * pl(u, [[0, 0.05], [0.3, 0.075], [0.75, 0.07], [1, 0.035]]), inf));
        const root = P[0];
        const hd = angAt(P, 0);
        const range = 1.3 + 4.4 * this.spread;
        const web: Vec[] = [];
        for (let k = 0; k < 8; k++) {
          const base = hd + Math.PI + (k / 7 - 0.5) * range;
          const a = arm(root, base, L * 0.45, 13, t, k * 0.8, 0.7);
          out.push(body(a, (u) => L * (0.028 * (1 - 0.92 * u) + 0.001), inf));
          web.push(a[3]);
        }
        web.push({ x: root.x, y: root.y });
        out.push(web);
        break;
      }
      case 'serpent': {
        const w = (u: number) =>
          L * pl(u, [[0, 0.006], [0.012, 0.017], [0.025, 0.02], [0.045, 0.012], [0.08, 0.016], [0.3, 0.022], [0.7, 0.016], [0.95, 0.005], [1, 0.002]]);
        out.push(body(P, w, inf));
        for (let i = 5; i < n * 0.86; i += 3) {
          const ww = w(i / (n - 1)) / L;
          const sp = 0.011 + 0.004 * Math.sin(i);
          out.push(...both(P[i], angAt(P, i), [[0.004, ww * 0.8], [-0.012, ww + sp], [-0.01, ww * 0.6]], L, inf));
        }
        out.push(...both(P[1], angAt(P, 1), [[0, 0.012], [-0.03, 0.035], [-0.06, 0.042], [-0.025, 0.018]], L, inf));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.004, 0], [-0.02, 0.016], [-0.04, 0], [-0.02, -0.016]], L, inf));
        break;
      }
      case 'plesio': {
        out.push(
          body(P, (u) =>
            L * pl(u, [[0, 0.012], [0.02, 0.022], [0.045, 0.012], [0.36, 0.02], [0.45, 0.075], [0.58, 0.105], [0.72, 0.07], [0.85, 0.025], [1, 0.004]]),
          inf),
        );
        const f1 = 0.045 * Math.sin(t * 1.4);
        const f2 = 0.045 * Math.sin(t * 1.4 + 1.6);
        const i1 = at(0.48);
        const i2 = at(0.69);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.06], [-0.03 + f1, 0.2], [-0.08 + f1, 0.25], [-0.11 + f1, 0.23], [-0.05, 0.07]], L, inf));
        out.push(...both(P[i2], angAt(P, i2), [[0.02, 0.05], [-0.03 + f2, 0.16], [-0.07 + f2, 0.2], [-0.09 + f2, 0.18], [-0.04, 0.05]], L, inf));
        break;
      }
    }
    return out;
  }
}

/** creature laid out straight (head pointing left) for the size-comparison diagram */
export function straightPose(def: SpeciesDef, size: number): Creature {
  const c = new Creature(def, size, 0, 0, Math.PI);
  c.t = 1.3;
  c.spread = 1;
  if (def.id === 'serpent' || def.id === 'plesio') {
    // gentle S-curve so the comparison reads like the in-game silhouette
    const n = c.pts.length;
    for (let i = 0; i < n; i++) c.pts[i].y = Math.sin((i / (n - 1)) * TAU * (def.id === 'serpent' ? 2 : 0.5)) * size * (def.id === 'serpent' ? 0.035 : 0.02);
  }
  return c;
}
