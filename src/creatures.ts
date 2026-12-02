import { TAU, rand, clamp, angleDiff, seeded, type Vec } from './util';

export type SpeciesId = 'ray' | 'shark' | 'whale' | 'squid' | 'octopus' | 'serpent' | 'plesio' | 'school' | 'hammer' | 'whaleshark';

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
  { id: 'serpent', no: 6, name: 'サーペント型', min: 80, max: 150, segs: 64, chain: 1, speed: 8, wobAmp: 0.65, wobFreq: 1.0, maxVis: 0.85,
    where: '深海（D4：泡の噴出孔）', item: 'ライト', hint: 'D4の底なし沼。泡が昇る穴を照らすと、終わりのない影が横切る。', reaction: 'ライトへの反応' },
  { id: 'plesio', no: 7, name: '首長竜型', min: 40, max: 70, segs: 24, chain: 1, speed: 3, wobAmp: 0.22, wobFreq: 0.55, maxVis: 0.85,
    where: '外洋〜深海（B4：三本の岩柱）', item: '音', hint: 'B4の三本の岩柱の中央。音の響きに呼応し、異質な長い影が浮上する。', reaction: '音響への呼応' },
  { id: 'school', no: 8, name: '魚群型', min: 12, max: 32, segs: 4, chain: 0.15, speed: 1.6, wobAmp: 0.4, wobFreq: 0.35, maxVis: 0.85,
    where: '浅瀬〜外洋（A2〜B3）', item: 'なし（徘徊）', hint: 'A2〜B3の海で、無数の小魚が黒い渦のようにうごめく。', reaction: '群れの旋回行動' },
  { id: 'hammer', no: 9, name: 'ハンマーヘッド型', min: 12, max: 24, segs: 16, chain: 1, speed: 5, wobAmp: 0.14, wobFreq: 1.8, maxVis: 0.85,
    where: '外洋（C1〜D1）', item: 'なし（徘徊）', hint: 'C1〜D1の北東の外洋。左右に張り出した頭の影が回遊している。', reaction: '回遊行動' },
  { id: 'whaleshark', no: 10, name: 'ジンベエ型', min: 15, max: 30, segs: 16, chain: 1, speed: 2.6, wobAmp: 0.07, wobFreq: 0.7, maxVis: 0.88,
    where: '外洋（D2〜D3）', item: 'なし（徘徊）', hint: 'D2〜D3の東の外洋。斑点を散らした平たい頭の巨体が、ゆったり泳ぐ。', reaction: '海面直下での遊泳' },
];
export const specById = (id: SpeciesId) => SPECIES.find((s) => s.id === id)!;

// ---------------------------------------------------------------------------
// individual size + crowns
// ---------------------------------------------------------------------------
/** sizes are drawn as min + range * u^SIZE_BIAS (small individuals are more common) */
export const SIZE_BIAS = 1.4;
export const rollSize = (def: SpeciesDef) =>
  Math.round((def.min + (def.max - def.min) * Math.pow(Math.random(), SIZE_BIAS)) * 10) / 10;

export type Crown = 'maxGold' | 'maxSilver' | 'minGold' | 'minSilver';
export const CROWN_LABEL: Record<Crown, string> = {
  maxGold: '最大金冠',
  maxSilver: '最大銀冠',
  minGold: '最小金冠',
  minSilver: '最小銀冠',
};
/**
 * Crowns are judged on the sampling percentile (not the raw size ratio), so the
 * big and small crowns are equally rare: gold = outer 3%, silver = next 7%.
 */
export function crownOf(def: SpeciesDef, size: number): Crown | null {
  const r = clamp((size - def.min) / (def.max - def.min), 0, 1);
  const u = Math.pow(r, 1 / SIZE_BIAS);
  if (u >= 0.97) return 'maxGold';
  if (u >= 0.9) return 'maxSilver';
  if (u <= 0.03) return 'minGold';
  if (u <= 0.1) return 'minSilver';
  return null;
}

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
export function angAt(p: Vec[], i: number) {
  const a = p[Math.max(0, i - 1)];
  const b = p[Math.min(p.length - 1, i + 1)];
  return Math.atan2(a.y - b.y, a.x - b.x);
}

