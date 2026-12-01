// ---- world constants (all world units are meters)
export const WORLD = 1000; // torus size (4x4 cells)
export const CELL = 250;
export const VIEW_M = 100; // meters visible along the shorter screen axis
export const TAU = Math.PI * 2;

export interface Vec {
  x: number;
  y: number;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const wrap = (v: number) => ((v % WORLD) + WORLD) % WORLD;
/** shortest signed delta on the torus */
export const wrapDelta = (d: number) => {
  const h = WORLD / 2;
  return ((((d + h) % WORLD) + WORLD) % WORLD) - h;
};
export const torusDist = (ax: number, ay: number, bx: number, by: number) =>
  Math.hypot(wrapDelta(bx - ax), wrapDelta(by - ay));

export const angleDiff = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export const areaOf = (x: number, y: number) =>
  'ABCD'[Math.floor(wrap(x) / CELL) % 4] + ((Math.floor(wrap(y) / CELL) % 4) + 1);

/** heading (0 = east, y down) -> compass label */
export const bearingOf = (a: number) => {
  const deg = (((a * 180) / Math.PI + 90) % 360 + 360) % 360;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
};

export function hash2(x: number, y: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

/** small seeded RNG for static decoration */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pad = (n: number, w: number) => String(n).padStart(w, '0');
