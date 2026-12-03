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
  {
    id: 'ray',
    no: 1,
    name: 'エイ型',
    min: 10,
    max: 20,
    segs: 14,
    chain: 1,
    speed: 3.2,
    wobAmp: 0.06,
    wobFreq: 0.5,
    maxVis: 0.8,
    where: '浅瀬（A1〜B2）',
    item: 'なし（徘徊）',
    hint: 'A1〜B2の浅い海域を悠々と滑空する影。',
    reaction: '船体直下の通過',
  },
  {
    id: 'shark',
    no: 2,
    name: 'サメ型',
    min: 30,
    max: 80,
    segs: 16,
    chain: 1,
    speed: 9.1,
    wobAmp: 0.16,
    wobFreq: 2.2,
    maxVis: 0.85,
    where: '外洋（A3〜B3）',
    item: '餌',
    hint: 'A3〜B3付近で餌を撒くと、鋭い影が近づいてくる。',
    reaction: '餌への接近行動',
  },
  {
    id: 'whale',
    no: 3,
    name: 'クジラ型',
    min: 33,
    max: 59,
    segs: 16,
    chain: 1,
    speed: 3.6,
    wobAmp: 0.05,
    wobFreq: 0.5,
    maxVis: 0.9,
    where: '海のどこでも（ランドマーク付近以外）',
    item: '音',
    hint: '開けた海で音を鳴らすと、低い響きとともに巨大な影が応える。深い海ほど大きな個体が来る。',
    reaction: '音波への応答',
  },
  {
    id: 'squid',
    no: 4,
    name: 'イカ型',
    min: 60,
    max: 115,
    segs: 10,
    chain: 0.42,
    speed: 4.9,
    wobAmp: 0.08,
    wobFreq: 1.2,
    maxVis: 0.8,
    where: '深海（C3：観測ブイ）',
    item: 'ライト',
    hint: 'C3の点滅するブイ付近。強い光に引き寄せられる細長い影。',
    reaction: 'ライトへの走光反応',
  },
  {
    id: 'octopus',
    no: 5,
    name: 'タコ型',
    min: 90,
    max: 180,
    segs: 8,
    chain: 0.24,
    speed: 0.98,
    wobAmp: 0.2,
    wobFreq: 0.3,
    maxVis: 0.85,
    where: '深海（A4：難破船の影）',
    item: '音＋餌',
    hint: 'A4の難破船付近。音と餌に反応し、何本もの腕が広がる。',
    reaction: '音と餌への反応',
  },
  {
    id: 'serpent',
    no: 6,
    name: 'サーペント型',
    min: 104,
    max: 195,
    segs: 64,
    chain: 1,
    speed: 8,
    wobAmp: 0.65,
    wobFreq: 1.0,
    maxVis: 0.85,
    where: '深海（D4：海溝の裂け目）',
    item: 'ライト',
    hint: 'D4の海溝の裂け目。泡が昇る穴を照らすと、終わりのない影が横切る。',
    reaction: 'ライトへの反応',
  },
  {
    id: 'plesio',
    no: 7,
    name: '首長竜型',
    min: 125,
    max: 220,
    segs: 24,
    chain: 1,
    speed: 4.2,
    wobAmp: 0.22,
    wobFreq: 0.55,
    maxVis: 0.85,
    where: '外洋〜深海（B4：三本の岩柱）',
    item: '音',
    hint: 'B4の三本の岩柱の中央。音を響かせると、長い首の影が浮かび上がる。',
    reaction: '音響への呼応',
  },
  {
    id: 'school',
    no: 8,
    name: '魚群型',
    min: 40,
    max: 100,
    segs: 4,
    chain: 0.15,
    speed: 2.24,
    wobAmp: 0.4,
    wobFreq: 0.35,
    maxVis: 0.85,
    where: '浅瀬〜外洋（A2〜B3）',
    item: 'なし（徘徊）',
    hint: 'A2〜B3の海で、無数の小魚が黒い渦のようにうごめく。',
    reaction: '群れの旋回行動',
  },
  {
    id: 'hammer',
    no: 9,
    name: 'ハンマーヘッド型',
    min: 38,
    max: 75,
    segs: 16,
    chain: 1,
    speed: 7,
    wobAmp: 0.14,
    wobFreq: 1.8,
    maxVis: 0.85,
    where: '外洋（C1〜D1）',
    item: 'なし（徘徊）',
    hint: 'C1〜D1の北東の外洋。左右に張り出した頭の影が回遊している。',
    reaction: '回遊行動',
  },
  {
    id: 'whaleshark',
    no: 10,
    name: 'ジンベエ型',
    min: 75,
    max: 150,
    segs: 16,
    chain: 1,
    speed: 3.64,
    wobAmp: 0.07,
    wobFreq: 0.7,
    maxVis: 0.88,
    where: '外洋〜深海（C4・D2・D3）',
    item: 'なし（徘徊）',
    hint: 'C4・D2・D3の南東の海。斑点を散らした平たい頭の巨体が、ゆったり泳ぐ。',
    reaction: '海面直下での遊泳',
  },
];
export const specById = (id: SpeciesId) => SPECIES.find((s) => s.id === id)!;