/** outline of a tapered body around a spine; w(u) = half width in meters; inf may be negative (inner core) */
function body(p: Vec[], w: (u: number) => number, inf: number): Poly {
  const n = p.length;
  const Ls: Vec[] = [];
  const Rs: Vec[] = [];
  const ww = (u: number) => {
    const b = w(u);
    return inf < 0 ? Math.max(b * 0.35, b + inf) : b + inf;
  };
  for (let i = 0; i < n; i++) {
    const a = angAt(p, i);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = ww(i / (n - 1));
    Ls.push({ x: p[i].x - s * k, y: p[i].y + c * k });
    Rs.push({ x: p[i].x + s * k, y: p[i].y - c * k });
  }
  const a0 = angAt(p, 0);
  const a1 = angAt(p, n - 1);
  const e0 = ww(0) * 0.9;
  const e1 = ww(1) * 0.9;
  const tip = { x: p[0].x + Math.cos(a0) * e0, y: p[0].y + Math.sin(a0) * e0 };
  const tail = { x: p[n - 1].x - Math.cos(a1) * e1, y: p[n - 1].y - Math.sin(a1) * e1 };
  return [tip, ...Ls, tail, ...Rs.reverse()];
}

/**
 * Side-view body: separate upper (top) and lower (bot) half-heights along the spine.
 * down = +1 when the spine's normal points down the screen (heading right), -1 otherwise.
 */
export function sideBody(p: Vec[], top: (u: number) => number, bot: (u: number) => number, inf: number, down: number): Poly {
  const n = p.length;
  const up: Vec[] = [];
  const lo: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const a = angAt(p, i);
    const nx = -Math.sin(a) * down;
    const ny = Math.cos(a) * down;
    const t = inf < 0 ? Math.max(top(u) * 0.35, top(u) + inf) : top(u) + inf;
    const b = inf < 0 ? Math.max(bot(u) * 0.35, bot(u) + inf) : bot(u) + inf;
    up.push({ x: p[i].x - nx * t, y: p[i].y - ny * t });
    lo.push({ x: p[i].x + nx * b, y: p[i].y + ny * b });
  }
  const a0 = angAt(p, 0);
  const a1 = angAt(p, n - 1);
  const e0 = (top(0) + bot(0)) * 0.45 + inf;
  const tip = { x: p[0].x + Math.cos(a0) * e0, y: p[0].y + Math.sin(a0) * e0 };
  const e1 = (top(1) + bot(1)) * 0.45 + inf;
  const tail = { x: p[n - 1].x - Math.cos(a1) * e1, y: p[n - 1].y - Math.sin(a1) * e1 };
  return [tip, ...up, tail, ...lo.reverse()];
}

