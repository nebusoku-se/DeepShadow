// Everything the game remembers between visits lives in ONE localStorage entry.
// Older builds used several separate keys; they are migrated on first load.
import type { SpeciesId, Crown } from './creatures';

export interface DexEntry {
  count: number;
  max: number;
  min: number;
  shot: string | null; // best shot thumbnail (jpeg data URL)
  shotSize: number;
  first: string;
  last: string;
  maxUpdated: boolean; // last observation set a new max
  crowns?: Partial<Record<Crown, number>>; // crown -> how many times earned
}
export type Flag = 'tutorial' | 'dexSeen' | 'intro'; // intro = the opening scene has been watched once
interface RareStat {
  n: number; // encounters so far
  seen: boolean; // a rare pattern has appeared
}
interface SaveData {
  v: 2;
  dex: Partial<Record<SpeciesId, DexEntry>>;
  log: number;
  flags: Partial<Record<Flag, boolean>>;
  rare: Partial<Record<SpeciesId, RareStat>>;
  sound: boolean; // a preference, kept across "reset records"
}

const KEY = 'deepshadow.save.v2';
const LEGACY = {
  save: 'deepshadow.save.v1',
  tutorial: 'deepshadow.tutorial.v1',
  dexSeen: 'deepshadow.dexSeen.v1',
  rare: 'deepshadow.rare.v1',
  sound: 'deepshadow.sound.v1',
};

const fresh = (): SaveData => ({ v: 2, dex: {}, log: 0, flags: {}, rare: {}, sound: true });

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** pull the old separate keys into one v2 record */
function migrate(): SaveData {
  const d = fresh();
  try {
    const old = JSON.parse(read(LEGACY.save) || 'null');
    if (old && old.v === 1 && old.dex) {
      d.dex = old.dex;
      d.log = old.log ?? 0;
    }
  } catch {
    /* ignore */
  }
  if (read(LEGACY.tutorial) === '1') d.flags.tutorial = true;
  if (read(LEGACY.dexSeen) === '1') d.flags.dexSeen = true;
  try {
    d.rare = JSON.parse(read(LEGACY.rare) || '{}') ?? {};
  } catch {
    /* ignore */
  }
  if (read(LEGACY.sound) === 'off') d.sound = false;
  return d;
}

let data: SaveData = fresh();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage full: drop the thumbnails and retry once
    try {
      const copy: SaveData = JSON.parse(JSON.stringify(data));
      for (const e of Object.values(copy.dex)) if (e) e.shot = null;
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch {
      /* give up silently */
    }
  }
}

function load() {
  try {
    const s = read(KEY);
    if (s) {
      const d = JSON.parse(s);
      if (d && d.v === 2 && d.dex) {
        data = { ...fresh(), ...d };
        return;
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  // first run of this version: migrate the old keys once, then remove them
  data = migrate();
  persist();
  try {
    for (const k of Object.values(LEGACY)) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}
load();

// ---- field guide / observation log
export const getSave = () => data;
export const foundCount = () => Object.keys(data.dex).length;

/** "reset records": field guide, log, rare guarantees and first-run flags. The sound preference stays. */
export function resetSave() {
  data = { ...fresh(), sound: data.sound };
  persist();
}

export function record(id: SpeciesId, size: number, crown: Crown | null, makeShot: () => string) {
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
  let newCrown = false;
  if (crown) {
    e.crowns = e.crowns ?? {};
    newCrown = !e.crowns[crown];
    e.crowns[crown] = (e.crowns[crown] ?? 0) + 1;
  }
  if (isNew || size >= e.shotSize) {
    e.shot = makeShot();
    e.shotSize = size;
  }
  data.dex[id] = e;
  data.log++;
  persist();
  return { entry: e, isNew, isMax, isMin, newCrown, logNo: data.log };
}

// ---- first-run flags
export const flag = (f: Flag) => !!data.flags[f];
export function setFlag(f: Flag) {
  if (data.flags[f]) return;
  data.flags[f] = true;
  persist();
}

// ---- rare-pattern guarantee bookkeeping
export const rareStat = (id: SpeciesId): RareStat => data.rare[id] ?? { n: 0, seen: false };
export function setRareStat(id: SpeciesId, s: RareStat) {
  data.rare[id] = s;
  persist();
}

// ---- sound preference
export const soundPref = () => data.sound;
export function setSoundPref(on: boolean) {
  if (data.sound === on) return;
  data.sound = on;
  persist();
}