// ---------------------------------------------------------------------------
// individual size + crowns
// ---------------------------------------------------------------------------
/** sizes are drawn as min + range * u^SIZE_BIAS (small individuals are more common) */
export const SIZE_BIAS = 1.4;
export const rollSize = (def: SpeciesDef) => Math.round((def.min + (def.max - def.min) * Math.pow(Math.random(), SIZE_BIAS)) * 10) / 10;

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
function body(p: Vec[], w: (u: number) => number, inf: number, tipScale = 0.9): Poly {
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
  const e0 = ww(0) * tipScale;
  const e1 = ww(1) * 0.9;
  const c0 = Math.cos(a0);
  const s0 = Math.sin(a0);
  const tail = { x: p[n - 1].x - Math.cos(a1) * e1, y: p[n - 1].y - Math.sin(a1) * e1 };
  if (tipScale < 0.5) {
    // broad blunt snout (e.g. whale shark)
    const w0 = ww(0) * 0.68;
    const tipL = { x: p[0].x + c0 * e0 - s0 * w0, y: p[0].y + s0 * e0 + c0 * w0 };
    const tipR = { x: p[0].x + c0 * e0 + s0 * w0, y: p[0].y + s0 * e0 - c0 * w0 };
    return [tipR, tipL, ...Ls, tail, ...Rs.reverse()];
  }
  const tip = { x: p[0].x + c0 * e0, y: p[0].y + s0 * e0 };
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

/** kinematic tentacle: a sinuous multi-harmonic chain hanging off a root */
function arm(root: Vec, ang: number, len: number, n: number, t: number, phase: number, curl: number, tipCurl = 0): Vec[] {
  const seg = len / (n - 1);
  const out: Vec[] = [{ x: root.x, y: root.y }];
  let a = ang;
  let x = root.x;
  let y = root.y;
  for (let j = 1; j < n; j++) {
    const u = j / (n - 1);
    const wave =
      curl * Math.sin(t * 1.1 + phase + u * 3.4) * (0.35 + u) +
      curl * 0.42 * Math.sin(t * 0.72 - phase * 1.3 + u * 6.2) * u * u +
      tipCurl * u * u * u;
    a += wave * (1.55 / n);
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
  tier?: 0 | 1; // 0 = subtle/faint, 1 = prominent (default 1)
}

/** spot attached in local coordinates of a fin anchored at spine index `u` */
interface FinDot {
  u: number; // spine position of the fin root
  f: number; // forward offset * L
  s: number; // side offset * L (signed for left/right)
  r: number; // radius * L
  tier: 0 | 1;
  flap?: number; // multiplier for pectoral fin flap phase
}

function makeFinDots(id: SpeciesId, seed: number): FinDot[] {
  const r = seeded(seed);
  const out: FinDot[] = [];
  ANATOMY[id].finDots?.(r, out);
  return out;
}

function makeMarks(id: SpeciesId, seed: number): Mark[] {
  const r = seeded(seed);
  const out: Mark[] = [];
  const dot = (u: number, v: number, rad: number, tier: 0 | 1 = 1) => out.push({ kind: 'dot', pts: [[u, v]], r: rad, tier });
  const line = (pts: [number, number][], w: number, tier: 0 | 1 = 1) => out.push({ kind: 'line', pts, r: w, tier });
  ANATOMY[id].marks?.(r, dot, line);
  return out;
}

// ---------------------------------------------------------------------------
// per-species anatomy: everything that differs between species lives here
// ---------------------------------------------------------------------------
type Rng = () => number;
type DotFn = (u: number, v: number, rad: number, tier?: 0 | 1) => void;
type LineFn = (pts: [number, number][], w: number, tier?: 0 | 1) => void;
interface PartCtx {
  L: number;
  P: Vec[];
  n: number;
  t: number;
  at: (u: number) => number;
  w: (u: number) => number;
  fin: number;
  inf: number;
}
interface Anatomy {
  /** half-width (m) of the main body at u (0 = head, 1 = tail of the spine) */
  width: (c: Creature, u: number, L: number) => number;
  /** snout shape for the body outline (< 0.5 = broad blunt snout) */
  tip?: number;
  /** snout shape of the dorsal-shading body */
  dorsalTip?: number;
  /** fins, flukes, tentacles... appended after the main body outline */
  parts?: (c: Creature, out: Poly[], k: PartCtx) => void;
  /** dorsal fins rising closer to the surface (top-down shading) */
  dorsalFins?: (c: Creature, k: Pick<PartCtx, 'L' | 'P' | 'n' | 'at'>) => Poly[];
  /** pale markings in body coordinates */
  marks?: (r: Rng, dot: DotFn, line: LineFn) => void;
  /** spots on the fins */
  finDots?: (r: Rng, out: FinDot[]) => void;
  /** flap phases [main, rear] that the fin spots follow */
  finFlap?: (t: number) => [number, number];
}

const ANATOMY: Record<SpeciesId, Anatomy> = {
  ray: {
    width: (c, u, L) => {
      const flap = 1 + 0.1 * Math.sin(c.t * 1.7);
      return (
        L *
        (u < 0.19
          ? (0.065 + 0.445 * Math.pow(Math.sin(((u / 0.19) * Math.PI) / 2), 0.85)) * flap
          : u < 0.5
            ? 0.51 * Math.pow(1 - (u - 0.19) / 0.31, 1.12) * flap + 0.018
            : 0.01)
      );
    },
    parts: (_c, out, { L, P, fin }) => {
      // graceful curved cephalic horns
      out.push(
        ...both(
          P[0],
          angAt(P, 0),
          [
            [-0.005, 0.042],
            [0.035, 0.064],
            [0.082, 0.056],
            [0.09, 0.036],
            [0.052, 0.034],
            [0.005, 0.014],
          ],
          L,
          fin,
        ),
      );
    },
    marks: (r, dot, line) => {
      // iconic manta-ray pale shoulder chevrons + organic wing speckles
      for (const s of [-1, 1]) {
        line(
          [
            [0.06, s * 0.16],
            [0.13, s * 0.42],
            [0.22, s * 0.34],
            [0.16, s * 0.12],
          ],
          0.006,
          0,
        );
        line(
          [
            [0.12, s * 0.22],
            [0.18, s * 0.56],
            [0.29, s * 0.48],
          ],
          0.0035,
          0,
        );
      }
      for (let i = 0; i < 64; i++) {
        const u = 0.04 + r() * 0.42;
        const v = (r() * 2 - 1) * 0.84;
        const nearWing = Math.abs(v) > 0.25 && u < 0.34;
        dot(u, v, 0.003 + r() * 0.0055, nearWing && r() < 0.5 ? 1 : 0);
      }
      line(
        [
          [0.02, 0],
          [0.46, 0],
        ],
        0.004,
        0,
      );
    },
  },
  shark: {
    width: (_c, u, L) => {
      return (
        L *
        (u < 0.24 ? 0.088 * Math.pow(Math.sin(((u / 0.24) * Math.PI) / 2), 0.78) : 0.088 * Math.pow(1 - (u - 0.24) / 0.76, 1.32) + 0.006)
      );
    },
    parts: (_c, out, { L, P, n, at, fin }) => {
      const i1 = at(0.29);
      out.push(
        ...both(
          P[i1],
          angAt(P, i1),
          [
            [0.025, 0.055],
            [-0.015, 0.135],
            [-0.085, 0.215],
            [-0.14, 0.235],
            [-0.145, 0.212],
            [-0.092, 0.135],
            [-0.078, 0.058],
          ],
          L,
          fin,
        ),
      );
      const i2 = at(0.64);
      out.push(
        ...both(
          P[i2],
          angAt(P, i2),
          [
            [0.006, 0.024],
            [-0.022, 0.064],
            [-0.062, 0.068],
            [-0.065, 0.05],
            [-0.044, 0.02],
          ],
          L,
          fin,
        ),
      );
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.042, 0.012],
            [-0.015, 0.075],
            [-0.095, 0.165],
            [-0.105, 0.145],
            [-0.038, 0],
            [-0.085, -0.118],
            [-0.078, -0.132],
            [-0.012, -0.06],
            [0.042, -0.012],
          ],
          L,
          fin,
        ),
      );
    },
    dorsalFins: (_c, { L, P, at }) => {
      const i1 = at(0.42);
      const i2 = at(0.73);
      return [
        shape(
          P[i1],
          angAt(P, i1),
          [
            [0.055, 0],
            [0.006, 0.014],
            [-0.055, 0.01],
            [-0.072, 0],
            [-0.048, -0.01],
            [0.006, -0.012],
          ],
          L,
          0,
        ),
        shape(
          P[i2],
          angAt(P, i2),
          [
            [0.022, 0],
            [-0.006, 0.007],
            [-0.028, 0.004],
            [-0.02, -0.006],
          ],
          L,
          0,
        ),
      ];
    },
    marks: (r, _dot, line) => {
      // crisp 5 gill slits + faint lateral countershading streaks & scars
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const u = 0.165 + k * 0.017;
          line(
            [
              [u, s * 0.48],
              [u - 0.005, s * 0.72],
              [u - 0.01, s * 0.9],
            ],
            0.003,
            1,
          );
        }
        line(
          [
            [0.12, s * 0.5],
            [0.42, s * 0.55],
            [0.76, s * 0.45],
          ],
          0.0022,
          0,
        );
      }
      for (let i = 0; i < 4; i++) {
        const u = 0.24 + r() * 0.42;
        const v = (r() * 2 - 1) * 0.55;
        line(
          [
            [u, v],
            [u + 0.035, v + (r() - 0.5) * 0.25],
          ],
          0.0018,
          0,
        );
      }
      line(
        [
          [0.06, 0],
          [0.55, 0],
          [0.88, 0],
        ],
        0.0034,
        0,
      );
    },
  },
  whale: {
    width: (_c, u, L) => {
      return (
        L * (u < 0.14 ? 0.082 + 0.044 * Math.pow(u / 0.14, 0.75) : u < 0.36 ? 0.126 : 0.126 * Math.pow(1 - (u - 0.36) / 0.64, 1.15) + 0.011)
      );
    },
    tip: 0.56,
    dorsalTip: 0.5,
    parts: (_c, out, { L, P, n, t, at, fin }) => {
      const i1 = at(0.28);
      const fl = 0.02 * Math.sin(t * 0.9);
      // long sweeping humpback-style flippers with gentle leading-edge scallops
      out.push(
        ...both(
          P[i1],
          angAt(P, i1),
          [
            [0.015, 0.095],
            [-0.025 + fl * 0.3, 0.175],
            [-0.075 + fl * 0.65, 0.255],
            [-0.135 + fl, 0.335],
            [-0.185 + fl, 0.345],
            [-0.175 + fl * 0.85, 0.305],
            [-0.115 + fl * 0.4, 0.21],
            [-0.08, 0.105],
          ],
          L,
          fin,
        ),
      );
      // broad notched whale flukes
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.035, 0.016],
            [0.008, 0.095],
            [-0.032, 0.185],
            [-0.095, 0.235],
            [-0.112, 0.212],
            [-0.068, 0.095],
            [-0.042, 0.015],
            [-0.058, 0],
            [-0.042, -0.015],
            [-0.068, -0.095],
            [-0.112, -0.212],
            [-0.095, -0.235],
            [-0.032, -0.185],
            [0.008, -0.095],
            [0.035, -0.016],
          ],
          L,
          fin,
        ),
      );
    },
    dorsalFins: (_c, { L, P, at }) => {
      const i1 = at(0.66);
      return [
        shape(
          P[i1],
          angAt(P, i1),
          [
            [0.038, 0],
            [0.004, 0.011],
            [-0.04, 0.009],
            [-0.052, 0],
            [-0.036, -0.009],
            [0.004, -0.01],
          ],
          L,
          0,
        ),
      ];
    },
    marks: (r, dot, line) => {
      // head tubercles / barnacles (prominent) + softer skin mottling across back
      for (let i = 0; i < 16; i++) dot(0.015 + r() * 0.09, (r() * 2 - 1) * 0.6, 0.0045 + r() * 0.0045, r() < 0.65 ? 1 : 0);
      for (let i = 0; i < 34; i++) dot(0.1 + r() * 0.65, (r() * 2 - 1) * 0.78, 0.0024 + r() * 0.0036, r() < 0.35 ? 1 : 0);
      // old pale battle scars & rake marks
      for (let i = 0; i < 9; i++) {
        const u = 0.14 + r() * 0.58;
        const v = (r() * 2 - 1) * 0.65;
        line(
          [
            [u, v],
            [u + 0.035 + r() * 0.03, v + (r() - 0.5) * 0.28],
          ],
          0.0018,
          r() < 0.5 ? 1 : 0,
        );
      }
      // blowhole & dorsal ridge
      line(
        [
          [0.12, -0.08],
          [0.14, 0],
          [0.12, 0.08],
        ],
        0.0026,
        1,
      );
      line(
        [
          [0.15, 0],
          [0.42, 0],
          [0.72, 0],
        ],
        0.0028,
        0,
      );
    },
    finDots: (r, out) => {
      // barnacle clusters & pale leading-edge patches along humpback flippers
      for (const side of [-1, 1]) {
        for (let i = 0; i < 14; i++) {
          const a = 0.15 + r() * 0.8;
          const b = r() * 0.32; // near leading edge
          const f = -0.01 - 0.15 * a - b * 0.04;
          const sd = 0.11 + 0.21 * a;
          out.push({ u: 0.28, f, s: side * sd, r: 0.0024 + r() * 0.003, tier: r() < 0.55 ? 1 : 0, flap: a });
        }
      }
    },
    finFlap: (t) => [0.02 * Math.sin(t * 0.9), 0],
  },
  squid: {
    width: (_c, u, L) => {
      return (
        L *
        pl(u, [
          [0, 0.005],
          [0.14, 0.032],
          [0.45, 0.048],
          [0.78, 0.044],
          [0.9, 0.036],
          [1, 0.044],
        ])
      );
    },
    parts: (c, out, { L, P, n, t, fin, inf }) => {
      // undulating diamond/heart-shaped mantle fins
      const uw = 0.01 * Math.sin(t * 2.1);
      out.push(
        ...both(
          P[1],
          angAt(P, 1),
          [
            [0.036, 0.006],
            [-0.012, 0.062],
            [-0.068 + uw, 0.125],
            [-0.118 + uw, 0.105],
            [-0.15, 0.032],
            [-0.135, 0.012],
          ],
          L,
          fin,
        ),
      );
      const root = P[n - 1];
      const back = angAt(P, n - 1) + Math.PI;
      const arms: Vec[][] = [];
      for (let k = 0; k < 8; k++) {
        const off = ((k - 3.5) / 3.5) * 0.42;
        const a = arm(root, back + off, L * (0.21 + 0.025 * Math.cos(k * 1.4)), 10, t, k * 0.9, 0.48);
        arms.push(a);
        out.push(body(a, (u) => L * 0.0125 * (1 - 0.86 * u), inf));
      }
      for (const s of [-1, 1]) {
        const a = arm(root, back + s * 0.12, L * 0.54, 16, t * 0.85, s * 2.1, 0.38, s * 0.25);
        arms.push(a);
        out.push(body(a, (u) => L * (u > 0.82 ? 0.0145 * Math.sin(((u - 0.82) / 0.18) * Math.PI) + 0.003 : 0.0058 * (1 - 0.42 * u)), inf));
      }
      if (inf === 0) c.arms = arms;
    },
    marks: (r, dot, line) => {
      // longitudinal chromatophore streaks + mottled spots along mantle
      for (const v of [-0.45, 0, 0.45])
        line(
          [
            [0.12, v],
            [0.5, v * 1.05],
            [0.88, v * 0.9],
          ],
          0.002,
          0,
        );
      for (let i = 0; i < 58; i++) {
        const u = 0.08 + r() * 0.88;
        const v = (r() * 2 - 1) * 0.82;
        dot(u, v, 0.0025 + r() * 0.0038, r() < 0.45 ? 1 : 0);
      }
    },
  },
  octopus: {
    width: (_c, u, L) => {
      // bulbous teardrop mantle tapering to a distinct neck & subtle eye-ridge bulge
      return (
        L *
        pl(u, [
          [0, 0.025],
          [0.15, 0.072],
          [0.4, 0.092],
          [0.68, 0.076],
          [0.82, 0.056],
          [0.92, 0.06],
          [1, 0.044],
        ])
      );
    },
    tip: 0.65,
    dorsalTip: 0.58,
    parts: (c, out, { L, P, n, t, inf }) => {
      // arms radiate cleanly from the neck (behind the bulbous mantle), never overlapping the head
      const root = P[n - 1];
      const neckAng = angAt(P, n - 1);
      const range = 1.45 + 3.6 * c.spread;
      const web: Vec[] = [];
      const arms: Vec[][] = [];
      const lenScale = [0.88, 1.0, 1.08, 1.04, 1.04, 1.08, 1.0, 0.88];
      for (let k = 0; k < 8; k++) {
        const sideFrac = k / 7 - 0.5;
        const base = neckAng + Math.PI + sideFrac * range;
        const tipCurl = (k % 2 === 0 ? 1 : -1) * (0.55 + 0.35 * c.spread) + sideFrac * 0.6;
        const a = arm(root, base, L * 0.46 * lenScale[k], 15, t * 0.9, k * 1.15, 0.72, tipCurl);
        arms.push(a);
        out.push(body(a, (u) => L * (0.03 * Math.pow(1 - u, 1.18) + 0.0018), inf));
      }
      // smooth scalloped interbrachial web connecting adjacent arm bases
      for (let k = 0; k < 8; k++) {
        const pA = arms[k][3];
        web.push(pA);
        if (k < 7) {
          const pB = arms[k + 1][3];
          const mx = (pA.x + pB.x) * 0.5;
          const my = (pA.y + pB.y) * 0.5;
          // pull midpoint slightly toward the neck root for an organic concave web
          web.push({ x: root.x + (mx - root.x) * 0.68, y: root.y + (my - root.y) * 0.68 });
        }
      }
      web.push({ x: root.x, y: root.y });
      out.push(web);
      if (inf === 0) c.arms = arms;
    },
    dorsalFins: (_c, { L, P, at }) => {
      // subtle raised twin eye-brow domes near the neck of the mantle
      const i1 = at(0.84);
      return both(
        P[i1],
        angAt(P, i1),
        [
          [0.016, 0.024],
          [0.004, 0.046],
          [-0.016, 0.044],
          [-0.018, 0.022],
        ],
        L,
        0,
      );
    },
    marks: (r, dot, line) => {
      // mottled chromatophore speckles & mantle skin texture + twin eye ridges near neck
      for (let i = 0; i < 48; i++) {
        const u = 0.08 + r() * 0.82;
        const v = (r() * 2 - 1) * 0.82;
        dot(u, v, 0.003 + r() * 0.005, r() < 0.45 ? 1 : 0);
      }
      // subtle eye-brow ridges near the neck (u ~ 0.82)
      for (const s of [-1, 1]) {
        dot(0.82, s * 0.62, 0.0085, 1);
        line(
          [
            [0.74, s * 0.42],
            [0.82, s * 0.72],
            [0.89, s * 0.58],
          ],
          0.003,
          0,
        );
      }
      line(
        [
          [0.14, 0],
          [0.5, 0],
          [0.8, 0],
        ],
        0.0028,
        0,
      );
    },
  },
  serpent: {
    width: (_c, u, L) => {
      return (
        L *
        pl(u, [
          [0, 0.006],
          [0.012, 0.017],
          [0.025, 0.02],
          [0.045, 0.012],
          [0.08, 0.016],
          [0.3, 0.022],
          [0.7, 0.016],
          [0.95, 0.005],
          [1, 0.002],
        ])
      );
    },
    parts: (_c, out, { L, P, n, w, fin }) => {
      // flowing swept-back lateral rib-fins along the sinuous spine
      for (let i = 5; i < n * 0.86; i += 3) {
        const ww = w(i / (n - 1)) / L;
        const sp = 0.012 + 0.005 * Math.sin(i * 0.9);
        out.push(
          ...both(
            P[i],
            angAt(P, i),
            [
              [0.006, ww * 0.75],
              [-0.005, ww + sp * 0.75],
              [-0.018, ww + sp],
              [-0.015, ww * 0.65],
            ],
            L,
            fin,
          ),
        );
      }
      // dragon-like swept head crest fins
      out.push(
        ...both(
          P[1],
          angAt(P, 1),
          [
            [0.004, 0.012],
            [-0.018, 0.032],
            [-0.048, 0.046],
            [-0.072, 0.044],
            [-0.042, 0.022],
            [-0.02, 0.014],
          ],
          L,
          fin,
        ),
      );
      // ribbon-like tapered tail fin
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.01, 0.004],
            [-0.015, 0.018],
            [-0.045, 0.012],
            [-0.068, 0],
            [-0.045, -0.012],
            [-0.015, -0.018],
            [0.01, -0.004],
          ],
          L,
          fin,
        ),
      );
    },
    marks: (r, dot, line) => {
      // subtle segmental bands along the sinuous body
      for (let i = 4; i < 60; i += 3) {
        const u = i / 63;
        line(
          [
            [u, -0.78],
            [u - 0.004, 0],
            [u, 0.78],
          ],
          0.0018,
          0,
        );
      }
      // dorsal crest line + lateral scale speckles
      line(
        [
          [0.03, 0],
          [0.25, 0],
          [0.55, 0],
          [0.85, 0],
        ],
        0.0018,
        0,
      );
      for (let i = 0; i < 64; i++) {
        const u = 0.04 + r() * 0.84;
        const v = (r() * 2 - 1) * 0.68;
        dot(u, v, 0.0011 + r() * 0.0012, r() < 0.45 ? 1 : 0);
      }
    },
  },
  plesio: {
    width: (_c, u, L) => {
      return (
        L *
        pl(u, [
          [0, 0.011],
          [0.022, 0.022],
          [0.05, 0.013],
          [0.36, 0.02],
          [0.45, 0.078],
          [0.58, 0.106],
          [0.72, 0.072],
          [0.86, 0.024],
          [1, 0.004],
        ])
      );
    },
    parts: (_c, out, { L, P, n, t, at, fin }) => {
      const f1 = 0.045 * Math.sin(t * 1.4);
      const f2 = 0.045 * Math.sin(t * 1.4 + 1.6);
      const i1 = at(0.48);
      const i2 = at(0.69);
      // sleek hydrofoil front flippers
      out.push(
        ...both(
          P[i1],
          angAt(P, i1),
          [
            [0.025, 0.06],
            [-0.005 + f1 * 0.4, 0.14],
            [-0.045 + f1 * 0.85, 0.22],
            [-0.09 + f1, 0.265],
            [-0.115 + f1, 0.24],
            [-0.08 + f1 * 0.45, 0.155],
            [-0.058, 0.068],
          ],
          L,
          fin,
        ),
      );
      // hydrofoil rear flippers
      out.push(
        ...both(
          P[i2],
          angAt(P, i2),
          [
            [0.02, 0.05],
            [-0.005 + f2 * 0.4, 0.115],
            [-0.04 + f2 * 0.85, 0.18],
            [-0.08 + f2, 0.215],
            [-0.098 + f2, 0.19],
            [-0.065 + f2 * 0.45, 0.12],
            [-0.045, 0.05],
          ],
          L,
          fin,
        ),
      );
      // a rounded head at the tip of the neck
      out.push(
        shape(
          P[0],
          angAt(P, 0),
          [
            [0.032, 0],
            [0.027, 0.011],
            [0.013, 0.024],
            [-0.008, 0.03],
            [-0.03, 0.026],
            [-0.048, 0.015],
            [-0.06, 0.009],
            [-0.06, -0.009],
            [-0.048, -0.015],
            [-0.03, -0.026],
            [-0.008, -0.03],
            [0.013, -0.024],
            [0.027, -0.011],
          ],
          L,
          fin,
        ),
      );
      // subtle diamond tail fluke
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.02, 0.004],
            [-0.015, 0.026],
            [-0.045, 0.008],
            [-0.058, 0],
            [-0.045, -0.008],
            [-0.015, -0.026],
            [0.02, -0.004],
          ],
          L,
          fin,
        ),
      );
    },
    marks: (r, dot, line) => {
      for (let i = 0; i < 64; i++) {
        const u = 0.4 + r() * 0.42;
        const v = (r() * 2 - 1) * 0.85;
        dot(u, v, 0.0024 + r() * 0.0036, r() < 0.48 ? 1 : 0);
      }
      for (let i = 0; i < 18; i++) dot(0.05 + r() * 0.34, (r() * 2 - 1) * 0.62, 0.0018 + r() * 0.002, 0);
      line(
        [
          [0.03, 0],
          [0.4, 0],
          [0.75, 0],
          [0.95, 0],
        ],
        0.0026,
        0,
      );
    },
    finDots: (r, out) => {
      // organic speckles across front and rear flippers
      for (const side of [-1, 1]) {
        for (let i = 0; i < 14; i++) {
          const a = 0.1 + r() * 0.85;
          const f = 0.01 - 0.08 * a + (r() - 0.5) * 0.035;
          const sd = 0.075 + 0.165 * a;
          out.push({ u: 0.48, f, s: side * sd, r: 0.0018 + r() * 0.0024, tier: a < 0.65 ? 1 : 0, flap: a });
        }
        for (let i = 0; i < 10; i++) {
          const a = 0.1 + r() * 0.85;
          const f = 0.005 - 0.065 * a + (r() - 0.5) * 0.03;
          const sd = 0.06 + 0.13 * a;
          out.push({ u: 0.69, f, s: side * sd, r: 0.0016 + r() * 0.002, tier: 0, flap: -a });
        }
      }
    },
    finFlap: (t) => [0.045 * Math.sin(t * 1.4), 0.045 * Math.sin(t * 1.4 + 1.6)],
  },
  school: {
    width: (_c, _u, L) => L * 0.3,
  },
  hammer: {
    width: (_c, u, L) => {
      return L * (u < 0.22 ? 0.032 + 0.052 * Math.sin(((u / 0.22) * Math.PI) / 2) : 0.084 * Math.pow(1 - (u - 0.22) / 0.78, 1.32) + 0.006);
    },
    parts: (_c, out, { L, P, n, at, fin }) => {
      // curved scalloped cephalofoil with subtle outer eye lobes
      out.push(
        shape(
          P[0],
          angAt(P, 0),
          [
            [0.048, 0],
            [0.044, -0.065],
            [0.026, -0.135],
            [0.012, -0.152],
            [-0.012, -0.142],
            [-0.006, -0.08],
            [-0.016, -0.038],
            [-0.016, 0.038],
            [-0.006, 0.08],
            [-0.012, 0.142],
            [0.012, 0.152],
            [0.026, 0.135],
            [0.044, 0.065],
          ],
          L,
          fin,
        ),
      );
      const i1 = at(0.29);
      out.push(
        ...both(
          P[i1],
          angAt(P, i1),
          [
            [0.022, 0.052],
            [-0.015, 0.125],
            [-0.078, 0.195],
            [-0.125, 0.21],
            [-0.13, 0.188],
            [-0.08, 0.122],
            [-0.066, 0.055],
          ],
          L,
          fin,
        ),
      );
      const i2 = at(0.64);
      out.push(
        ...both(
          P[i2],
          angAt(P, i2),
          [
            [0.004, 0.02],
            [-0.022, 0.056],
            [-0.055, 0.058],
            [-0.04, 0.018],
          ],
          L,
          fin,
        ),
      );
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.04, 0.012],
            [-0.02, 0.08],
            [-0.105, 0.165],
            [-0.112, 0.145],
            [-0.038, 0],
            [-0.078, -0.1],
            [-0.07, -0.112],
            [-0.012, -0.05],
            [0.04, -0.012],
          ],
          L,
          fin,
        ),
      );
    },
    dorsalFins: (_c, { L, P, at }) => {
      const i1 = at(0.4);
      const i2 = at(0.74);
      return [
        shape(
          P[i1],
          angAt(P, i1),
          [
            [0.058, 0],
            [0.004, 0.014],
            [-0.06, 0.011],
            [-0.078, 0],
            [-0.052, -0.01],
            [0.004, -0.012],
          ],
          L,
          0,
        ),
        shape(
          P[i2],
          angAt(P, i2),
          [
            [0.02, 0],
            [-0.006, 0.006],
            [-0.026, 0.003],
            [-0.018, -0.005],
          ],
          L,
          0,
        ),
      ];
    },
    marks: (r, dot, line) => {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const u = 0.16 + k * 0.016;
          line(
            [
              [u, s * 0.46],
              [u - 0.005, s * 0.7],
              [u - 0.01, s * 0.9],
            ],
            0.0028,
            1,
          );
        }
        line(
          [
            [0.18, s * 0.42],
            [0.46, s * 0.48],
            [0.78, s * 0.38],
          ],
          0.002,
          0,
        );
      }
      line(
        [
          [0.06, 0],
          [0.55, 0],
          [0.88, 0],
        ],
        0.0032,
        0,
      );
      for (let i = 0; i < 16; i++) dot(0.14 + r() * 0.65, (r() * 2 - 1) * 0.72, 0.0018 + r() * 0.002, 0);
    },
  },
  whaleshark: {
    width: (_c, u, L) => {
      return (
        L *
        pl(u, [
          [0, 0.088],
          [0.07, 0.112],
          [0.26, 0.115],
          [0.46, 0.09],
          [0.64, 0.058],
          [0.85, 0.024],
          [1, 0.012],
        ])
      );
    },
    tip: 0.28,
    dorsalTip: 0.24,
    parts: (_c, out, { L, P, n, t, at, fin }) => {
      const i1 = at(0.27);
      const fl = 0.015 * Math.sin(t * 0.8);
      // graceful sickle-curved pectoral fins
      out.push(
        ...both(
          P[i1],
          angAt(P, i1),
          [
            [0.03, 0.085],
            [-0.015 + fl * 0.35, 0.165],
            [-0.085 + fl * 0.85, 0.255],
            [-0.145 + fl, 0.285],
            [-0.16 + fl, 0.26],
            [-0.105 + fl * 0.4, 0.17],
            [-0.085, 0.085],
          ],
          L,
          fin,
        ),
      );
      // smooth pelvic fins
      const i2 = at(0.65);
      out.push(
        ...both(
          P[i2],
          angAt(P, i2),
          [
            [0.008, 0.042],
            [-0.025, 0.088],
            [-0.068, 0.092],
            [-0.072, 0.07],
            [-0.055, 0.036],
          ],
          L,
          fin,
        ),
      );
      // sweeping crescent caudal fin
      out.push(
        shape(
          P[n - 1],
          angAt(P, n - 1),
          [
            [0.04, 0.014],
            [-0.025, 0.095],
            [-0.115, 0.215],
            [-0.125, 0.19],
            [-0.048, 0.01],
            [-0.048, -0.01],
            [-0.105, -0.155],
            [-0.095, -0.172],
            [-0.02, -0.075],
            [0.04, -0.014],
          ],
          L,
          fin,
        ),
      );
    },
    dorsalFins: (_c, { L, P, at }) => {
      const i1 = at(0.49);
      const i2 = at(0.74);
      return [
        shape(
          P[i1],
          angAt(P, i1),
          [
            [0.048, 0],
            [0.008, 0.015],
            [-0.048, 0.012],
            [-0.062, 0.002],
            [-0.04, -0.012],
            [0.005, -0.012],
          ],
          L,
          0,
        ),
        shape(
          P[i2],
          angAt(P, i2),
          [
            [0.024, 0],
            [-0.005, 0.008],
            [-0.03, 0.005],
            [-0.022, -0.007],
          ],
          L,
          0,
        ),
      ];
    },
    marks: (r, dot, line) => {
      // faint transverse pale bands across the back (iconic whale-shark checkerboard)
      for (let k = 0; k < 11; k++) {
        const u = 0.14 + k * 0.056;
        const span = 0.78 - k * 0.018;
        line(
          [
            [u + 0.006, -span],
            [u, -span * 0.45],
            [u - 0.004, 0],
            [u, span * 0.45],
            [u + 0.006, span],
          ],
          0.0022,
          0,
        );
      }
      // 3 longitudinal dorsal ridges
      for (const v of [-0.54, 0, 0.54]) {
        line(
          [
            [0.11, v],
            [0.34, v * 1.04],
            [0.6, v * 1.02],
            [0.84, v * 0.85],
          ],
          0.0024,
          0,
        );
      }
      // structured organic rows of primary spots (brighter tier)
      for (let row = 0; row < 14; row++) {
        const u0 = 0.08 + row * 0.052;
        const cols = row < 9 ? 6 : 4;
        for (let c = 0; c < cols; c++) {
          if (r() < 0.15) continue;
          const v0 = ((c + 0.5) / cols) * 1.56 - 0.78;
          const u = u0 + (r() - 0.5) * 0.022;
          const v = v0 + (r() - 0.5) * 0.14;
          const fade = 1 - Math.max(0, u - 0.45) * 0.65;
          dot(u, v, (0.0028 + r() * 0.0032) * fade, Math.abs(v) < 0.65 && u < 0.68 ? 1 : 0);
        }
      }
      // fine organic speckles on the broad snout, shoulders, flanks, and tail (subtle tier)
      for (let i = 0; i < 48; i++) {
        dot(0.01 + r() * 0.14, (r() * 2 - 1) * 0.82, 0.0018 + r() * 0.0024, r() < 0.42 ? 1 : 0);
      }
      for (let i = 0; i < 72; i++) {
        const u = 0.14 + r() * 0.74;
        const v = (r() * 2 - 1) * 0.86;
        dot(u, v, (0.0016 + r() * 0.0024) * (1 - u * 0.35), 0);
      }
      // delicate gill slits on each side behind the head
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const u = 0.125 + k * 0.015;
          line(
            [
              [u, s * 0.64],
              [u - 0.004, s * 0.82],
              [u - 0.008, s * 0.94],
            ],
            0.0022,
            1,
          );
        }
      }
      // subtle wide mouth contour at the blunt snout
      line(
        [
          [0.012, -0.68],
          [0.002, 0],
          [0.012, 0.68],
        ],
        0.0028,
        0,
      );
    },
    finDots: (r, out) => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 30; i++) {
          const a = Math.pow(r(), 0.78);
          const b = r();
          const leadF = 0.02 - 0.125 * a;
          const trailF = -0.075 - 0.08 * a;
          const f = leadF + (trailF - leadF) * b * (1 - 0.35 * a);
          const sd = 0.1 + 0.165 * a + (r() - 0.5) * 0.014;
          const rad = (0.002 + r() * 0.0032) * (1 - 0.38 * a);
          const tier: 0 | 1 = a < 0.72 && r() < 0.52 ? 1 : 0;
          out.push({ u: 0.27, f, s: side * sd, r: rad, tier, flap: a });
        }
        for (let i = 0; i < 5; i++) {
          const a = r();
          out.push({
            u: 0.65,
            f: -0.01 - 0.055 * a + (r() - 0.5) * 0.015,
            s: side * (0.055 + 0.038 * a),
            r: 0.0018 + r() * 0.0018,
            tier: 0,
          });
        }
      }
    },
  },
};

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
  finDots: FinDot[];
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
    this.finDots = makeFinDots(def.id, this.id * 4219 + 37);
    if (def.id === 'school') {
      const r = seeded(this.id * 31 + 7);
      const n = Math.round(clamp(size * 6, 160, 460));
      const dir = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const rr = Math.pow(r(), 0.8) * 0.5; // denser toward the core
        this.fish.push({
          r: rr,
          a: r() * TAU,
          w: (dir * (0.5 + r() * 0.35)) / (0.25 + rr),
          l: clamp(size * 0.025, 0.8, 2.2) * (0.8 + r() * 0.4),
          ph: r() * TAU,
        });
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
      out.push(
        shape(
          { x, y },
          ang,
          [
            [0.5, 0],
            [0.05, 0.17],
            [-0.42, 0.06],
            [-0.55, 0.16],
            [-0.5, 0],
            [-0.55, -0.16],
            [-0.42, -0.06],
            [0.05, -0.17],
          ],
          f.l,
          inf > 0 ? inf * 0.6 : 0,
        ),
      );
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
    return ANATOMY[this.def.id].width(this, u, L);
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
    const tipScale = ANATOMY[this.def.id].tip ?? 0.9;
    out.push(body(P, w, inf, tipScale));
    const fin = inf > 0 ? inf : 0;

    ANATOMY[this.def.id].parts?.(this, out, { L, P, n, t, at, w, fin, inf });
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

  /** scaled trunk polygon for volumetric dorsal shading */
  dorsalBody(scale: number): Poly {
    const tipScale = ANATOMY[this.def.id].dorsalTip ?? 0.72;
    return body(this.pts, (u) => this.bodyW(u) * scale, 0, tipScale);
  }

  /** dorsal fin(s) rising closer to the water surface */
  dorsalFins(): Poly[] {
    const L = this.size;
    const P = this.pts;
    const n = P.length;
    const at = (u: number) => Math.round(u * (n - 1));
    return ANATOMY[this.def.id].dorsalFins?.(this, { L, P, n, at }) ?? [];
  }

  /** subset of upper-layer school fish catching silver/light glints as they turn */
  schoolGlintPolys(): Poly[] {
    const c = this.pts[0];
    const hd = angAt(this.pts, 0);
    const ch = Math.cos(hd);
    const sh = Math.sin(hd);
    const out: Poly[] = [];
    const R = this.size;
    for (let i = 0; i < this.fish.length; i += 5) {
      const f = this.fish[i];
      if (Math.sin(this.t * 2.2 + f.ph * 3) < 0.15) continue;
      const a = f.a + this.t * f.w;
      const r = f.r * R * (1 + 0.1 * Math.sin(this.t * 0.6 + f.ph));
      const lx = Math.cos(a) * r * 1.12;
      const ly = Math.sin(a) * r * 0.86;
      const x = c.x + ch * lx - sh * ly;
      const y = c.y + sh * lx + ch * ly;
      const ang = hd + a + (f.w > 0 ? Math.PI / 2 : -Math.PI / 2) + 0.25 * Math.sin(this.t * 3 + f.ph);
      out.push(
        shape(
          { x, y },
          ang,
          [
            [0.46, 0],
            [0.05, 0.14],
            [-0.42, 0.05],
            [-0.42, -0.05],
            [0.05, -0.14],
          ],
          f.l * 0.9,
          0,
        ),
      );
    }
    return out;
  }

  /** add the markings of the given tier to the current path; returns false if there is nothing to draw */
  traceMarks(g: CanvasRenderingContext2D, kind: 'dot' | 'line', tier: 0 | 1): boolean {
    const L = this.size;
    let any = false;
    g.beginPath();
    for (const m of this.marks) {
      if (m.kind !== kind || (m.tier ?? 1) !== tier) continue;
      any = true;
      if (kind === 'dot') {
        const p = this.bodyPoint(m.pts[0][0], m.pts[0][1]);
        const r = Math.max(m.r * L * 1.45, 0.12);
        g.moveTo(p.x + r, p.y);
        g.arc(p.x, p.y, r, 0, TAU);
      } else {
        // follow the body: subdivide long runs along the spine so a curving body
        // never lets the line cut a straight chord outside its silhouette
        const step = 0.6 / Math.max(1, this.pts.length - 1);
        m.pts.forEach(([u, v], i) => {
          if (i === 0) {
            const p = this.bodyPoint(u, v);
            g.moveTo(p.x, p.y);
            return;
          }
          const [u0, v0] = m.pts[i - 1];
          const k = Math.max(1, Math.ceil(Math.abs(u - u0) / step));
          for (let j = 1; j <= k; j++) {
            const f = j / k;
            const p = this.bodyPoint(u0 + (u - u0) * f, v0 + (v - v0) * f);
            g.lineTo(p.x, p.y);
          }
        });
      }
    }
    // fin-attached spots (batched in the same dot path -> zero extra draw calls)
    if (kind === 'dot' && this.finDots.length) {
      const P = this.pts;
      const n = P.length;
      const [flMain, flRear] = ANATOMY[this.def.id].finFlap?.(this.t) ?? [0.015 * Math.sin(this.t * 0.8), 0];
      let lastIdx = -1;
      let ox = 0,
        oy = 0,
        c = 1,
        s = 0;
      for (const fd of this.finDots) {
        if (fd.tier !== tier) continue;
        const idx = Math.round(fd.u * (n - 1));
        if (idx !== lastIdx) {
          lastIdx = idx;
          ox = P[idx].x;
          oy = P[idx].y;
          const ang = angAt(P, idx);
          c = Math.cos(ang);
          s = Math.sin(ang);
        }
        const fl = fd.flap ? (fd.flap < 0 ? flRear * -fd.flap : flMain * fd.flap) : 0;
        const fw = (fd.f + fl) * L;
        const sd = fd.s * L;
        const px = ox + c * fw - s * sd;
        const py = oy + s * fw + c * sd;
        const r = Math.max(fd.r * L * 1.45, 0.11);
        g.moveTo(px + r, py);
        g.arc(px, py, r, 0, TAU);
        any = true;
      }
    }
    if (kind === 'dot' && this.arms.length) {
      // double-row organic suckers along tentacles (octopus & squid)
      const isOct = this.def.id === 'octopus';
      if ((isOct && tier === 0) || (!isOct && tier === 1)) {
        const baseR = L * (isOct ? 0.0042 : 0.0032);
        for (const a of this.arms) {
          for (let j = 2; j < a.length - 1; j += 1) {
            const u = j / a.length;
            const r = Math.max(baseR * (1 - u * 0.78), 0.1);
            if (isOct && j < a.length - 3) {
              const ang = Math.atan2(a[j].y - a[j - 1].y, a[j].x - a[j - 1].x);
              const nx = -Math.sin(ang) * r * 1.15;
              const ny = Math.cos(ang) * r * 1.15;
              g.moveTo(a[j].x + nx + r, a[j].y + ny);
              g.arc(a[j].x + nx, a[j].y + ny, r, 0, TAU);
              g.moveTo(a[j].x - nx + r, a[j].y - ny);
              g.arc(a[j].x - nx, a[j].y - ny, r, 0, TAU);
            } else {
              g.moveTo(a[j].x + r, a[j].y);
              g.arc(a[j].x, a[j].y, r, 0, TAU);
            }
          }
        }
        any = true;
      }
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
  dorsal?: number; // top-down ambient highlight along the upper back (0..1)
  dorsalRgb?: string; // color of dorsal sheen
  depthFade?: boolean; // fade slightly from head/shoulders toward deep tail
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

/** head-to-tail linear fill so the tail softly recedes into deeper water */
function baseFill(
  g: CanvasRenderingContext2D,
  c: Creature,
  rgb: string,
  alpha: number,
  depthFade?: boolean,
  lw = 0,
): string | CanvasGradient {
  // small on screen (< ~90px long): a flat fill looks the same and skips building a gradient
  if (!depthFade || c.def.id === 'school' || c.pts.length < 4 || (lw > 0 && c.size / lw < 90)) return `rgba(${rgb},${alpha})`;
  const h = c.head;
  const tl = c.tail;
  const grad = g.createLinearGradient(h.x, h.y, tl.x, tl.y);
  grad.addColorStop(0, `rgba(${rgb},${alpha})`);
  grad.addColorStop(0.55, `rgba(${rgb},${alpha * 0.96})`);
  grad.addColorStop(1, `rgba(${rgb},${alpha * 0.68})`);
  return grad;
}

/** body + volume + markings, all at the given opacity multiplier */
function paintShadow(
  g: CanvasRenderingContext2D,
  c: Creature,
  s: ShadowStyle,
  shapeOf: (inf: number) => Poly[],
  custom: boolean,
  k: number,
) {
  if (c.def.id === 'school') {
    if (!custom && (s.dorsal ?? 0) > 0.004) {
      // deep churning core shadow + subtle silver/light glints on turning surface fish
      const ct = c.head;
      const R = c.size * 0.45;
      const rg = g.createRadialGradient(ct.x, ct.y, 0, ct.x, ct.y, R);
      rg.addColorStop(0, `rgba(2,10,20,${Math.min(1, s.alpha * 0.45 * k)})`);
      rg.addColorStop(1, 'rgba(2,10,20,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(ct.x, ct.y, R, 0, TAU);
      g.fill();
      if (s.marks > 0.004) {
        const glints = c.schoolGlintPolys();
        if (glints.length) {
          tracePolys(g, glints);
          const mrgb = s.markRgb ?? '170,205,222';
          g.fillStyle = `rgba(${mrgb},${Math.min(1, s.marks * 1.15 * k)})`;
          g.fill();
        }
      }
    }
    return;
  }
  if (custom) {
    // side-view / custom silhouette: keep dark inner core
    if (s.core > 0) {
      tracePolys(g, [shapeOf(-c.size * 0.02)[0]]);
      g.fillStyle = `rgba(0,0,0,${k * s.core * 0.6})`;
      g.fill();
    }
  } else if ((s.dorsal ?? 0) > 0.004) {
    // top-down volumetric relief: upper back & spine crest catch soft light from above
    const drgb = s.dorsalRgb ?? '24,68,94';
    const da = Math.min(1, (s.dorsal ?? 0) * k);
    const h = c.head;
    const tl = c.tail;
    const dGrad = g.createLinearGradient(h.x, h.y, tl.x, tl.y);
    dGrad.addColorStop(0, `rgba(${drgb},${da * 0.42})`);
    dGrad.addColorStop(0.65, `rgba(${drgb},${da * 0.34})`);
    dGrad.addColorStop(1, `rgba(${drgb},${da * 0.08})`);
    tracePolys(g, [c.dorsalBody(0.72)]);
    g.fillStyle = dGrad;
    g.fill();

    // narrower central dorsal crest
    const cGrad = g.createLinearGradient(h.x, h.y, tl.x, tl.y);
    cGrad.addColorStop(0, `rgba(${drgb},${da * 0.34})`);
    cGrad.addColorStop(0.6, `rgba(${drgb},${da * 0.24})`);
    cGrad.addColorStop(1, `rgba(${drgb},${da * 0.04})`);
    tracePolys(g, [c.dorsalBody(0.36)]);
    g.fillStyle = cGrad;
    g.fill();

    // dorsal fins rising closer to the surface
    const dfins = c.dorsalFins();
    if (dfins.length) {
      tracePolys(g, dfins);
      g.fillStyle = `rgba(2,10,20,${Math.min(1, da * 0.45)})`;
      g.fill();
      g.strokeStyle = `rgba(${drgb},${Math.min(1, da * 0.55)})`;
      g.lineWidth = Math.max(c.size * 0.0028, s.lw * 1.4);
      g.lineJoin = 'round';
      g.stroke();
    }
  } else if (s.core > 0) {
    tracePolys(g, [shapeOf(-c.size * 0.02)[0]]);
    g.fillStyle = `rgba(0,0,0,${k * s.core * 0.6})`;
    g.fill();
  }

  const mrgb = s.markRgb ?? '170,205,222';
  if (s.marks > 0.004 && !custom) {
    // tier 0: subtle bands / dorsal ridges / fine speckles
    if (c.traceMarks(g, 'line', 0)) {
      g.strokeStyle = `rgba(${mrgb},${Math.min(1, s.marks * 0.42 * k)})`;
      g.lineWidth = Math.max(c.size * 0.0026, s.lw * 1.1);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();
    }
    if (c.traceMarks(g, 'dot', 0)) {
      g.fillStyle = `rgba(${mrgb},${Math.min(1, s.marks * 0.52 * k)})`;
      g.fill();
    }
    // tier 1: primary spots & crisp anatomical lines
    if (c.traceMarks(g, 'dot', 1)) {
      g.fillStyle = `rgba(${mrgb},${Math.min(1, s.marks * k)})`;
      g.fill();
    }
    if (c.traceMarks(g, 'line', 1)) {
      g.strokeStyle = `rgba(${mrgb},${Math.min(1, s.marks * 0.78 * k)})`;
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
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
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
    o.lineWidth = s.lw * 2.0;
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
    g.fillStyle = baseFill(g, c, s.rgb, s.alpha, s.depthFade, s.lw);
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
    for (let i = 0; i < n; i++)
      c.pts[i].y = Math.sin((i / (n - 1)) * TAU * (def.id === 'serpent' ? 2 : 0.5)) * size * (def.id === 'serpent' ? 0.035 : 0.02);
  }
  return c;
}