/** local polygon ([forward, side] * s) attached at o, rotated by ang */
export function shape(o: Vec, ang: number, loc: number[][], s: number, inf: number, mirror = false): Poly {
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
// surface markings (spots / stripes / slits), stored in body coordinates
// u = 0..1 along the spine, v = -1..1 across the body width
// ---------------------------------------------------------------------------
interface Mark {
  kind: 'dot' | 'line';
  pts: [number, number][]; // (u, v) pairs; a dot has one
  r: number; // dot radius / line width, as a fraction of body length
}

function makeMarks(id: SpeciesId, seed: number): Mark[] {
  const r = seeded(seed);
  const out: Mark[] = [];
  const dot = (u: number, v: number, rad: number) => out.push({ kind: 'dot', pts: [[u, v]], r: rad });
  const line = (pts: [number, number][], w: number) => out.push({ kind: 'line', pts, r: w });
  switch (id) {
    case 'whale':
      // knobbly head, a few pale scars and barnacle patches, blowhole ridge
      for (let i = 0; i < 14; i++) dot(0.015 + r() * 0.08, (r() * 2 - 1) * 0.55, 0.006 + r() * 0.005);
      for (let i = 0; i < 18; i++) dot(0.1 + r() * 0.6, (r() * 2 - 1) * 0.7, 0.003 + r() * 0.004);
      for (let i = 0; i < 7; i++) {
        const u = 0.2 + r() * 0.5;
        const v = (r() * 2 - 1) * 0.6;
        line([[u, v], [u + 0.04, v + (r() - 0.5) * 0.25]], 0.0018);
      }
      line([[0.06, 0], [0.3, 0], [0.7, 0]], 0.003);
      break;
    case 'whaleshark':
      // dense grid of pale spots between longitudinal ridges
      for (let i = 0; i < 150; i++) dot(0.06 + r() * 0.78, (r() * 2 - 1) * 0.88, 0.004 + r() * 0.004);
      for (const v of [-0.66, -0.34, 0.34, 0.66]) line([[0.1, v], [0.35, v * 1.05], [0.62, v * 1.1], [0.85, v * 0.9]], 0.0025);
      line([[0.02, -0.7], [0.0, 0], [0.02, 0.7]], 0.004); // mouth line
      break;
    case 'hammer':
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const u = 0.17 + k * 0.016;
          line([[u, s * 0.4], [u - 0.006, s * 0.65], [u - 0.012, s * 0.85]], 0.004);
        }
      }
      line([[0.05, 0], [0.6, 0], [0.9, 0]], 0.006);
      break;
    case 'serpent':
      for (let i = 4; i < 60; i += 4) {
        const u = i / 63;
        line([[u, -0.75], [u - 0.004, 0], [u, 0.75]], 0.0022);
      }
      for (let i = 0; i < 40; i++) dot(0.05 + r() * 0.8, (r() * 2 - 1) * 0.6, 0.0012 + r() * 0.001);
      break;
    case 'shark':
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const u = 0.17 + k * 0.018;
          line([[u, s * 0.4], [u - 0.006, s * 0.65], [u - 0.012, s * 0.85]], 0.004);
        }
      }
      line([[0.05, 0], [0.6, 0], [0.9, 0]], 0.006); // dorsal ridge
      break;
    case 'ray':
      for (let i = 0; i < 46; i++) {
        const u = 0.04 + r() * 0.4;
        dot(u, (r() * 2 - 1) * 0.8, 0.006 + r() * 0.008);
      }
      line([[0.02, 0], [0.45, 0]], 0.006);
      break;
    case 'squid':
      for (let i = 0; i < 40; i++) dot(0.08 + r() * 0.9, (r() * 2 - 1) * 0.8, 0.004 + r() * 0.004);
      break;
    case 'octopus':
      for (let i = 0; i < 30; i++) dot(0.1 + r() * 0.85, (r() * 2 - 1) * 0.8, 0.005 + r() * 0.006);
      break;
    case 'plesio':
      for (let i = 0; i < 50; i++) dot(0.42 + r() * 0.38, (r() * 2 - 1) * 0.85, 0.003 + r() * 0.004);
      for (let i = 0; i < 12; i++) dot(0.06 + r() * 0.3, (r() * 2 - 1) * 0.6, 0.002 + r() * 0.002);
      line([[0.03, 0], [0.4, 0], [0.75, 0], [0.95, 0]], 0.003);
      break;
  }
  return out;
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
  /** set when this individual came from a rare appearance pattern */
  rare = false;
  /** rare pattern: bioluminescent spots */
  glow = false;
  /** scenery only (the opening whale): cannot be photographed */
  decor = false;
  private fish: { r: number; a: number; w: number; l: number; ph: number }[] = [];
  marks: Mark[];
  /** tentacle chains from the last polys() call (for sucker dots) */
  arms: Vec[][] = [];

  constructor(def: SpeciesDef, size: number, x: number, y: number, heading: number) {
    this.def = def;
    this.size = size;
    this.seg = (size * def.chain) / (def.segs - 1);
    this.heading = this.desired = heading;
    this.speed = def.speed * rand(0.9, 1.1);
    for (let i = 0; i < def.segs; i++) {
      this.pts.push({ x: x - Math.cos(heading) * this.seg * i, y: y - Math.sin(heading) * this.seg * i });
    }
    this.marks = makeMarks(def.id, this.id * 7919 + 13);
    if (def.id === 'school') {
      const r = seeded(this.id * 31 + 7);
      const n = Math.round(clamp(size * 9, 120, 300));
      const dir = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const rr = Math.pow(r(), 0.8) * 0.5; // denser toward the core
        this.fish.push({ r: rr, a: r() * TAU, w: (dir * (0.5 + r() * 0.35)) / (0.25 + rr), l: clamp(size * 0.04, 0.6, 1.5) * (0.8 + r() * 0.4), ph: r() * TAU });
      }
    }
  }

  /** bait-ball swirl: many small fish orbiting the centre */
  private schoolPolys(inf: number): Poly[] {
    const c = this.pts[0];
    const hd = angAt(this.pts, 0);
    const ch = Math.cos(hd);
    const sh = Math.sin(hd);
    const out: Poly[] = [];
    const R = this.size;
    for (const f of this.fish) {
      const a = f.a + this.t * f.w;
      const r = f.r * R * (1 + 0.1 * Math.sin(this.t * 0.6 + f.ph));
      const lx = Math.cos(a) * r * 1.12;
      const ly = Math.sin(a) * r * 0.86;
      const x = c.x + ch * lx - sh * ly;
      const y = c.y + sh * lx + ch * ly;
      const ang = hd + a + (f.w > 0 ? Math.PI / 2 : -Math.PI / 2) + 0.25 * Math.sin(this.t * 3 + f.ph);
      out.push(shape({ x, y }, ang, [[0.5, 0], [0.05, 0.17], [-0.42, 0.06], [-0.55, 0.16], [-0.5, 0], [-0.55, -0.16], [-0.42, -0.06], [0.05, -0.17]], f.l, inf > 0 ? inf * 0.6 : 0));
    }
    return out;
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

  /** half-width (m) of the main body at u (0 = head, 1 = tail of the spine) */
  bodyW(u: number): number {
    const L = this.size;
    switch (this.def.id) {
      case 'ray': {
        const flap = 1 + 0.1 * Math.sin(this.t * 1.7);
        return L * (u < 0.16 ? (0.07 + 0.43 * Math.pow(u / 0.16, 0.75)) * flap : u < 0.5 ? 0.5 * (1 - (u - 0.16) / 0.34) * flap + 0.02 : 0.011);
      }
      case 'shark':
        return L * (u < 0.22 ? 0.085 * Math.pow(Math.sin(((u / 0.22) * Math.PI) / 2), 0.8) : 0.085 * Math.pow(1 - (u - 0.22) / 0.78, 1.3) + 0.006);
      case 'whale':
        return L * (u < 0.12 ? 0.09 + 0.03 * (u / 0.12) : u < 0.35 ? 0.12 : 0.12 * Math.pow(1 - (u - 0.35) / 0.65, 1.1) + 0.012);
      case 'squid':
        return L * pl(u, [[0, 0.004], [0.15, 0.03], [0.8, 0.045], [0.92, 0.04], [1, 0.05]]);
      case 'octopus':
        return L * pl(u, [[0, 0.05], [0.3, 0.075], [0.75, 0.07], [1, 0.035]]);
      case 'serpent':
        return L * pl(u, [[0, 0.006], [0.012, 0.017], [0.025, 0.02], [0.045, 0.012], [0.08, 0.016], [0.3, 0.022], [0.7, 0.016], [0.95, 0.005], [1, 0.002]]);
      case 'hammer':
        return L * (u < 0.2 ? 0.03 + 0.05 * Math.sin(((u / 0.2) * Math.PI) / 2) : 0.08 * Math.pow(1 - (u - 0.2) / 0.8, 1.3) + 0.006);
      case 'whaleshark':
        return L * pl(u, [[0, 0.08], [0.06, 0.105], [0.3, 0.11], [0.6, 0.07], [0.88, 0.022], [1, 0.012]]);
      case 'school':
        return L * 0.3;
      case 'plesio':
      default:
        return L * pl(u, [[0, 0.012], [0.02, 0.022], [0.045, 0.012], [0.36, 0.02], [0.45, 0.075], [0.58, 0.105], [0.72, 0.07], [0.85, 0.025], [1, 0.004]]);
    }
  }

  /** silhouette polygons; inf = outward inflation in meters (negative = inner core) */
  polys(inf = 0): Poly[] {
    const L = this.size;
    const P = this.pts;
    const n = P.length;
    const t = this.t;
    const out: Poly[] = [];
    const at = (u: number) => Math.round(u * (n - 1));
    const w = (u: number) => this.bodyW(u);
    if (this.def.id === 'school') return this.schoolPolys(inf);
    out.push(body(P, w, inf));
    const fin = inf > 0 ? inf : 0;

    switch (this.def.id) {
      case 'ray': {
        out.push(...both(P[0], angAt(P, 0), [[0, 0.035], [0.07, 0.06], [0.08, 0.035], [0, 0.01]], L, fin));
        break;
      }
      case 'shark': {
        const i1 = at(0.3);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.05], [-0.09, 0.21], [-0.14, 0.22], [-0.07, 0.06]], L, fin));
        const i2 = at(0.64);
        out.push(...both(P[i2], angAt(P, i2), [[0, 0.02], [-0.04, 0.065], [-0.065, 0.06], [-0.04, 0.02]], L, fin));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.04, 0.012], [-0.08, 0.14], [-0.035, 0], [-0.08, -0.14], [0.04, -0.012]], L, fin));
        break;
      }
      case 'whale': {
        const i1 = at(0.28);
        const fl = 0.02 * Math.sin(t * 0.9);
        out.push(...both(P[i1], angAt(P, i1), [[0, 0.1], [-0.12 + fl, 0.31], [-0.18 + fl, 0.33], [-0.07, 0.11]], L, fin));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.03, 0], [-0.03, 0.19], [-0.1, 0.21], [-0.055, 0.02], [-0.055, -0.02], [-0.1, -0.21], [-0.03, -0.19]], L, fin));
        break;
      }
      case 'squid': {
        out.push(...both(P[1], angAt(P, 1), [[0.03, 0.008], [-0.07, 0.11], [-0.14, 0.02]], L, fin));
        const root = P[n - 1];
        const back = angAt(P, n - 1) + Math.PI;
        const arms: Vec[][] = [];
        for (let k = 0; k < 8; k++) {
          const off = ((k - 3.5) / 3.5) * 0.38;
          const a = arm(root, back + off, L * 0.2, 9, t, k * 0.9, 0.5);
          arms.push(a);
          out.push(body(a, (u) => L * 0.012 * (1 - 0.85 * u), inf));
        }
        for (const s of [-1, 1]) {
          const a = arm(root, back + s * 0.1, L * 0.52, 16, t * 0.8, s * 2, 0.35);
          arms.push(a);
          out.push(body(a, (u) => L * (u > 0.84 ? 0.012 * Math.sin(((u - 0.84) / 0.16) * Math.PI) + 0.003 : 0.0055 * (1 - 0.4 * u)), inf));
        }
        if (inf === 0) this.arms = arms;
        break;
      }
      case 'octopus': {
        const root = P[0];
        const hd = angAt(P, 0);
        const range = 1.3 + 4.4 * this.spread;
        const web: Vec[] = [];
        const arms: Vec[][] = [];
        for (let k = 0; k < 8; k++) {
          const base = hd + Math.PI + (k / 7 - 0.5) * range;
          const a = arm(root, base, L * 0.45, 13, t, k * 0.8, 0.7);
          arms.push(a);
          out.push(body(a, (u) => L * (0.028 * (1 - 0.92 * u) + 0.001), inf));
          web.push(a[3]);
        }
        web.push({ x: root.x, y: root.y });
        out.push(web);
        if (inf === 0) this.arms = arms;
        break;
      }
      case 'serpent': {
        for (let i = 5; i < n * 0.86; i += 3) {
          const ww = w(i / (n - 1)) / L;
          const sp = 0.011 + 0.004 * Math.sin(i);
          out.push(...both(P[i], angAt(P, i), [[0.004, ww * 0.8], [-0.012, ww + sp], [-0.01, ww * 0.6]], L, fin));
        }
        out.push(...both(P[1], angAt(P, 1), [[0, 0.012], [-0.03, 0.035], [-0.06, 0.042], [-0.025, 0.018]], L, fin));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.004, 0], [-0.02, 0.016], [-0.04, 0], [-0.02, -0.016]], L, fin));
        break;
      }
      case 'hammer': {
        // the cephalofoil: a wide flat bar across the head
        out.push(shape(P[0], angAt(P, 0), [[0.035, -0.14], [0.05, -0.13], [0.05, 0.13], [0.035, 0.14], [0.005, 0.12], [-0.01, 0.04], [-0.01, -0.04], [0.005, -0.12]], L, fin));
        const i1 = at(0.3);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.05], [-0.08, 0.19], [-0.12, 0.2], [-0.06, 0.06]], L, fin));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.04, 0.012], [-0.09, 0.15], [-0.035, 0], [-0.07, -0.1], [0.04, -0.012]], L, fin));
        break;
      }
      case 'whaleshark': {
        const i1 = at(0.26);
        const fl = 0.015 * Math.sin(t * 0.8);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.09], [-0.09 + fl, 0.26], [-0.14 + fl, 0.27], [-0.07, 0.1]], L, fin));
        const i2 = at(0.66);
        out.push(...both(P[i2], angAt(P, i2), [[0, 0.05], [-0.04, 0.09], [-0.07, 0.085], [-0.05, 0.04]], L, fin));
        out.push(shape(P[n - 1], angAt(P, n - 1), [[0.04, 0.012], [-0.1, 0.2], [-0.045, 0], [-0.09, -0.15], [0.04, -0.012]], L, fin));
        break;
      }
      case 'plesio': {
        const f1 = 0.045 * Math.sin(t * 1.4);
        const f2 = 0.045 * Math.sin(t * 1.4 + 1.6);
        const i1 = at(0.48);
        const i2 = at(0.69);
        out.push(...both(P[i1], angAt(P, i1), [[0.02, 0.06], [-0.03 + f1, 0.2], [-0.08 + f1, 0.25], [-0.11 + f1, 0.23], [-0.05, 0.07]], L, fin));
        out.push(...both(P[i2], angAt(P, i2), [[0.02, 0.05], [-0.03 + f2, 0.16], [-0.07 + f2, 0.2], [-0.09 + f2, 0.18], [-0.04, 0.05]], L, fin));
        break;
      }
    }
    return out;
  }

  /** body point at (u along spine, v across width) */
  bodyPoint(u: number, v: number): Vec {
    const P = this.pts;
    const f = clamp(u, 0, 1) * (P.length - 1);
    const i = Math.min(P.length - 2, Math.floor(f));
    const k = f - i;
    const a = P[i];
    const b = P[i + 1];
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    const ang = Math.atan2(a.y - b.y, a.x - b.x);
    const wv = this.bodyW(u) * v;
    return { x: x - Math.sin(ang) * wv, y: y + Math.cos(ang) * wv };
  }

  /** add the markings to the current path; returns false if there is nothing to draw */
  traceMarks(g: CanvasRenderingContext2D, kind: 'dot' | 'line'): boolean {
    const L = this.size;
    let any = false;
    g.beginPath();
    for (const m of this.marks) {
      if (m.kind !== kind) continue;
      any = true;
      if (kind === 'dot') {
        const p = this.bodyPoint(m.pts[0][0], m.pts[0][1]);
        const r = Math.max(m.r * L * 1.5, 0.14);
        g.moveTo(p.x + r, p.y);
        g.arc(p.x, p.y, r, 0, TAU);
      } else {
        m.pts.forEach(([u, v], i) => {
          const p = this.bodyPoint(u, v);
          if (i) g.lineTo(p.x, p.y);
          else g.moveTo(p.x, p.y);
        });
      }
    }
    if (kind === 'dot' && this.arms.length) {
      // sucker rows along the tentacles
      const r = L * 0.0035;
      for (const a of this.arms) {
        for (let j = 2; j < a.length - 1; j += 1) {
          g.moveTo(a[j].x + r, a[j].y);
          g.arc(a[j].x, a[j].y, r * (1 - j / a.length) + r * 0.3, 0, TAU);
        }
      }
      any = true;
    }
    return any;
  }
}

