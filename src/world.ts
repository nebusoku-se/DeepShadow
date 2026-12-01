import { WORLD, CELL, TAU, clamp, wrap } from './util';

// ---------------------------------------------------------------------------
// Bathymetry: 4x4 control values at cell centers, periodic Catmull-Rom in
// log-depth space (always positive, seamless across the torus edges).
// ---------------------------------------------------------------------------
const GRID = [
  //  A     B     C     D
  [22, 34, 150, 200], // 1
  [38, 60, 220, 290], // 2
  [150, 200, 640, 520], // 3
  [720, 470, 820, 1150], // 4
];
const LG = GRID.map((r) => r.map((v) => Math.log(v)));
const gv = (i: number, j: number) => LG[((j % 4) + 4) % 4][((i % 4) + 4) % 4];
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

export function depthAt(x: number, y: number): number {
  x = wrap(x);
  y = wrap(y);
  const u = x / CELL - 0.5;
  const v = y / CELL - 0.5;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const r0 = cr(gv(i - 1, j - 1), gv(i, j - 1), gv(i + 1, j - 1), gv(i + 2, j - 1), fu);
  const r1 = cr(gv(i - 1, j), gv(i, j), gv(i + 1, j), gv(i + 2, j), fu);
  const r2 = cr(gv(i - 1, j + 1), gv(i, j + 1), gv(i + 1, j + 1), gv(i + 2, j + 1), fu);
  const r3 = cr(gv(i - 1, j + 2), gv(i, j + 2), gv(i + 1, j + 2), gv(i + 2, j + 2), fu);
  let l = cr(r0, r1, r2, r3, fv);
  const T = TAU / WORLD;
  l +=
    0.16 * Math.sin(3 * x * T + 1.6 * Math.sin(2 * y * T)) +
    0.12 * Math.sin(5 * y * T + 1.2 * Math.sin(4 * x * T + 1)) +
    0.06 * Math.sin(9 * x * T + 7 * y * T);
  return clamp(Math.exp(l), 12, 1400);
}

export const zoneOf = (d: number) => (d < 70 ? '浅瀬' : d < 450 ? '外洋' : '深海');

// colour ramp: light teal -> blue -> navy -> near-black indigo
const STOPS: [number, number, number, number][] = [
  [0, 96, 168, 178],
  [0.22, 66, 138, 158],
  [0.42, 42, 108, 138],
  [0.6, 29, 80, 112],
  [0.76, 19, 50, 78],
  [0.9, 11, 27, 46],
  [1, 5, 11, 22],
];
export const depthT = (d: number) => clamp(Math.log(d / 15) / Math.log(1150 / 15), 0, 1);
export function depthColor(d: number): [number, number, number] {
  const t = depthT(d);
  for (let k = 1; k < STOPS.length; k++) {
    if (t <= STOPS[k][0]) {
      const a = STOPS[k - 1];
      const b = STOPS[k];
      const f = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
    }
  }
  const z = STOPS[STOPS.length - 1];
  return [z[1], z[2], z[3]];
}

/** Low-res colour texture of the whole world (+1 texel padding for seamless wrap). */
export const TEXN = 200;
export function makeSeaTexture(): HTMLCanvasElement {
  const n = TEXN + 2;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  const s = WORLD / TEXN;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [r, gg, b] = depthColor(depthAt((i - 0.5) * s, (j - 0.5) * s));
      const k = (j * n + i) * 4;
      img.data[k] = r * 0.8;
      img.data[k + 1] = gg * 0.82;
      img.data[k + 2] = b * 0.86;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Banded nautical chart with contour lines. */
const BANDS = [25, 40, 60, 90, 130, 180, 250, 350, 500, 700, 950];
export function makeChart(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  const band = new Uint8Array(size * size);
  const s = WORLD / size;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const d = depthAt((i + 0.5) * s, (j + 0.5) * s);
      let b = 0;
      while (b < BANDS.length && d > BANDS[b]) b++;
      band[j * size + i] = b;
    }
  }
  const bandCol = BANDS.concat([1400]).map((hi, k) => {
    const lo = k === 0 ? 15 : BANDS[k - 1];
    return depthColor(Math.sqrt(lo * hi));
  });
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const b = band[j * size + i];
      let [r, gg, bb] = bandCol[b];
      const br = band[j * size + ((i + 1) % size)];
      const bd = band[((j + 1) % size) * size + i];
      if (br !== b || bd !== b) {
        const deep = Math.max(b, br, bd) >= 8;
        const lc = deep ? [6, 14, 26] : [160, 220, 232];
        const a = deep ? 0.6 : 0.45;
        r = r * (1 - a) + lc[0] * a;
        gg = gg * (1 - a) + lc[1] * a;
        bb = bb * (1 - a) + lc[2] * a;
      }
      const k = (j * size + i) * 4;
      img.data[k] = r;
      img.data[k + 1] = gg;
      img.data[k + 2] = bb;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------
export interface Landmark {
  key: 'pillars' | 'buoy' | 'vent' | 'wreck';
  x: number;
  y: number;
  name: string;
  area: string;
}
export const LM: Record<Landmark['key'], Landmark> = {
  pillars: { key: 'pillars', x: 375, y: 880, name: '三本の岩柱', area: 'B4' },
  buoy: { key: 'buoy', x: 640, y: 615, name: '古びた観測ブイ', area: 'C3' },
  vent: { key: 'vent', x: 880, y: 870, name: '海溝の裂け目', area: 'D4' },
  wreck: { key: 'wreck', x: 120, y: 880, name: '沈みかけの難破船', area: 'A4' },
};
export const LANDMARKS = Object.values(LM);

export const PILLAR_PTS = [0, 1, 2].map((k) => {
  const a = -Math.PI / 2 + (k * TAU) / 3;
  return { x: LM.pillars.x + Math.cos(a) * 16, y: LM.pillars.y + Math.sin(a) * 16, r: [3.6, 2.9, 3.3][k] };
});
export const BUOY_R = 2.3;
export const COLLIDERS = [...PILLAR_PTS, { x: LM.buoy.x, y: LM.buoy.y, r: BUOY_R }];
export const WRECK_ANGLE = 0.45;
