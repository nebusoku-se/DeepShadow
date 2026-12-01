import type { SpeciesId } from './creatures';

export interface DexEntry {
  count: number;
  max: number;
  min: number;
  shot: string | null; // best shot thumbnail (jpeg data URL)
  shotSize: number;
  first: string;
  last: string;
  maxUpdated: boolean; // last observation set a new max
}
interface SaveData {
  v: 1;
  dex: Partial<Record<SpeciesId, DexEntry>>;
  log: number;
}

const KEY = 'deepshadow.save.v1';

function load(): SaveData {
  try {
    const s = localStorage.getItem(KEY);
    if (s) {
      const d = JSON.parse(s);
      if (d && d.v === 1 && d.dex) return d as SaveData;
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { v: 1, dex: {}, log: 0 };
}

let data = load();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage full: drop thumbnails other than the newest and retry once
    try {
      const copy: SaveData = JSON.parse(JSON.stringify(data));
      for (const e of Object.values(copy.dex)) if (e) e.shot = null;
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch {
      /* give up silently */
    }
  }
}

export const getSave = () => data;
export const foundCount = () => Object.keys(data.dex).length;

export function resetSave() {
  data = { v: 1, dex: {}, log: 0 };
  persist();
}

export function record(id: SpeciesId, size: number, makeShot: () => string) {
  const prev = data.dex[id];
  const isNew = !prev;
  const isMax = !!prev && size > prev.max;
  const isMin = !!prev && size < prev.min;
  const now = new Date().toISOString();
  const e: DexEntry = prev ?? { count: 0, max: size, min: size, shot: null, shotSize: 0, first: now, last: now, maxUpdated: false };
  e.count++;
  e.max = Math.max(e.max, size);
  e.min = Math.min(e.min, size);
  e.last = now;
  e.maxUpdated = isMax;
  if (isNew || size >= e.shotSize) {
    e.shot = makeShot();
    e.shotSize = size;
  }
  data.dex[id] = e;
  data.log++;
  persist();
  return { entry: e, isNew, isMax, isMin, logNo: data.log };
}