// ---------------------------------------------------------------------------
// soft silhouette renderer (no ctx.filter — stacked thin layers, mobile friendly)
// ---------------------------------------------------------------------------
export interface ShadowStyle {
  rgb: string; // 'r,g,b' of the shadow body
  alpha: number; // opacity at the core of the body
  soft: number; // width of the soft edge in meters
  core: number; // extra darkness along the spine (0..1)
  marks: number; // opacity of pale markings
  markRgb?: string;
  rim: number; // opacity of a faint pale rim (fin edges etc.)
  lw: number; // 1 screen pixel in meters
}

const LAYERS = 6;
let offscreen: HTMLCanvasElement | null = null;
function scratch(w: number, h: number) {
  if (!offscreen) offscreen = document.createElement('canvas');
  if (offscreen.width !== w || offscreen.height !== h) {
    offscreen.width = w;
    offscreen.height = h;
  }
  return offscreen;
}

/** body + volume + markings, all at the given opacity multiplier */
function paintShadow(g: CanvasRenderingContext2D, c: Creature, s: ShadowStyle, shapeOf: (inf: number) => Poly[], custom: boolean, k: number) {
  // darker core along the backbone (body only, so fins don't show up as separate pieces)
  if (s.core > 0 && c.def.id !== 'school') {
    tracePolys(g, [shapeOf(-c.size * 0.02)[0]]);
    g.fillStyle = `rgba(0,0,0,${k * s.core * 0.6})`;
    g.fill();
  }
  const mrgb = s.markRgb ?? '170,205,222';
  if (s.marks > 0.004 && !custom) {
    if (c.traceMarks(g, 'dot')) {
      g.fillStyle = `rgba(${mrgb},${Math.min(1, s.marks * k)})`;
      g.fill();
    }
    if (c.traceMarks(g, 'line')) {
      g.strokeStyle = `rgba(${mrgb},${Math.min(1, s.marks * 0.8 * k)})`;
      g.lineWidth = Math.max(c.size * 0.003, s.lw * 1.2);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();
    }
  }
}

export function drawSilhouette(g: CanvasRenderingContext2D, c: Creature, s: ShadowStyle, polysFn?: (inf: number) => Poly[]) {
  const shapeOf = polysFn ?? ((inf: number) => c.polys(inf));
  if (s.alpha <= 0.005) return;
  const mrgb = s.markRgb ?? '170,205,222';

  if (s.rim > 0.004) {
    // Outline the whole silhouette as ONE shape: paint it opaque on a scratch layer
    // (rim stroke, then the body filled over it so the inner seams between body and
    // fins disappear), then composite the layer at the wanted opacity.
    const L = scratch(g.canvas.width, g.canvas.height);
    const o = L.getContext('2d')!;
    const m = g.getTransform();
    const polys = shapeOf(0);
    // device-pixel bounding box of the silhouette: only that area is cleared and composited
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of polys)
      for (const v of p) {
        const dx = m.a * v.x + m.c * v.y + m.e;
        const dy = m.b * v.x + m.d * v.y + m.f;
        if (dx < x0) x0 = dx;
        if (dx > x1) x1 = dx;
        if (dy < y0) y0 = dy;
        if (dy > y1) y1 = dy;
      }
    const pad = 6;
    const bx = Math.max(0, Math.floor(x0 - pad));
    const by = Math.max(0, Math.floor(y0 - pad));
    const bw = Math.min(L.width, Math.ceil(x1 + pad)) - bx;
    const bh = Math.min(L.height, Math.ceil(y1 + pad)) - by;
    if (bw <= 0 || bh <= 0) return;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(bx, by, bw, bh);
    o.setTransform(m);
    tracePolys(o, polys);
    o.lineJoin = 'round';
    o.strokeStyle = `rgba(${mrgb},${Math.min(1, s.rim / s.alpha)})`;
    o.lineWidth = s.lw * 2.4;
    o.stroke();
    tracePolys(o, polys);
    o.fillStyle = `rgb(${s.rgb})`;
    o.fill();
    paintShadow(o, c, s, shapeOf, !!polysFn, 1 / s.alpha);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = s.alpha;
    g.drawImage(L, bx, by, bw, bh, bx, by, bw, bh);
    g.restore();
    return;
  }

  if (s.soft <= 0.01) {
    tracePolys(g, shapeOf(0));
    g.fillStyle = `rgba(${s.rgb},${s.alpha})`;
    g.fill();
  } else {
    // stacked thin layers -> smooth falloff to the edge (no ctx.filter)
    const a = 1 - Math.pow(1 - s.alpha, 1 / LAYERS);
    g.fillStyle = `rgba(${s.rgb},${a})`;
    for (let k = LAYERS - 1; k >= 0; k--) {
      tracePolys(g, shapeOf((s.soft * k) / (LAYERS - 1)));
      g.fill();
    }
  }
  paintShadow(g, c, s, shapeOf, !!polysFn, 1);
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
