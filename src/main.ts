// fonts load asynchronously so their large @font-face CSS never blocks the first paint
void import('./fonts');
import './style.css';
import {
  WORLD,
  CELL,
  VIEW_M,
  TAU,
  clamp,
  rand,
  pick,
  wrap,
  wrapDelta,
  torusDist,
  angleDiff,
  areaOf,
  bearingOf,
  hash2,
  seeded,
  pad,
  type Vec,
} from './util';
import {
  depthAt,
  zoneOf,
  makeSeaTexture,
  makeChart,
  TEXN,
  LM,
  LANDMARKS,
  PILLAR_PTS,
  COLLIDERS,
  BUOY_R,
  WRECK_ANGLE,
  type Landmark,
} from './world';
import { SPECIES, Creature, specById, drawSilhouette, rollSize, crownOf, CROWN_LABEL, type SpeciesId, type Crown } from './creatures';
import { Sound } from './audio';
import { getSave, record, resetSave, foundCount } from './store';
import { buildCard, cardTimings, warmCardFonts, GAME_TAGLINE } from './card';
import { drawBoat } from './boat';
import { TitleScene } from './title';
import { Gulls, SmallFish, Drift } from './ambient';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ===========================================================================
// canvas
// ===========================================================================
const cv = $<HTMLCanvasElement>('sea');
const g = cv.getContext('2d', { alpha: false })!;
let W = 0,
  H = 0,
  DPR = 1,
  PPM = 4,
  BASE_PPM = 4;
let zoom = 1;
let zoomTarget = 1;
/** canvas resolution cap; lowered automatically on devices that can't keep up */
let dprCap = 2;
let slowAcc = 0;
let costEma = 0;
let vignette: HTMLCanvasElement | null = null;

const seaTex = makeSeaTexture();

/** soft radial blob baked once and stamped with drawImage (no per-frame gradients) */
function radialSprite(stops: [number, string][]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const rg = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) rg.addColorStop(o, col);
  x.fillStyle = rg;
  x.fillRect(0, 0, 64, 64);
  return c;
}
const GLOW_SPRITE = radialSprite([
  [0, 'rgba(150,235,255,0.34)'],
  [1, 'rgba(120,220,255,0)'],
]);
const BLOOD_SPRITE = radialSprite([
  [0, 'rgba(165,22,26,0.55)'],
  [0.7, 'rgba(130,14,20,0.33)'],
  [1, 'rgba(80,8,14,0)'],
]);
const chart = makeChart(480);

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, dprCap);
  W = window.innerWidth;
  H = window.innerHeight;
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  BASE_PPM = Math.min(W, H) / VIEW_M;
  PPM = BASE_PPM * zoom;
  vignette = document.createElement('canvas');
  vignette.width = Math.max(1, Math.round(W / 2));
  vignette.height = Math.max(1, Math.round(H / 2));
  const vg = vignette.getContext('2d')!;
  const r = Math.hypot(vignette.width, vignette.height) / 2;
  const grd = vg.createRadialGradient(vignette.width / 2, vignette.height / 2, r * 0.35, vignette.width / 2, vignette.height / 2, r);
  grd.addColorStop(0, 'rgba(2,8,16,0)');
  grd.addColorStop(1, 'rgba(2,8,16,0.6)');
  vg.fillStyle = grd;
  vg.fillRect(0, 0, vignette.width, vignette.height);
}
window.addEventListener('resize', resize);
resize();

const sound = new Sound();

// ===========================================================================
// state
// ===========================================================================
const MAX_SPEED = 28; // m/s -> one lap of the 1000m torus in ~36s
const TURN = 2.3;
const BOAT_R = 3.2;

const boat = { x: CELL * 1.45, y: CELL * 1.55, heading: -Math.PI / 4, speed: 0 };
let time = 0;
let started = false;
let modal: HTMLElement | null = null;
let light = false;

interface Wake {
  x: number;
  y: number;
  a: number;
  t: number;
  s: number;
}
const wake: Wake[] = [];
let wakeAcc = 0;

type PKind = 'bubble' | 'ripple' | 'bait' | 'blood' | 'drop';
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  kind: PKind;
  grp?: number;
}
const parts: Particle[] = [];
const sonars: { x: number; y: number; t: number }[] = [];
const MAX_EFFECTS = 5; // bait clouds / sonar rings alive at once
const ITEM_CD = 2.5; // seconds
const baitGroups: number[] = [];
let baitSeq = 0;

const creatures: Creature[] = [];
const gulls = new Gulls();

// ---- weather & sea events
let storm = 0; // eased 0..1
let stormOn = false;
let stormNext = rand(120, 240);
let stormEnd = 0;
const WHIRLS = [
  { x: 660, y: 130, off: 0, s: 0, inside: false },
  { x: 140, y: 590, off: 55, s: 0, inside: false },
];
const WHIRL_R = 55;
const whirlActive = (w: { off: number }) => (time + w.off) % 110 < 60;
const smallFish = new SmallFish();
const drift = new Drift();
const pending: { id: SpeciesId; at: number; x: number; y: number; trig: string }[] = [];
const cooldown: Partial<Record<SpeciesId, number>> = {};
// creatures that roam their home areas without any item (keeps early play busy)
const WANDER: { id: SpeciesId; areas: string[]; every: [number, number]; max: number }[] = [
  { id: 'ray', areas: ['A1', 'B1', 'A2', 'B2'], every: [3, 6], max: 2 },
  { id: 'school', areas: ['A2', 'B2', 'A3', 'B3'], every: [6, 12], max: 1 },
  { id: 'shark', areas: ['A3', 'B3'], every: [18, 30], max: 1 },
  { id: 'hammer', areas: ['C1', 'D1'], every: [7, 13], max: 1 },
  { id: 'whaleshark', areas: ['C4', 'D2', 'D3'], every: [7, 13], max: 1 },
];
const wanderT: Partial<Record<SpeciesId, number>> = {};
const RARE_P = 0.1;
const RARE_KEY = 'deepshadow.rare.v1';
const rareStats: Partial<Record<SpeciesId, { n: number; seen: boolean }>> = (() => {
  try {
    return JSON.parse(localStorage.getItem(RARE_KEY) || '{}');
  } catch {
    return {};
  }
})();
function saveRareStats() {
  try {
    localStorage.setItem(RARE_KEY, JSON.stringify(rareStats));
  } catch {
    /* ignore */
  }
}
/** the colossal whale currently passing, if any */
let giant: Creature | null = null;
let giantFx = 0; // eased 0..1 strength of the darkening
let giantRipple = 0;
/** opening scene: a colossal whale rises beneath the boat, moans, and sinks again */
let intro: Creature | null = null;
let introOff = false;
let introPhase: 'none' | 'wait' | 'bubbles' | 'whale' = 'none';
let introAt = 0;
let devRare = false;
const RARE_MSG: Record<SpeciesId, string> = {
  ray: '— 影が、いくつも連なっている —',
  shark: '— 海面に赤い染みが広がっている —',
  whale: '— 規格外の巨影が、真下を通る —',
  squid: '— 細長い影が、群れている —',
  octopus: '— 腕の先が、ぼんやりと光っている —',
  serpent: '— 深みで、何かが青白く光った —',
  plesio: '— 影が、二つ —',
  school: '— 海そのものが、黒く渦巻いている —',
  hammer: '— 異様な頭の影が、群れで泳いでいる —',
  whaleshark: '— 大きな影に、小さな影が寄り添う —',
};
let baitPos: Vec = { x: 0, y: 0 };
let wreckSoundAt = -99,
  wreckBaitAt = -99;
const lightAcc = { buoy: 0, vent: 0 };
let lastBait = -9,
  lastSonar = -9;
let lastArea = '';
const lmInside = new Set<string>();

// ===========================================================================
// helpers
// ===========================================================================
const dist = (x: number, y: number) => torusDist(boat.x, boat.y, x, y);
const near = (lm: Landmark, r: number) => dist(lm.x, lm.y) < r;
const fwd = (d: number, side = 0): Vec => ({
  x: boat.x + Math.cos(boat.heading) * d - Math.sin(boat.heading) * side,
  y: boat.y + Math.sin(boat.heading) * d + Math.cos(boat.heading) * side,
});
/** nearest unwrapped copy of a world point relative to the boat */
const rel = (x: number, y: number): Vec => ({ x: boat.x + wrapDelta(x - boat.x), y: boat.y + wrapDelta(y - boat.y) });

/** run fn after `sec` seconds of GAME time (pauses while a sheet/modal is open) */
const timers: { at: number; fn: () => void }[] = [];
function later(sec: number, fn: () => void) {
  timers.push({ at: time + sec, fn });
}
function runTimers() {
  for (let i = timers.length - 1; i >= 0; i--) {
    if (timers[i].at <= time) {
      const t = timers.splice(i, 1)[0];
      t.fn();
    }
  }
}

let toastTimer = 0;
function toast(msg: string, dur = 2.8) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), dur * 1000);
}

const MAX_PARTS = 900;
function addParticle(kind: PKind, x: number, y: number, max: number, r = 0, vx = 0, vy = 0) {
  parts.push({ x, y, vx, vy, life: 0, max, r, kind });
}
function bubbleBurst(x: number, y: number, n: number, spread: number) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const d = Math.sqrt(Math.random()) * spread;
    addParticle('bubble', x + Math.cos(a) * d, y + Math.sin(a) * d, rand(0.8, 2.2), rand(0.25, 0.9));
  }
}

// ===========================================================================
// encounters
// ===========================================================================
const busy = (id: SpeciesId) =>
  creatures.some((c) => c.def.id === id && !c.decor) || pending.some((p) => p.id === id) || (cooldown[id] ?? -1) > time;

function trigger(id: SpeciesId, x: number, y: number, trig: string, msg = '— 深部に大きな反応 —') {
  if (busy(id)) return false;
  pending.push({ id, at: time + 2.6, x, y, trig });
  cooldown[id] = time + 30;
  bubbleBurst(x, y, 26, 18);
  addParticle('ripple', x, y, 3.5, 2);
  sound.swell();
  toast(msg);
  return true;
}

function spawn(id: SpeciesId, px: number, py: number, trig: string) {
  const def = specById(id);
  // A: if a species' first three encounters brought no rare pattern, the third one is rare
  const rs = rareStats[id] ?? { n: 0, seen: false };
  const rare = devRare || Math.random() < RARE_P || (!rs.seen && rs.n >= 2 && trig !== 'debug');
  rareStats[id] = { n: rs.n + 1, seen: rs.seen || rare };
  saveRareStats();
  let size = rollSize(def);
  // B: whales answering in shallow water are the smaller ones
  if (id === 'whale' && !rare && depthAt(px, py) < 70) size = Math.round((def.min + (size - def.min) * 0.4) * 10) / 10;
  if (rare && id === 'whale') size = Math.round(rand(450, 750) * 10) / 10; // as big as the opening whale, or bigger
  if (rare && id === 'serpent') size = Math.round(rand(400, 750) * 10) / 10;
  if (rare && id === 'school') size = Math.round(size * 1.8 * 10) / 10;
  const p = rel(px, py);
  const side = Math.random() < 0.5 ? 1 : -1;
  let hx = p.x,
    hy = p.y,
    hd = rand(0, TAU);
  let c: Creature;
  /** roamers start out of view and pass close under the boat */
  const crossing = () => {
    const a = rand(0, TAU);
    const r0 = trig === 'debug' ? 20 : 115 + size * 0.5;
    hx = boat.x + Math.cos(a) * r0;
    hy = boat.y + Math.sin(a) * r0;
    hd = a + Math.PI + rand(-0.25, 0.25);
    c = new Creature(def, size, hx, hy, hd);
    c.riseT = 3;
    c.life = 60;
    return c;
  };
  switch (id) {
    case 'ray':
    case 'school':
    case 'hammer':
    case 'whaleshark': {
      c = crossing();
      break;
    }
    case 'shark': {
      if (rare) {
        // rises out of the middle of its own blood stain, in view of the boat
        const at = trig === '徘徊' ? fwd(rand(25, 40), rand(-25, 25)) : p;
        c = new Creature(def, size, at.x, at.y, rand(0, TAU));
        c.riseT = 5;
        c.life = 24;
        break;
      }
      if (trig === '徘徊') {
        c = crossing();
        break;
      }
      const a = rand(0, TAU);
      hx = p.x + Math.cos(a) * 85;
      hy = p.y + Math.sin(a) * 85;
      hd = a + Math.PI;
      c = new Creature(def, size, hx, hy, hd);
      c.target = { x: p.x, y: p.y };
      c.turnRate = 0.9;
      c.riseT = 6;
      c.life = 24;
      break;
    }
    case 'whale': {
      hd = boat.heading + (side * Math.PI) / 2 + rand(-0.3, 0.3);
      if (rare) {
        // the giant rises right beneath the boat and takes half a minute to pass
        hd = boat.heading + (side * Math.PI) / 2 + rand(-0.2, 0.2);
        // like the opening scene: the middle of the body lies right under the boat
        hx = boat.x + Math.cos(hd) * size * 0.4;
        hy = boat.y + Math.sin(hd) * size * 0.4;
        c = new Creature(def, size, hx, hy, hd);
        c.speed = 3;
        c.riseT = 8;
        c.life = 30;
        c.sinkT = 8;
        break;
      }
      const f = fwd(32);
      hx = f.x - Math.cos(hd) * size * 0.25;
      hy = f.y - Math.sin(hd) * size * 0.25;
      c = new Creature(def, size, hx, hy, hd);
      c.riseT = 6;
      c.life = 24;
      sound.call('whale');
      break;
    }
    case 'squid': {
      const f = fwd(62, rand(-15, 15));
      hx = f.x;
      hy = f.y;
      hd = Math.atan2(boat.y - hy, boat.x - hx) + rand(-0.3, 0.3);
      c = new Creature(def, size, hx, hy, hd);
      c.target = fwd(14);
      c.riseT = 4;
      c.life = 18;
      c.fleeAt = 12;
      break;
    }
    case 'octopus': {
      const f = fwd(14);
      hx = f.x;
      hy = f.y;
      c = new Creature(def, size, hx, hy, hd);
      c.riseT = 6;
      c.life = 22;
      break;
    }
    case 'serpent': {
      hd = boat.heading + (side * Math.PI) / 2 + rand(-0.4, 0.4);
      if (rare) {
        // colossal: swim the whole length in from far back so the body is fully undulating,
        // ending with its middle passing right beside the boat, then keep flowing past
        // slow, wide undulation scaled to the body: about 1.5 waves along its length
        const big = { ...def, wobAmp: 0.9, wobFreq: (14 * 0.9) / (size * 0.11) };
        c = new Creature(big, size, boat.x - Math.cos(hd) * size * 0.5, boat.y - Math.sin(hd) * size * 0.5, hd);
        c.speed = 14;
        c.preroll(size / c.speed);
        c.riseT = 6;
        c.life = 40;
        c.sinkT = 8;
        sound.call('deep');
        break;
      }
      hx = p.x + Math.cos(hd) * 12;
      hy = p.y + Math.sin(hd) * 12;
      c = new Creature(def, size, hx, hy, hd);
      c.riseT = 5;
      c.life = 26;
      c.sinkT = 6;
      sound.call('deep');
      break;
    }
    case 'plesio':
    default: {
      c = new Creature(def, size, hx, hy, hd);
      c.riseT = 6;
      c.life = 22;
      sound.call('eerie');
      break;
    }
  }
  c.trigger = trig;
  const pre = id === 'serpent' ? 3 : 1.5;
  c.preroll(pre);
  creatures.push(c);
  if (rare) applyRare(c);
  else if (id === 'ray' && trig === '徘徊' && Math.random() < 0.35) {
    const n = 1 + Math.floor(Math.random() * 3);
    const ch = Math.cos(c.heading);
    const sh = Math.sin(c.heading);
    for (let i = 0; i < n; i++) {
      const back = rand(0.8, 3) * size;
      const side = rand(-2, 2) * size;
      const k = new Creature(def, rollSize(def), c.head.x - ch * back - sh * side, c.head.y - sh * back + ch * side, c.heading);
      k.riseT = c.riseT + rand(0, 2);
      k.life = c.life;
      k.speed = c.speed;
      k.t = c.t + rand(0.5, 3);
      k.trigger = trig;
      k.preroll(1);
      creatures.push(k);
    }
  }
  return c;
}

/** rare appearance patterns: groups, giants, glow, a blood stain... */
function applyRare(c: Creature) {
  const def = c.def;
  const extra: Creature[] = [];
  const hd = c.heading;
  const ch = Math.cos(hd);
  const sh = Math.sin(hd);
  const add = (size: number, back: number, side: number) => {
    const h = c.head;
    const k = new Creature(def, size, h.x - ch * back - sh * side, h.y - sh * back + ch * side, hd);
    k.riseT = c.riseT + rand(0, 2.5);
    k.life = c.life + rand(-2, 4);
    k.sinkT = c.sinkT;
    k.speed = c.speed;
    k.turnRate = c.turnRate;
    k.fleeAt = c.fleeAt + rand(-1, 1);
    k.target = c.target ? { x: c.target.x - ch * back - sh * side, y: c.target.y - sh * back + ch * side } : null;
    k.t = c.t + rand(0.5, 3);
    k.trigger = c.trigger;
    k.preroll(1);
    extra.push(k);
  };
  switch (def.id) {
    case 'ray': {
      // a great flock filling the sea
      const n = 18 + Math.floor(Math.random() * 15);
      for (let i = 1; i < n; i++) add(rollSize(def), rand(0.4, 6.5) * c.size, rand(-3.4, 3.4) * c.size);
      break;
    }
    case 'squid': {
      const n = 6 + Math.floor(Math.random() * 5);
      for (let i = 1; i < n; i++) add(rollSize(def), rand(0.3, 3) * c.size * 0.5, rand(-1.6, 1.6) * c.size * 0.5);
      break;
    }
    case 'plesio':
      add(rollSize(def), c.size * 0.3, c.size * 0.55);
      break;
    case 'hammer': {
      const n = 8 + Math.floor(Math.random() * 7);
      for (let i = 1; i < n; i++) add(rollSize(def), rand(0.4, 4.5) * c.size, rand(-2.6, 2.6) * c.size);
      break;
    }
    case 'whaleshark':
      add(Math.round(c.size * rand(0.35, 0.5) * 10) / 10, c.size * 0.25, c.size * 0.42);
      break;
    case 'shark':
      // the stain spreads around the shark's body as it surfaces
      for (let i = 0; i < 9; i++) {
        const q = c.pts[Math.floor(Math.random() * c.pts.length)];
        addParticle('blood', q.x + rand(-4, 4), q.y + rand(-4, 4), rand(18, 28), rand(2.5, 4.5));
      }
      break;
    case 'serpent':
      c.glow = true;
      giant = c;
      later(9, () => giant === c && toast('— どこまでも、続いている —', 3));
      break;
    case 'octopus':
      c.glow = true;
      break;
    case 'whale':
      giant = c;
      sound.call('deep');
      later(3.2, () => sound.call('whale'));
      later(9, () => giant === c && toast('— 終わりが、見えない —', 3));
      break;
  }
  c.rare = true;
  for (const k of extra) {
    k.rare = true;
    creatures.push(k);
  }
  // something big just happened: rings spread across the surface, bubbles boil up
  const ctr = c.head;
  for (let i = 0; i < 7; i++) addParticle('ripple', ctr.x + rand(-4, 4), ctr.y + rand(-4, 4), 4 + i * 0.7, 2 + i * 3);
  bubbleBurst(ctr.x, ctr.y, 40, c.size * 0.8);
  for (const k of extra) if (Math.random() < 0.35) bubbleBurst(k.head.x, k.head.y, 6, k.size * 0.5);
  sound.swell();
  toast(RARE_MSG[def.id], 3.4);
}

function inCone(x: number, y: number, range = 62, half = 0.45) {
  const bow = fwd(5);
  const dx = wrapDelta(x - bow.x);
  const dy = wrapDelta(y - bow.y);
  const d = Math.hypot(dx, dy);
  return d < range && Math.abs(angleDiff(boat.heading, Math.atan2(dy, dx))) < half;
}

// ===========================================================================
// actions
// ===========================================================================
function toggleLight() {
  if (!started || modal) return;
  light = !light;
  sound.click(light);
  const b = $('lightBtn');
  b.setAttribute('aria-pressed', String(light));
}

function dropBait() {
  if (!started || modal || time - lastBait < ITEM_CD) return;
  lastBait = time;
  const s = fwd(-5);
  baitPos = { x: wrap(s.x), y: wrap(s.y) };
  const grp = ++baitSeq;
  baitGroups.push(grp);
  if (baitGroups.length > MAX_EFFECTS) {
    const old = baitGroups.shift();
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].grp === old) parts.splice(i, 1);
  }
  for (let i = 0; i < 46; i++) {
    const a = rand(0, TAU);
    const sp = rand(0.3, 2.2);
    addParticle('bait', s.x + rand(-1.5, 1.5), s.y + rand(-1.5, 1.5), rand(8, 13), rand(0.2, 0.45), Math.cos(a) * sp, Math.sin(a) * sp);
    parts[parts.length - 1].grp = grp;
  }
  for (let i = 0; i < 3; i++) addParticle('ripple', s.x + rand(-2, 2), s.y + rand(-2, 2), 3 + i, 1 + i);
  sound.splash();
  pulse('baitBtn');

  const area = areaOf(boat.x, boat.y);
  let reacted = false;
  for (const c of creatures) {
    if (c.def.id === 'shark' && dist(c.head.x, c.head.y) < 200) {
      c.target = rel(baitPos.x, baitPos.y);
      c.turnRate = 0.9;
      reacted = true;
    }
  }
  if (!reacted && (area === 'A3' || area === 'B3'))
    reacted = trigger('shark', baitPos.x, baitPos.y, '餌', '— 餌の匂いに、何かが近づいてくる —');
  if (near(LM.wreck, 95)) {
    wreckBaitAt = time;
    if (time - wreckSoundAt < 25)
      reacted = trigger('octopus', fwd(14).x, fwd(14).y, '音と餌', '— 難破船の奥で、大きな何かが蠢く —') || reacted;
    else if (!busy('octopus')) toast('…難破船の影の下で、何かが身じろぎした');
  }
  if (!reacted && !near(LM.wreck, 95)) toast('餌を撒いた', 1.6);
}

function emitSonar() {
  if (!started || modal || time - lastSonar < ITEM_CD) return;
  lastSonar = time;
  sonars.push({ x: boat.x, y: boat.y, t: 0 });
  if (sonars.length > MAX_EFFECTS) sonars.shift();
  sound.ping();
  pulse('sonarBtn');
  let reacted = false;
  const nearAny = LANDMARKS.some((l) => near(l, 120));
  if (near(LM.pillars, 55)) {
    reacted = trigger('plesio', LM.pillars.x, LM.pillars.y, '音', '— 岩柱の間で、音が奇妙に響いた —');
  } else if (near(LM.wreck, 95)) {
    wreckSoundAt = time;
    if (time - wreckBaitAt < 25) reacted = trigger('octopus', fwd(14).x, fwd(14).y, '音と餌', '— 難破船の奥で、大きな何かが蠢く —');
    else if (!busy('octopus')) {
      toast('…音が難破船に吸い込まれた。何かが聞いている');
      reacted = true;
    }
  } else if (!nearAny) {
    reacted = trigger('whale', boat.x, boat.y, '音', '— 低い響きが、返ってくる —');
  }
  if (!reacted) later(1.3, () => toast('SONAR ─ 反応なし', 1.6));
}

function pulse(id: string) {
  const el = $(id);
  el.classList.add('pulse');
  window.setTimeout(() => el.classList.remove('pulse'), 160);
}

// ===========================================================================
// update
// ===========================================================================
const keys = new Set<string>();
const stick = { id: -1, x: 0, y: 0, mag: 0 };

function update(dt: number) {
  time += dt;
  runTimers();

  // ---- steering
  let target: number;
  const kU = keys.has('w') || keys.has('arrowup');
  const kD = keys.has('s') || keys.has('arrowdown');
  const kL = keys.has('a') || keys.has('arrowleft');
  const kR = keys.has('d') || keys.has('arrowright');
  if (stick.mag > 0.1) {
    const want = Math.atan2(stick.y, stick.x);
    const d = angleDiff(boat.heading, want);
    boat.heading += clamp(d, -TURN * dt, TURN * dt);
    target = MAX_SPEED * stick.mag * clamp(Math.cos(d) * 0.75 + 0.35, 0.2, 1);
  } else {
    boat.heading += ((kR ? 1 : 0) - (kL ? 1 : 0)) * TURN * dt;
    target = kU ? MAX_SPEED : kD ? -5 : 0;
  }
  const rate = Math.abs(target) > Math.abs(boat.speed) ? 1.0 : 1.4;
  boat.speed += (target - boat.speed) * Math.min(1, rate * dt);
  boat.x += Math.cos(boat.heading) * boat.speed * dt;
  boat.y += Math.sin(boat.heading) * boat.speed * dt;

  // whirlpools: swept around the eddy and drawn gently toward its eye (never harmful)
  for (const w of WHIRLS) {
    w.s += ((whirlActive(w) ? 1 : 0) - w.s) * Math.min(1, dt * 0.4);
    const dx = wrapDelta(boat.x - w.x);
    const dy = wrapDelta(boat.y - w.y);
    const d = Math.hypot(dx, dy);
    if (d < WHIRL_R && w.s > 0.05 && d > 0.5) {
      const k = w.s * (1 - d / WHIRL_R);
      boat.x += ((-dy / d) * 7 - (dx / d) * 2.2) * k * dt;
      boat.y += ((dx / d) * 7 - (dy / d) * 2.2) * k * dt;
      boat.heading += 0.25 * k * dt;
      if (!w.inside && k > 0.15) {
        w.inside = true;
        toast('— 渦潮に流されている —', 2.4);
      }
    } else if (d > WHIRL_R + 15) w.inside = false;
  }

  // stress-free collision: slide around pillars / buoy
  for (const c of COLLIDERS) {
    const dx = wrapDelta(boat.x - c.x);
    const dy = wrapDelta(boat.y - c.y);
    const d = Math.hypot(dx, dy);
    const min = c.r + BOAT_R;
    if (d < min && d > 1e-3) {
      boat.x += (dx / d) * (min - d);
      boat.y += (dy / d) * (min - d);
    }
  }
  boat.x = wrap(boat.x);
  boat.y = wrap(boat.y);

  // ---- wake
  wakeAcc += dt;
  if (wakeAcc > 0.05) {
    wakeAcc = 0;
    if (Math.abs(boat.speed) > 1.2) {
      const s = fwd(-4.6);
      wake.push({ x: s.x, y: s.y, a: boat.heading, t: time, s: Math.abs(boat.speed) });
    }
  }
  while (wake.length && time - wake[0].t > 3.6) wake.shift();

  // ---- light-driven triggers
  if (light) {
    lightAcc.buoy = near(LM.buoy, 75) ? lightAcc.buoy + dt : 0;
    lightAcc.vent = near(LM.vent, 85) && (inCone(LM.vent.x, LM.vent.y, 75, 0.55) || near(LM.vent, 26)) ? lightAcc.vent + dt : 0;
    if (lightAcc.buoy > 1.6) {
      lightAcc.buoy = 0;
      const f = fwd(40);
      trigger('squid', f.x, f.y, 'ライト', '— 光の先に、細長い影が寄ってくる —');
    }
    if (lightAcc.vent > 1.6) {
      lightAcc.vent = 0;
      trigger('serpent', LM.vent.x, LM.vent.y, 'ライト', '— 裂け目の底で、何かが光に気づいた —');
    }
  } else {
    lightAcc.buoy = lightAcc.vent = 0;
  }

  // ---- pending emergences
  for (let i = pending.length - 1; i >= 0; i--) {
    const p = pending[i];
    if (Math.random() < dt * 14) bubbleBurst(p.x, p.y, 1, 16);
    if (time >= p.at) {
      pending.splice(i, 1);
      spawn(p.id, p.x, p.y, p.trig);
    }
  }

  gulls.update(dt, boat.x, boat.y);
  // storms come and go on their own
  if (!stormOn && time > stormNext) {
    stormOn = true;
    stormEnd = time + rand(40, 60);
    toast('— 空が暗くなってきた。雨だ —', 3);
  } else if (stormOn && time > stormEnd) {
    stormOn = false;
    stormNext = time + rand(150, 300);
    toast('— 雨が上がった —', 2.4);
  }
  storm += ((stormOn ? 1 : 0) - storm) * Math.min(1, dt * 0.25);
  sound.setRain(storm);
  if (storm > 0.05) {
    const n = Math.floor(storm * 40 * dt + Math.random());
    for (let i = 0; i < n; i++) addParticle('drop', boat.x + rand(-90, 90), boat.y + rand(-60, 60), rand(0.4, 0.7), 0.1);
  }
  smallFish.update(dt, boat.x, boat.y);
  drift.update(dt, boat, BOAT_R);

  // ---- roamers in their home areas
  const area = areaOf(boat.x, boat.y);
  introUpdate(dt);
  for (const w of WANDER) {
    if (introPhase !== 'none') break;
    if (!w.areas.includes(area)) continue;
    const n = creatures.reduce((k, c) => k + (c.def.id === w.id && c.trigger === '徘徊' ? 1 : 0), 0);
    if (n >= w.max || pending.some((p) => p.id === w.id)) continue;
    const left = (wanderT[w.id] ?? rand(w.every[0], w.every[1])) - dt;
    wanderT[w.id] = left;
    if (left <= 0) {
      spawn(w.id, boat.x, boat.y, '徘徊');
      wanderT[w.id] = rand(w.every[0], w.every[1]);
    }
  }

  // ---- creatures
  let rumble = 0;
  const crowd = Math.min(1, 6 / Math.max(1, creatures.length));
  for (let i = creatures.length - 1; i >= 0; i--) {
    const c = creatures[i];
    c.update(dt);
    const dh = dist(c.head.x, c.head.y);
    const dtl = dist(c.tail.x, c.tail.y);
    if (c.phase === 'dead' || (Math.min(dh, dtl) > 280 + c.size * 0.6 && c.age > 6)) {
      creatures.splice(i, 1);
      continue;
    }
    if (c.trigger === '徘徊' && c.phase === 'swim' && c.age > 12 && Math.min(dh, dtl) > 150 + c.size * 0.5) c.phase = 'sink';
    const v = c.vis;
    const prox = clamp(1 - Math.min(dh, dtl) / 160, 0, 1);
    rumble = Math.max(rumble, prox * v * (c.size / 60 + 0.3));
    // presence: faint bubbles + unnatural ripples above the body (thinned out when crowded)
    if (v > 0.1 && prox > 0 && Math.random() < crowd) {
      if (Math.random() < dt * 2.2 * v) {
        const q = c.pts[Math.floor(Math.random() * c.pts.length)];
        bubbleBurst(q.x, q.y, 1, c.size * 0.08);
      }
      if (Math.random() < dt * 0.6 * v) addParticle('ripple', c.head.x, c.head.y, rand(2.5, 4), 1.5);
    }
  }
  for (const p of pending) rumble = Math.max(rumble, 0.5 * clamp(1 - dist(p.x, p.y) / 150, 0, 1));

  // ---- landmark ambience
  const dv = dist(LM.vent.x, LM.vent.y);
  if (dv < 220 && Math.random() < dt * 9) {
    const a = rand(0, TAU);
    const d = Math.sqrt(Math.random()) * 15;
    addParticle('bubble', LM.vent.x + Math.cos(a) * d, LM.vent.y + Math.sin(a) * d, rand(0.8, 2), rand(0.3, 1.1));
  }
  if (near(LM.wreck, 200) && Math.random() < dt * 1.2) bubbleBurst(LM.wreck.x, LM.wreck.y, 1, 25);
  for (const l of LANDMARKS) {
    const d = dist(l.x, l.y);
    if (l.key !== 'buoy') rumble = Math.max(rumble, 0.14 * clamp(1 - d / 180, 0, 1));
    const inside = d < 70;
    if (inside && !lmInside.has(l.key)) {
      lmInside.add(l.key);
      toast(`${l.area} ─ ${l.name}`);
    } else if (!inside && d > 90) lmInside.delete(l.key);
  }
  // ---- the colossal whale: darkness closes in, the water heaves, the boat is pushed aside
  if (giant && (giant.phase === 'dead' || !creatures.includes(giant))) giant = null;
  let gk = 0;
  if (giant) {
    let dmin = Infinity;
    for (let i = 0; i < giant.pts.length; i += 2) dmin = Math.min(dmin, dist(giant.pts[i].x, giant.pts[i].y));
    gk = giant.vis * clamp(1.2 - dmin / (giant.size * 0.35), 0, 1);
    const push = giant.decor ? 0.35 : 1.8;
    boat.x = wrap(boat.x + Math.cos(giant.heading) * push * gk * dt);
    boat.y = wrap(boat.y + Math.sin(giant.heading) * push * gk * dt);
    giantRipple -= dt;
    if (giantRipple <= 0 && giant.vis > 0.3) {
      giantRipple = rand(0.25, 0.5);
      const q = giant.pts[Math.floor(Math.random() * giant.pts.length)];
      addParticle('ripple', q.x + rand(-6, 6), q.y + rand(-6, 6), rand(4, 6), rand(3, 8));
      if (Math.random() < 0.5) bubbleBurst(q.x, q.y, 5, giant.size * 0.08);
    }
    rumble = Math.max(rumble, gk * 0.9);
  }
  giantFx += (gk - giantFx) * Math.min(1, dt * 0.8);
  sound.setRumble(rumble);
  sound.setEngine(Math.abs(boat.speed) / MAX_SPEED);

  // ---- particles
  // in-place compaction keeps draw order and is O(n); the oldest are dropped past the cap
  const drop = Math.max(0, parts.length - MAX_PARTS);
  let alive = 0;
  for (let i = drop; i < parts.length; i++) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 0.6;
    p.vy *= 1 - dt * 0.6;
    parts[alive++] = p;
  }
  parts.length = alive;
  for (let i = sonars.length - 1; i >= 0; i--) {
    sonars[i].t += dt;
    if (sonars[i].t > 3.8) sonars.splice(i, 1);
  }

  // ---- area change
  if (area !== lastArea) {
    if (lastArea) {
      const d = Math.round(depthAt(boat.x, boat.y));
      if (!lmInside.size) toast(`${area} ─ ${zoneOf(d)}`, 1.8);
    }
    lastArea = area;
  }
}

// ===========================================================================
// render
// ===========================================================================
const rockShapes = PILLAR_PTS.map((p, k) => {
  const r = seeded(17 + k);
  return Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + r() * 0.3;
    const rr = p.r * (0.78 + r() * 0.35);
    return { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
  });
});
const ventShape = (() => {
  const r = seeded(99);
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    const rr = 1 + (r() - 0.5) * 0.45;
    return { x: Math.cos(a) * rr * 1.3, y: Math.sin(a) * rr * 0.85 };
  });
})();

function pathPoly(pts: Vec[], ox: number, oy: number, s = 1, rot = 0) {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  g.beginPath();
  pts.forEach((p, i) => {
    const x = ox + (p.x * c - p.y * sn) * s;
    const y = oy + (p.x * sn + p.y * c) * s;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  g.closePath();
}

function drawSea(cx: number, cy: number, hw: number, hh: number) {
  g.imageSmoothingEnabled = true;
  for (let kx = -1; kx <= 1; kx++) {
    for (let ky = -1; ky <= 1; ky++) {
      const ox = Math.floor(cx / WORLD) * WORLD + kx * WORLD;
      const oy = Math.floor(cy / WORLD) * WORLD + ky * WORLD;
      if (ox > cx + hw || ox + WORLD < cx - hw || oy > cy + hh || oy + WORLD < cy - hh) continue;
      g.drawImage(seaTex, 1, 1, TEXN, TEXN, ox, oy, WORLD, WORLD);
    }
  }
}

function drawUnderwater() {
  // trench rift + vent hole (D4)
  const v = rel(LM.vent.x, LM.vent.y);
  for (let k = 0; k < 3; k++) {
    g.fillStyle = `rgba(1,4,10,${0.16 + k * 0.05})`;
    g.beginPath();
    const w = 9 - k * 2.5;
    g.moveTo(v.x - Math.cos(0.6) * 120, v.y - Math.sin(0.6) * 120);
    g.quadraticCurveTo(v.x - Math.sin(0.6) * w * 3, v.y + Math.cos(0.6) * w * 3, v.x + Math.cos(0.6) * 120, v.y + Math.sin(0.6) * 120);
    g.quadraticCurveTo(v.x + Math.sin(0.6) * w * 3, v.y - Math.cos(0.6) * w * 3, v.x - Math.cos(0.6) * 120, v.y - Math.sin(0.6) * 120);
    g.fill();
  }
  for (let k = 0; k < 3; k++) {
    g.fillStyle = `rgba(0,3,8,${0.22 + k * 0.08})`;
    pathPoly(ventShape, v.x, v.y, 26 - k * 6, 0.6);
    g.fill();
  }
  const vg = g.createRadialGradient(v.x, v.y, 0, v.x, v.y, 14);
  vg.addColorStop(0, 'rgba(0,0,0,0.85)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = vg;
  g.beginPath();
  g.arc(v.x, v.y, 14, 0, TAU);
  g.fill();

  // sunken wreck (A4)
  const w = rel(LM.wreck.x, LM.wreck.y);
  const hullPts = [
    { x: 30, y: 0 },
    { x: 22, y: 6.5 },
    { x: -24, y: 6.5 },
    { x: -29, y: 4 },
    { x: -29, y: -4 },
    { x: -24, y: -6.5 },
    { x: 22, y: -6.5 },
  ];
  for (const [s, a] of [
    [1.18, 0.1],
    [1.08, 0.14],
    [1, 0.22],
  ]) {
    g.fillStyle = `rgba(3,9,16,${a})`;
    pathPoly(hullPts, w.x, w.y, s, WRECK_ANGLE);
    g.fill();
  }
  g.save();
  g.translate(w.x, w.y);
  g.rotate(WRECK_ANGLE);
  g.strokeStyle = 'rgba(3,9,16,0.28)';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(-26, 0);
  g.lineTo(26, 0);
  g.moveTo(8, -8);
  g.lineTo(2, 9);
  g.moveTo(-12, -9);
  g.lineTo(-10, 8);
  g.stroke();
  for (const hx of [-18, -4, 12]) g.strokeRect(hx, -3, 6, 6);
  g.restore();

  // pillar foundations (B4)
  const pc = rel(LM.pillars.x, LM.pillars.y);
  for (let k = 0; k < 3; k++) {
    g.fillStyle = 'rgba(2,8,16,0.13)';
    g.beginPath();
    g.arc(pc.x, pc.y, 38 - k * 9, 0, TAU);
    g.fill();
  }
  for (const p of PILLAR_PTS) {
    const q = rel(p.x, p.y);
    g.fillStyle = 'rgba(2,8,16,0.3)';
    g.beginPath();
    g.arc(q.x, q.y, p.r * 2.4, 0, TAU);
    g.fill();
  }
  // buoy mooring shadow
  const b = rel(LM.buoy.x, LM.buoy.y);
  g.fillStyle = 'rgba(2,8,16,0.25)';
  g.beginPath();
  g.arc(b.x + 0.8, b.y + 1.2, 5, 0, TAU);
  g.fill();
}

const LIGHT_RANGE = 64;
const LIGHT_HALF = 0.42;
function coneClip() {
  const bow = fwd(5);
  g.beginPath();
  g.moveTo(bow.x, bow.y);
  g.arc(bow.x, bow.y, LIGHT_RANGE, boat.heading - LIGHT_HALF, boat.heading + LIGHT_HALF);
  g.closePath();
  g.clip();
}

function drawCreature(c: Creature) {
  const v = c.vis;
  if (v < 0.01) return;
  const h = c.head;
  const sx = wrapDelta(h.x - boat.x) - (h.x - boat.x);
  const sy = wrapDelta(h.y - boat.y) - (h.y - boat.y);
  // off-screen: skip entirely
  const reach = c.size * (c.def.id === 'octopus' ? 0.85 : 1.05);
  const hx = h.x + sx - boat.x;
  const hy = h.y + sy - boat.y;
  const hw = W / 2 / PPM;
  const hh = H / 2 / PPM;
  if (Math.abs(hx) > hw + reach || Math.abs(hy) > hh + reach) return;
  // deeper water -> fainter shadow
  const d = depthAt(h.x, h.y);
  const df = clamp(1.15 - Math.log10(Math.max(d, 20) / 20) * 0.28, 0.62, 1);
  const lw = 1 / PPM;
  // level of detail: tiny on screen -> no markings / volume
  const px = c.size * PPM;
  const detail = px > 90;
  g.save();
  g.translate(sx, sy);
  drawSilhouette(g, c, {
    rgb: '4,15,28',
    alpha: v * 0.82 * df,
    soft: 0,
    core: 0,
    dorsal: px > 50 ? 0.55 * v * df : 0,
    dorsalRgb: '24,68,94',
    depthFade: true,
    marks: detail ? 0.16 * v * df : 0,
    markRgb: '155,205,222',
    rim: 0,
    lw,
  });
  g.restore();
  // rare: bioluminescent spots along the body / arms
  if (c.glow && v > 0.1) {
    g.save();
    g.translate(sx, sy);
    g.globalCompositeOperation = 'lighter';
    const pts: Vec[] = [];
    if (c.def.id === 'octopus') for (const a of c.arms) for (let j = 4; j < a.length; j += 2) pts.push(a[j]);
    else for (let i = 2; i < 60; i += 2) for (const s of [-0.55, 0.55]) pts.push(c.bodyPoint(i / 63, s));
    const r = Math.max(0.9, c.size * 0.006);
    pts.forEach((pt, i) => {
      g.globalAlpha = Math.min(1, (v * (0.18 + 0.16 * Math.sin(time * 2.2 + i * 0.7))) / 0.34);
      g.drawImage(GLOW_SPRITE, pt.x - r, pt.y - r, r * 2, r * 2);
    });
    g.globalAlpha = 1;
    g.restore();
  }
  // under the searchlight the body, fins and markings come out warmly
  const bow = fwd(5);
  if (light && v > 0.15 && Math.hypot(hx + boat.x - bow.x, hy + boat.y - bow.y) < LIGHT_RANGE + reach) {
    g.save();
    coneClip();
    g.translate(sx, sy);
    drawSilhouette(g, c, {
      rgb: '14,34,48',
      alpha: v * 0.55,
      soft: 0,
      core: 0,
      dorsal: 0.65 * v,
      dorsalRgb: '82,116,118',
      depthFade: true,
      marks: 0.34 * v,
      markRgb: '238,226,196',
      rim: 0,
      lw,
    });
    g.restore();
  }
}

/** quantised alpha buckets so many small marks share a single path / draw call */
const BUCKETS = 5;
function drawWaves(cx: number, cy: number, hw: number, hh: number) {
  const C = 12.5;
  const N = WORLD / C;
  const drift = (time * 0.9) % WORLD;
  const x0 = Math.floor((cx - hw - drift) / C) - 1;
  const x1 = Math.ceil((cx + hw - drift) / C) + 1;
  const y0 = Math.floor((cy - hh) / C) - 1;
  const y1 = Math.ceil((cy + hh) / C) + 1;
  const amp = 0.35 + storm * 0.5;
  const spd = 1.5 + storm * 2;
  const paths: Path2D[] = Array.from({ length: BUCKETS }, () => new Path2D());
  for (let i = x0; i <= x1; i++) {
    for (let j = y0; j <= y1; j++) {
      const hi = ((i % N) + N) % N;
      const hj = ((j % N) + N) % N;
      const h = hash2(hi, hj);
      if (h > 0.4) continue;
      const x = i * C + hash2(hi + 101, hj) * C + drift;
      const y = j * C + hash2(hi, hj + 57) * C;
      const len = 3 + h * 14;
      const flick = 0.5 + 0.5 * Math.sin(time * 0.7 + h * 40);
      const path = paths[Math.min(BUCKETS - 1, Math.floor(flick * BUCKETS))];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const px = x + (u - 0.5) * len;
        const py = y + Math.sin(u * TAU * 1.2 + time * spd + h * 9) * amp * Math.sin(u * Math.PI);
        if (k) path.lineTo(px, py);
        else path.moveTo(px, py);
      }
    }
  }
  g.lineWidth = 0.16;
  g.lineCap = 'round';
  g.strokeStyle = '#d4eef6';
  for (let k = 0; k < BUCKETS; k++) {
    g.globalAlpha = (0.04 + 0.09 * ((k + 0.5) / BUCKETS)) * (1 + storm * 1.6);
    g.stroke(paths[k]);
  }
  // drifting plankton specks
  const M = 110;
  const P = WORLD / M;
  const px0 = Math.floor((cx - hw) / P) - 1;
  const px1 = Math.ceil((cx + hw) / P) + 1;
  const py0 = Math.floor((cy - hh) / P) - 1;
  const py1 = Math.ceil((cy + hh) / P) + 1;
  const specks: Path2D[] = Array.from({ length: BUCKETS }, () => new Path2D());
  for (let i = px0; i <= px1; i++) {
    for (let j = py0; j <= py1; j++) {
      const hi = ((i % M) + M) % M;
      const hj = ((j % M) + M) % M;
      const h = hash2(hi + 7, hj + 3);
      if (h > 0.55) continue;
      const x = i * P + hash2(hi, hj + 11) * P + Math.sin(time * 0.3 + h * 30) * 0.8;
      const y = j * P + hash2(hi + 13, hj) * P + Math.cos(time * 0.25 + h * 20) * 0.8;
      const sz = 0.12 + h * 0.18;
      specks[Math.min(BUCKETS - 1, Math.floor((h / 0.55) * BUCKETS))].rect(x, y, sz, sz);
    }
  }
  g.fillStyle = '#bfe4ee';
  for (let k = 0; k < BUCKETS; k++) {
    g.globalAlpha = 0.08 + 0.14 * 0.55 * ((k + 0.5) / BUCKETS);
    g.fill(specks[k]);
  }
  g.globalAlpha = 1;
}
function drawWhirls() {
  for (const w of WHIRLS) {
    if (w.s < 0.02) continue;
    const q = rel(w.x, w.y);
    if (Math.abs(q.x - boat.x) > 200 / zoom + WHIRL_R || Math.abs(q.y - boat.y) > 200 / zoom + WHIRL_R) continue;
    const s = w.s;
    const R = WHIRL_R;
    // churned water around a sunken bowl
    const bowl = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
    bowl.addColorStop(0, `rgba(0,5,12,${0.9 * s})`);
    bowl.addColorStop(0.18, `rgba(2,12,24,${0.62 * s})`);
    bowl.addColorStop(0.34, `rgba(40,95,115,${0.12 * s})`);
    bowl.addColorStop(0.65, `rgba(150,205,215,${0.16 * s})`);
    bowl.addColorStop(1, 'rgba(150,205,215,0)');
    g.fillStyle = bowl;
    g.beginPath();
    g.arc(q.x, q.y, R, 0, TAU);
    g.fill();

    g.lineCap = 'round';
    // three broad, soft spiral arms (filled ribbons, wider outside)
    const spin = time * 0.55;
    for (let arm = 0; arm < 3; arm++) {
      const base = (arm / 3) * TAU - spin;
      const outer: Vec[] = [];
      const inner: Vec[] = [];
      for (let k = 0; k <= 26; k++) {
        const r = 6 + (k / 26) * (R - 8);
        const a = base + Math.log(r / 6) * 1.9;
        const wdt = 0.6 + (r / R) * 5.5;
        outer.push({ x: q.x + Math.cos(a) * (r + wdt), y: q.y + Math.sin(a) * (r + wdt) });
        inner.push({ x: q.x + Math.cos(a + 0.12) * r, y: q.y + Math.sin(a + 0.12) * r });
      }
      g.beginPath();
      outer.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      for (let i = inner.length - 1; i >= 0; i--) g.lineTo(inner[i].x, inner[i].y);
      g.closePath();
      g.fillStyle = `rgba(205,236,242,${0.24 * s})`;
      g.fill();
    }
    // foam streaks that spiral inward, faster near the eye
    for (let i = 0; i < 170; i++) {
      const h1 = hash2(i, 91);
      const h2 = hash2(i, 37);
      const life = (time * 0.09 + h1) % 1; // 0 = outer edge, 1 = swallowed
      const r = R * 0.95 - life * (R * 0.95 - 5);
      const a = h2 * TAU - time * (9 / (r + 4)) - Math.log(r / 5) * 1.9;
      const len = Math.min(1.1, (2 + r * 0.12) / r);
      const fade = Math.sin(life * Math.PI) * s;
      g.strokeStyle = `rgba(236,248,252,${0.75 * fade})`;
      g.lineWidth = 0.25 + 0.6 * (1 - life);
      // a short piece of spiral: the radius shrinks along the streak
      g.beginPath();
      for (let j = 0; j <= 5; j++) {
        const f = j / 5;
        const rr = r * (1 - 0.22 * f);
        const aa = a + len * f;
        const px = q.x + Math.cos(aa) * rr;
        const py = q.y + Math.sin(aa) * rr;
        if (j) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.stroke();
    }
    // bright lip around the funnel
    g.strokeStyle = `rgba(235,248,252,${0.55 * s})`;
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(q.x, q.y, 5.5 + Math.sin(time * 2.2) * 0.4, 0, TAU);
    g.stroke();
    g.strokeStyle = `rgba(235,248,252,${0.25 * s})`;
    g.lineWidth = 0.4;
    g.beginPath();
    g.arc(q.x, q.y, 9 + Math.sin(time * 1.7 + 1) * 0.6, 0, TAU);
    g.stroke();
  }
}

/** rain streaks and a darker sky, in screen space */
function drawStorm() {
  if (storm < 0.02) return;
  g.fillStyle = `rgba(8,14,22,${0.3 * storm})`;
  g.fillRect(0, 0, W, H);
  const n = Math.floor(220 * storm);
  g.strokeStyle = `rgba(205,222,235,${0.28 * storm})`;
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const hx = hash2(i, 7);
    const hy = hash2(i, 13);
    const len = 14 + hash2(i, 29) * 16;
    const sp = 700 + hash2(i, 3) * 500;
    const y = ((hy * (H + 60) + time * sp) % (H + 60)) - 30;
    const x = ((((hx * (W + 80) - time * sp * 0.32) % (W + 80)) + W + 80) % (W + 80)) - 40;
    g.moveTo(x, y);
    g.lineTo(x - len * 0.32, y + len);
  }
  g.stroke();
}

function drawParticles() {
  g.lineCap = 'round';
  for (const p of parts) {
    const q = rel(p.x, p.y);
    const u = p.life / p.max;
    if (p.kind === 'bubble') {
      const r = p.r * (0.4 + u * 0.8);
      g.strokeStyle = `rgba(215,242,250,${(1 - u) * 0.6})`;
      g.lineWidth = 0.1;
      g.beginPath();
      g.arc(q.x, q.y, r, 0, TAU);
      g.stroke();
      if (u > 0.85) {
        g.strokeStyle = `rgba(215,242,250,${(1 - u) * 1.4})`;
        g.beginPath();
        g.arc(q.x, q.y, r * 1.8, 0, TAU);
        g.stroke();
      }
    } else if (p.kind === 'ripple') {
      g.strokeStyle = `rgba(200,235,245,${(1 - u) * 0.32})`;
      g.lineWidth = 0.22;
      for (let k = 0; k < 2; k++) {
        const r = p.r + u * (12 + k * 5);
        g.beginPath();
        g.ellipse(q.x, q.y, r, r * 0.92, 0.3, 0, TAU);
        g.stroke();
      }
    } else if (p.kind === 'drop') {
      g.strokeStyle = `rgba(220,240,248,${(1 - u) * 0.5})`;
      g.lineWidth = 0.08;
      g.beginPath();
      g.arc(q.x, q.y, 0.15 + u * 1.1, 0, TAU);
      g.stroke();
    } else if (p.kind === 'blood') {
      const r = p.r * (1 + u * 3);
      g.globalAlpha = Math.min(1, u * 8) * (1 - u);
      g.drawImage(BLOOD_SPRITE, q.x - r, q.y - r, r * 2, r * 2);
      g.globalAlpha = 1;
    } else if (p.kind === 'bait') {
      g.fillStyle = `rgba(236,214,160,${(1 - u) * 0.85})`;
      g.fillRect(q.x - p.r / 2, q.y - p.r / 2, p.r, p.r);
    }
  }
}

function drawWake() {
  if (wake.length < 2) return;
  g.lineCap = 'round';
  const layers: [number, number, number, number][] = [
    // lateral base, spread/s, alpha, width
    [1.4, 1.1, 0.5, 0.45],
    [2.2, 5, 0.12, 0.3],
  ];
  const AGE_BUCKETS = 6;
  const LIFE = 3.6;
  for (const [base, spread, alpha, lw] of layers) {
    const paths: Path2D[] = Array.from({ length: AGE_BUCKETS }, () => new Path2D());
    const fades = new Array(AGE_BUCKETS).fill(0);
    for (const side of [-1, 1]) {
      for (let i = 1; i < wake.length; i++) {
        const a = wake[i - 1];
        const b = wake[i];
        const age = time - b.t;
        const fade = Math.pow(1 - age / LIFE, 1.6) * Math.min(1, b.s / 8);
        if (fade <= 0.01) continue;
        const la = side * (base + (time - a.t) * spread) + Math.sin(a.t * 9) * 0.12;
        const lb = side * (base + age * spread) + Math.sin(b.t * 9) * 0.12;
        const pa = rel(a.x - Math.sin(a.a) * la, a.y + Math.cos(a.a) * la);
        const pb = rel(b.x - Math.sin(b.a) * lb, b.y + Math.cos(b.a) * lb);
        if (Math.abs(pa.x - pb.x) > 20 || Math.abs(pa.y - pb.y) > 20) continue;
        const k = Math.min(AGE_BUCKETS - 1, Math.floor((age / LIFE) * AGE_BUCKETS));
        paths[k].moveTo(pa.x, pa.y);
        paths[k].lineTo(pb.x, pb.y);
        fades[k] = Math.max(fades[k], fade);
      }
    }
    for (let k = 0; k < AGE_BUCKETS; k++) {
      if (fades[k] <= 0) continue;
      const age = ((k + 0.5) / AGE_BUCKETS) * LIFE;
      g.strokeStyle = `rgba(235,248,252,${alpha * fades[k]})`;
      g.lineWidth = lw + age * 0.25;
      g.stroke(paths[k]);
    }
  }
}

function drawSurfaceLandmarks() {
  // pillars
  PILLAR_PTS.forEach((p, k) => {
    const q = rel(p.x, p.y);
    g.strokeStyle = `rgba(225,245,250,${0.22 + 0.1 * Math.sin(time * 1.8 + k)})`;
    g.lineWidth = 0.35;
    g.beginPath();
    g.arc(q.x, q.y, p.r + 0.9 + 0.35 * Math.sin(time * 2 + k * 2), 0, TAU);
    g.stroke();
    g.fillStyle = '#44535b';
    pathPoly(rockShapes[k], q.x, q.y);
    g.fill();
    g.fillStyle = '#5d6e76';
    pathPoly(rockShapes[k], q.x - 0.4, q.y - 0.5, 0.62);
    g.fill();
    g.strokeStyle = 'rgba(160,185,195,0.6)';
    g.lineWidth = 0.18;
    pathPoly(rockShapes[k], q.x, q.y);
    g.stroke();
  });

  // buoy
  const b = rel(LM.buoy.x, LM.buoy.y);
  const bob = Math.sin(time * 1.6) * 0.15;
  g.strokeStyle = `rgba(225,245,250,${0.25 + 0.1 * Math.sin(time * 2)})`;
  g.lineWidth = 0.3;
  g.beginPath();
  g.arc(b.x, b.y, BUOY_R + 1 + 0.3 * Math.sin(time * 2.4), 0, TAU);
  g.stroke();
  g.fillStyle = '#6b767b';
  g.beginPath();
  g.arc(b.x, b.y + bob, BUOY_R, 0, TAU);
  g.fill();
  g.fillStyle = '#b6ab92';
  g.beginPath();
  g.arc(b.x, b.y + bob, BUOY_R * 0.72, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(70,60,45,0.6)';
  g.lineWidth = 0.12;
  g.beginPath();
  g.moveTo(b.x - BUOY_R * 0.7, b.y + bob);
  g.lineTo(b.x + BUOY_R * 0.7, b.y + bob);
  g.moveTo(b.x, b.y + bob - BUOY_R * 0.7);
  g.lineTo(b.x, b.y + bob + BUOY_R * 0.7);
  g.stroke();
  const on = time % 2.2 < 0.55;
  g.fillStyle = on ? '#ff4d3a' : '#5a1e18';
  g.beginPath();
  g.arc(b.x, b.y + bob, 0.55, 0, TAU);
  g.fill();
  if (on) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const rg = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, 12);
    rg.addColorStop(0, 'rgba(255,70,50,0.45)');
    rg.addColorStop(1, 'rgba(255,70,50,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(b.x, b.y, 12, 0, TAU);
    g.fill();
    g.restore();
  }

  // wreck bow breaking the surface
  const w = rel(LM.wreck.x, LM.wreck.y);
  g.save();
  g.translate(w.x, w.y);
  g.rotate(WRECK_ANGLE);
  g.strokeStyle = `rgba(225,245,250,${0.2 + 0.1 * Math.sin(time * 1.7)})`;
  g.lineWidth = 0.3;
  g.beginPath();
  g.ellipse(29.5, 0, 4.5 + 0.3 * Math.sin(time * 2), 3.2, 0, 0, TAU);
  g.stroke();
  g.fillStyle = '#4e5a5d';
  g.beginPath();
  g.moveTo(33, 0);
  g.lineTo(27.5, 2.3);
  g.lineTo(26, 0);
  g.lineTo(27.5, -2.3);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(150,165,170,0.6)';
  g.lineWidth = 0.15;
  g.stroke();
  g.restore();
}

function drawLight() {
  const bow = fwd(5);
  const h = boat.heading;
  g.save();
  g.globalCompositeOperation = 'lighter';
  // fine particles drifting in the water catch the beam
  g.save();
  coneClip();
  const C = 2.5;
  const N = WORLD / C;
  const x0 = Math.floor((bow.x - LIGHT_RANGE) / C);
  const x1 = Math.ceil((bow.x + LIGHT_RANGE) / C);
  const y0 = Math.floor((bow.y - LIGHT_RANGE) / C);
  const y1 = Math.ceil((bow.y + LIGHT_RANGE) / C);
  for (let i = x0; i <= x1; i++) {
    for (let j = y0; j <= y1; j++) {
      const hi = ((i % N) + N) % N;
      const hj = ((j % N) + N) % N;
      const hv = hash2(hi + 31, hj + 17);
      if (hv > 0.16) continue;
      const px = i * C + hash2(hi, hj + 5) * C + Math.sin(time * 0.4 + hv * 50) * 0.6;
      const py = j * C + hash2(hi + 9, hj) * C + Math.cos(time * 0.33 + hv * 70) * 0.6;
      const dd = Math.hypot(px - bow.x, py - bow.y);
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + hv * 90);
      g.fillStyle = `rgba(255,232,190,${(1 - dd / LIGHT_RANGE) * (0.25 + 0.45 * tw)})`;
      const s = 0.08 + hv * 0.9;
      g.fillRect(px - s / 2, py - s / 2, s, s);
    }
  }
  g.restore();
  for (const [range, half, a0] of [
    [LIGHT_RANGE, LIGHT_HALF, 0.3],
    [48, 0.24, 0.22],
  ] as const) {
    const rg = g.createRadialGradient(bow.x, bow.y, 0, bow.x, bow.y, range);
    rg.addColorStop(0, `rgba(255,214,140,${a0})`);
    rg.addColorStop(0.45, `rgba(240,190,110,${a0 * 0.45})`);
    rg.addColorStop(1, 'rgba(220,170,90,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(bow.x, bow.y);
    g.arc(bow.x, bow.y, range, h - half, h + half);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawSonar() {
  for (const s of sonars) {
    const q = rel(s.x, s.y);
    for (let k = 0; k < 3; k++) {
      const tt = s.t - k * 0.35;
      if (tt <= 0) continue;
      const a = Math.max(0, 1 - tt / 3.4) * 0.55;
      g.strokeStyle = `rgba(160,225,245,${a})`;
      g.lineWidth = 0.3 + k * 0.1;
      g.beginPath();
      g.arc(q.x, q.y, tt * 46, 0, TAU);
      g.stroke();
    }
  }
}

function render() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = boat.x;
  const cy = boat.y;
  const hw = W / 2 / PPM;
  const hh = H / 2 / PPM;
  g.save();
  g.translate(W / 2, H / 2);
  g.scale(PPM, PPM);
  g.translate(-cx, -cy);
  drawSea(cx, cy, hw, hh);
  drawUnderwater();
  for (const c of creatures) drawCreature(c);
  smallFish.draw(g, rel, time);
  drawWaves(cx, cy, hw, hh);
  drawWhirls();
  drift.draw(g, rel, time);
  drawParticles();
  drawWake();
  drawSurfaceLandmarks();
  if (light) drawLight();
  if (started) drawBoat(g, cx, cy, boat.heading, { shadow: true });
  gulls.draw(g, rel, time);
  drawSonar();
  g.restore();
  if (vignette) g.drawImage(vignette, 0, 0, W, H);
  drawStorm();
  if (giantFx > 0.01) {
    const r = Math.hypot(W, H) / 2;
    const dk = g.createRadialGradient(W / 2, H / 2, r * 0.18, W / 2, H / 2, r);
    dk.addColorStop(0, 'rgba(1,6,12,0)');
    dk.addColorStop(0.55, `rgba(1,6,12,${0.3 * giantFx})`);
    dk.addColorStop(1, `rgba(1,5,10,${0.7 * giantFx})`);
    g.fillStyle = dk;
    g.fillRect(0, 0, W, H);
  }
}

// ===========================================================================
// chart / minimap
// ===========================================================================
const mini = $<HTMLCanvasElement>('minimap');
const chartCv = $<HTMLCanvasElement>('chartCv');

function lmIcon(x: CanvasRenderingContext2D, key: Landmark['key'], px: number, py: number, s: number) {
  x.beginPath();
  if (key === 'pillars') {
    x.moveTo(px, py - s);
    x.lineTo(px + s * 0.9, py + s * 0.7);
    x.lineTo(px - s * 0.9, py + s * 0.7);
    x.closePath();
  } else if (key === 'buoy') {
    x.arc(px, py, s * 0.75, 0, TAU);
  } else if (key === 'vent') {
    x.arc(px, py, s * 0.85, 0, TAU);
    x.moveTo(px + s * 0.4, py);
    x.arc(px, py, s * 0.4, 0, TAU);
  } else {
    x.moveTo(px, py - s);
    x.lineTo(px + s * 0.8, py);
    x.lineTo(px, py + s);
    x.lineTo(px - s * 0.8, py);
    x.closePath();
  }
  x.stroke();
}

function drawChart(c: HTMLCanvasElement, big: boolean) {
  const x = c.getContext('2d')!;
  const s = c.width;
  const k = s / WORLD;
  x.imageSmoothingEnabled = true;
  x.drawImage(chart, 0, 0, s, s);
  // current cell highlight
  const ci = Math.floor(boat.x / CELL);
  const cj = Math.floor(boat.y / CELL);
  x.fillStyle = 'rgba(170,235,250,0.12)';
  x.fillRect(ci * CELL * k, cj * CELL * k, CELL * k, CELL * k);
  x.strokeStyle = 'rgba(160,225,240,0.6)';
  x.lineWidth = big ? 2 : 1.5;
  for (let i = 1; i < 4; i++) {
    x.beginPath();
    x.moveTo(i * CELL * k, 0);
    x.lineTo(i * CELL * k, s);
    x.moveTo(0, i * CELL * k);
    x.lineTo(s, i * CELL * k);
    x.stroke();
  }
  x.strokeRect(0, 0, s, s);
  x.fillStyle = 'rgba(190,240,250,0.85)';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `500 ${Math.round(s * (big ? 0.04 : 0.075))}px "JetBrains Mono", monospace`;
  for (let i = 0; i < 4; i++) {
    x.fillText('ABCD'[i], (i + 0.5) * CELL * k, s * (big ? 0.045 : 0.07));
    x.fillText(String(i + 1), s * (big ? 0.03 : 0.05), (i + 0.5) * CELL * k);
  }
  // whirlpools (spiral marks)
  x.strokeStyle = big ? 'rgba(200,235,245,0.75)' : 'rgba(200,235,245,0.45)';
  x.lineWidth = big ? 1.6 : 1.2;
  for (const w of WHIRLS) {
    const r = s * (big ? 0.022 : 0.035);
    x.beginPath();
    for (let a = 0; a < TAU * 2.2; a += 0.3) {
      const rr = (r * a) / (TAU * 2.2);
      const px = w.x * k + Math.cos(a) * rr;
      const py = w.y * k + Math.sin(a) * rr;
      if (a) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.stroke();
    if (big) {
      x.fillStyle = 'rgba(200,235,245,0.75)';
      x.font = `500 ${Math.round(s * 0.02)}px "Noto Sans JP", sans-serif`;
      x.fillText('渦潮', w.x * k, w.y * k + s * 0.036);
    }
  }
  // landmarks
  x.strokeStyle = big ? 'rgba(230,248,252,0.9)' : 'rgba(230,248,252,0.55)';
  x.lineWidth = big ? 2 : 1.5;
  for (const l of LANDMARKS) {
    lmIcon(x, l.key, l.x * k, l.y * k, s * (big ? 0.016 : 0.028));
    if (big) {
      x.fillStyle = 'rgba(225,245,250,0.85)';
      x.font = `500 ${Math.round(s * 0.022)}px "Noto Sans JP", sans-serif`;
      x.fillText(l.name, l.x * k, l.y * k + s * 0.038);
    }
  }
  // boat
  const bx = boat.x * k;
  const by = boat.y * k;
  const bs = s * (big ? 0.02 : 0.045);
  x.save();
  x.translate(bx, by);
  x.rotate(boat.heading);
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.moveTo(bs, 0);
  x.lineTo(-bs * 0.7, bs * 0.6);
  x.lineTo(-bs * 0.4, 0);
  x.lineTo(-bs * 0.7, -bs * 0.6);
  x.closePath();
  x.fill();
  x.restore();
  x.strokeStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(time * 4)})`;
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(bx, by, bs * 1.8, 0, TAU);
  x.stroke();
}

// ===========================================================================
// HUD
// ===========================================================================
let hudAcc = 0;
function updateHud(dt: number) {
  hudAcc += dt;
  if (hudAcc < 0.1) return;
  hudAcc = 0;
  $('sArea').textContent = areaOf(boat.x, boat.y);
  $('sDepth').textContent = `${Math.round(depthAt(boat.x, boat.y))}m`;
  $('sBear').textContent = bearingOf(boat.heading);
  $('sSpd').textContent = `${(Math.abs(boat.speed) * 1.944).toFixed(1)}kn`;
  drawChart(mini, false);
}
function updateDexCount() {
  $('dexCount').textContent = `${foundCount()}/${SPECIES.length}`;
}

// ===========================================================================
// modals
// ===========================================================================
function openModal(id: string) {
  closeModal();
  modal = $(id);
  modal.hidden = false;
  keys.clear();
  releaseStick();
}
function closeModal() {
  if (!modal) return;
  modal.hidden = true;
  modal = null;
}
document.querySelectorAll<HTMLElement>('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
document.querySelectorAll<HTMLElement>('.modal').forEach((m) =>
  m.addEventListener('click', (e) => {
    if (e.target === m) closeModal();
  }),
);

function openChart() {
  if (!started) return;
  openModal('chartModal');
  drawChart(chartCv, true);
}

function openDex() {
  if (!started) return;
  markDexSeen();
  renderDex();
  openModal('dexModal');
}

const CROWN_ORDER: Crown[] = ['maxGold', 'maxSilver', 'minGold', 'minSilver'];
/** tiny element helper (text is always set via textContent) */
function h(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function crownBadges(c?: Partial<Record<Crown, number>>): HTMLElement | null {
  const got = CROWN_ORDER.filter((k) => c?.[k]);
  if (!got.length) return null;
  const box = h('div', 'crowns');
  for (const k of got) {
    const n = c?.[k] ?? 0;
    box.append(h('span', `crown ${k.endsWith('Gold') ? 'gold' : 'silver'}`, CROWN_LABEL[k] + (n > 1 ? ` ×${n}` : '')));
  }
  return box;
}

function renderDex() {
  const save = getSave();
  const list = $('dexList');
  list.replaceChildren();
  for (const sp of SPECIES) {
    const e = save.dex[sp.id];
    const el = h('div', 'dex-item' + (e ? ' found' : ''));
    const thumb = h('div', 'thumb');
    if (e) {
      if (e.shot && e.shot.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = e.shot;
        img.alt = '';
        thumb.append(img);
      }
      thumb.append(h('span', 'no', `No.${pad(sp.no, 2)}`));
      const size = h('div', 'meta', '最大 ');
      size.append(h('b', '', `${e.max.toFixed(1)}m`), ' ・ 最小 ', h('b', '', `${e.min.toFixed(1)}m`));
      el.append(thumb, h('div', 'name', sp.name), size, h('div', 'meta', `観測 ${e.count}回`));
      const crowns = crownBadges(e.crowns);
      if (crowns) el.append(crowns);
    } else {
      thumb.append(h('span', 'q', '？？？'), h('span', 'no', `No.${pad(sp.no, 2)}`));
      el.append(thumb, h('div', 'name', '？？？'), h('div', 'hint', sp.hint));
    }
    list.append(el);
  }
  $('dexRate').textContent = `${foundCount()}/${SPECIES.length}`;
}
$('guideBtn').addEventListener('click', () => {
  closeModal();
  openModal('tutorialModal');
});
$('resetBtn').addEventListener('click', () => {
  if (window.confirm('図鑑と観測記録をすべて消去しますか？')) {
    resetSave();
    renderDex();
    updateDexCount();
  }
});

// ===========================================================================
// camera / observation card
// ===========================================================================
let shooting = false;
let cardBlob: Blob | null = null;
let cardUrl = '';
let shareText = '';
let cardName = '';

function capturePhoto(): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = 1280;
  out.height = 720;
  const cw = cv.width;
  const ch = cv.height;
  let sw = cw;
  let sh = (cw * 9) / 16;
  if (sh > ch) {
    sh = ch;
    sw = (ch * 16) / 9;
  }
  out.getContext('2d')!.drawImage(cv, (cw - sw) / 2, (ch - sh) / 2, sw, sh, 0, 0, 1280, 720);
  return out;
}

function subjectInView(): Creature | null {
  const hw = W / 2 / PPM;
  const hh = H / 2 / PPM;
  let best: Creature | null = null;
  let bestScore = 0;
  for (const c of creatures) {
    if (c.vis < 0.28 || c.decor) continue;
    let inside = 0;
    for (const p of c.pts) {
      const dx = wrapDelta(p.x - boat.x);
      const dy = wrapDelta(p.y - boat.y);
      if (Math.abs(dx) < hw * 0.95 && Math.abs(dy) < hh * 0.95) inside++;
    }
    if (!inside) continue;
    const score = (inside / c.pts.length) * c.vis * Math.pow(c.size, 0.3);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

async function takePhoto() {
  if (!started || modal || shooting) return;
  shooting = true;
  sound.shutter();
  const fl = $('flash');
  fl.classList.remove('on');
  void fl.offsetWidth;
  fl.classList.add('on');
  const T0 = performance.now();
  try {
    const subj = subjectInView();
    const photo = capturePhoto();
    const T1 = performance.now();
    if (!subj) {
      toast('— 観測対象なし —\n生物の影が画面内に写っていません', 2.6);
      return;
    }
    // open the result sheet right away ("developing..."); the open modal also pauses the game loop
    const holder = $('cardImg');
    const ph = document.createElement('div');
    ph.id = 'cardImg';
    ph.className = 'developing';
    holder.replaceWith(ph);
    $('cardMsg').textContent = '現像中…';
    setCardActions(false);
    openModal('cardModal');
    // give the browser a moment to paint the sheet before the heavy work
    await new Promise((r) => setTimeout(r, 30));
    const sp = subj.def;
    const area = areaOf(boat.x, boat.y);
    const depth = Math.round(depthAt(boat.x, boat.y));
    const crown = crownOf(sp, subj.size);
    const rec = record(sp.id, subj.size, crown, () => {
      const t = document.createElement('canvas');
      t.width = 480;
      t.height = 270;
      t.getContext('2d')!.drawImage(photo, 0, 0, 480, 270);
      return t.toDataURL('image/jpeg', 0.72);
    });
    updateDexCount();
    const T2 = performance.now();
    const zone = depth < 70 ? 'の浅瀬' : depth < 450 ? 'の外洋域' : 'の深部';
    const exit = subj.phase === 'sink' ? '深部へ潜行' : pick(['静かに通過', '深部へ潜行', '観測範囲外へ離脱']);
    const note = `${area}海域${zone}にて未確認個体を視認。${sp.reaction}を確認後、${exit}。`;
    const date = new Date();
    const card = await buildCard({
      photo,
      species: sp,
      size: subj.size,
      area,
      depth,
      count: rec.entry.count,
      logNo: rec.logNo,
      isNew: rec.isNew,
      isMax: rec.isMax,
      isMin: rec.isMin,
      crown,
      rare: subj.rare,
      note,
      date,
    });
    const T3 = performance.now();
    // show the canvas itself; JPEG encoding happens afterwards for share / save
    card.id = 'cardImg';
    card.setAttribute('role', 'img');
    card.setAttribute('aria-label', '観測記録カード');
    $('cardImg').replaceWith(card);
    if (import.meta.env.DEV)
      console.info(
        `PHOTO capture ${(T1 - T0).toFixed(0)}ms record ${(T2 - T1).toFixed(0)}ms fonts ${cardTimings.fonts.toFixed(0)}ms draw ${cardTimings.draw.toFixed(0)}ms card ${(T3 - T2).toFixed(0)}ms shown ${(performance.now() - T0).toFixed(0)}ms`,
      );
    cardBlob = null;
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = '';
    cardName = `deepshadow_${pad(rec.logNo, 4)}_${sp.id}.jpg`;
    cardBlobP = new Promise<Blob | null>((r) => card.toBlob(r, 'image/jpeg', 0.92)).then((b) => {
      cardBlob = b;
      cardUrl = b ? URL.createObjectURL(b) : card.toDataURL('image/jpeg', 0.92);
      $('shareBtn').hidden = !canShareFile();
      setCardActions(true);
      return b;
    });
    const crownTxt = crown ? `【${CROWN_LABEL[crown]}】` : '';
    shareText = `${zoneOf(depth)}で「${sp.name}」の影を観測。推定体長 ${subj.size.toFixed(1)}m${crownTxt}（${area}／水深${depth}m）\n#DEEPSHADOW`;
    const lines = [`観測記録 #${pad(rec.logNo, 4)}`, `${sp.name} ／ 推定 ${subj.size.toFixed(1)}m`];
    if (rec.isNew) lines.push('図鑑に新しく登録されました。');
    if (crown) lines.push(`${CROWN_LABEL[crown]}の個体です${rec.newCrown ? '（初獲得）' : ''}。`);
    if (rec.isMax) lines.push('最大記録を更新しました。');
    if (rec.isMin) lines.push('最小記録を更新しました。');
    $('cardMsg').textContent = lines.join('\n');
  } finally {
    shooting = false;
  }
}

let cardBlobP: Promise<Blob | null> | null = null;
function setCardActions(on: boolean) {
  for (const id of ['shareBtn', 'saveBtn']) ($(id) as HTMLButtonElement).disabled = !on;
}

function cardFile() {
  return cardBlob ? new File([cardBlob], cardName, { type: 'image/jpeg' }) : null;
}
function canShareFile() {
  const f = cardFile();
  return !!(f && navigator.canShare && navigator.canShare({ files: [f] }));
}
$('shareBtn').addEventListener('click', async () => {
  if (!cardBlob && cardBlobP) await cardBlobP;
  const f = cardFile();
  if (!f) return;
  try {
    await navigator.share({ files: [f], text: `${shareText}\n${location.href}`, title: 'DEEP SHADOW' });
  } catch {
    /* user cancelled */
  }
});
$('saveBtn').addEventListener('click', async () => {
  if (!cardUrl && cardBlobP) await cardBlobP;
  if (!cardUrl) return;
  const a = document.createElement('a');
  a.href = cardUrl;
  a.download = cardName;
  document.body.appendChild(a);
  a.click();
  a.remove();
});
$('xBtn').addEventListener('click', () => {
  const u = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(location.href)}`;
  window.open(u, '_blank', 'noopener');
});

// ===========================================================================
// input
// ===========================================================================
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'escape' && !modal && started && introPhase !== 'none') return skipIntro();
  if (k === 'escape') return closeModal();
  if (k === 'enter' && started && !modal && introPhase !== 'none') return skipIntro();
  if (!started) {
    if (k === 'enter' || k === ' ') startGame(soundPref());
    return;
  }
  if (e.repeat) return;
  if (k === 'm') return modal?.id === 'chartModal' ? closeModal() : openChart();
  if (k === 'z') return modal?.id === 'dexModal' ? closeModal() : openDex();
  if (modal) return;
  keys.add(k);
  if (k === '1' || k === 'l') toggleLight();
  else if (k === '2' || k === 'b') dropBait();
  else if (k === '3' || k === 'f') emitSonar();
  else if (k === ' ') void takePhoto();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const stickEl = $('stick');
const knob = $('knob');
function moveStick(e: PointerEvent) {
  const r = stickEl.getBoundingClientRect();
  const R = (r.width / 2) * 0.7;
  let dx = (e.clientX - (r.left + r.width / 2)) / R;
  let dy = (e.clientY - (r.top + r.height / 2)) / R;
  const m = Math.hypot(dx, dy);
  if (m > 1) {
    dx /= m;
    dy /= m;
  }
  stick.x = dx;
  stick.y = dy;
  stick.mag = Math.min(1, m);
  knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
}
function releaseStick() {
  stick.id = -1;
  stick.x = stick.y = stick.mag = 0;
  knob.style.transform = '';
  stickEl.classList.remove('active');
}
stickEl.addEventListener('pointerdown', (e) => {
  if (modal) return;
  e.preventDefault();
  stick.id = e.pointerId;
  stickEl.setPointerCapture(e.pointerId);
  stickEl.classList.add('active');
  moveStick(e);
});
stickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) moveStick(e);
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  stickEl.addEventListener(ev, (e) => {
    if ((e as PointerEvent).pointerId === stick.id) releaseStick();
  });
}

const onTap = (id: string, fn: () => void) =>
  $(id).addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
  });
onTap('lightBtn', toggleLight);
onTap('baitBtn', dropBait);
onTap('sonarBtn', emitSonar);
onTap('camBtn', () => void takePhoto());
$('mapBtn').addEventListener('click', openChart);
$('dexBtn').addEventListener('click', openDex);
$('muteBtn').addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  saveSoundPref(!sound.muted);
  $('muteBtn').textContent = sound.muted ? 'SOUND OFF' : 'SOUND ON';
});
const fsBtn = $('fsBtn');
if (!document.documentElement.requestFullscreen) fsBtn.hidden = true;
/**
 * Fullscreen + landscape lock. Works on Android browsers; iOS Safari has no
 * orientation lock, so there the game simply runs in whatever orientation the
 * phone is held (portrait layout is supported).
 */
async function enterFullscreenLandscape() {
  const el = document.documentElement;
  if (!el.requestFullscreen || document.fullscreenElement) return;
  try {
    await el.requestFullscreen({ navigationUI: 'hide' });
    const so = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await so.lock?.('landscape');
  } catch {
    /* not supported / not allowed */
  }
}
fsBtn.addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else void enterFullscreenLandscape();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sound.suspend();
  else if (started) sound.resume();
});

// ---- zoom (button / wheel / pinch)
const ZOOMS = [0.5, 1, 1.5];
function setZoom(z: number) {
  zoomTarget = clamp(z, 0.5, 1.5);
  $('zoomVal').textContent = `${zoomTarget.toFixed(1)}x`;
}
$('zoomBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!started || modal) return;
  const i = ZOOMS.findIndex((z) => z > zoomTarget + 0.01);
  setZoom(i < 0 ? ZOOMS[0] : ZOOMS[i]);
});
window.addEventListener(
  'wheel',
  (e) => {
    if (!started || modal) return;
    setZoom(zoomTarget * Math.exp(-e.deltaY * 0.0015));
  },
  { passive: true },
);
const pinch = new Map<number, Vec>();
let pinchD0 = 0;
let pinchZ0 = 1;
cv.addEventListener('pointerdown', (e) => {
  // a tap on the open sea skips the opening scene
  if (started && !modal && introPhase !== 'none') skipIntro();
  pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.size === 2) {
    const [a, b] = [...pinch.values()];
    pinchD0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    pinchZ0 = zoomTarget;
  }
});
cv.addEventListener('pointermove', (e) => {
  if (!pinch.has(e.pointerId)) return;
  pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.size === 2 && started && !modal) {
    const [a, b] = [...pinch.values()];
    setZoom(pinchZ0 * (Math.hypot(a.x - b.x, a.y - b.y) / pinchD0));
  }
});
for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) cv.addEventListener(ev, (e) => pinch.delete(e.pointerId));

// ---- item cooldown dials
function updateCooldowns() {
  const set = (id: string, since: number) => {
    const r = clamp(1 - (time - since) / ITEM_CD, 0, 1);
    const el = $(id);
    el.style.setProperty('--cd', r.toFixed(3));
    el.classList.toggle('cooling', r > 0);
  };
  set('baitBtn', lastBait);
  set('sonarBtn', lastSonar);
}

// ---- first-run flags
const FLAG_TUTORIAL = 'deepshadow.tutorial.v1';
const FLAG_DEX = 'deepshadow.dexSeen.v1';
const flag = (k: string) => {
  try {
    return localStorage.getItem(k) === '1';
  } catch {
    return false;
  }
};
const setFlag = (k: string) => {
  try {
    localStorage.setItem(k, '1');
  } catch {
    /* ignore */
  }
};
function refreshDexBadge() {
  const unseen = !flag(FLAG_DEX);
  $('dexBadge').hidden = !unseen;
  $('dexBtn').classList.toggle('nudge', unseen);
}
function markDexSeen() {
  setFlag(FLAG_DEX);
  refreshDexBadge();
}
$('tutorialModal').addEventListener('click', () => {
  setFlag(FLAG_TUTORIAL);
  closeModal();
  if (introPhase === 'wait') later(0.5, startIntro);
});

const SOUND_KEY = 'deepshadow.sound.v1';
function soundPref() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}
function saveSoundPref(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
}

function startGame(withSound = true) {
  if (started) return;
  started = true;
  saveSoundPref(withSound);
  // on touch devices go fullscreen + landscape right away (must run inside the tap)
  if (window.matchMedia('(pointer: coarse)').matches) void enterFullscreenLandscape();
  sound.setMuted(!withSound);
  $('muteBtn').textContent = withSound ? 'SOUND ON' : 'SOUND OFF';
  sound.start();
  const st = $('start');
  st.classList.add('leaving');
  document.body.classList.add('playing');
  window.setTimeout(() => {
    st.hidden = true;
    titleScene.stop();
  }, 1400);
  updateDexCount();
  refreshDexBadge();
  setZoom(0.5);
  zoom = 0.5;
  window.setTimeout(
    () =>
      warmCardFonts(
        SPECIES.map((s) => s.name + s.reaction).join('') +
          Object.values(CROWN_LABEL).join('') +
          'ABCD1234の浅瀬の外洋域の深部海域にて未確認個体を視認。を確認後、静かに通過深部へ潜行観測範囲外へ離脱' +
          GAME_TAGLINE,
      ),
    2500,
  );
  if (introOff) afterIntro();
  else {
    introPhase = 'wait';
    if (!flag(FLAG_TUTORIAL)) window.setTimeout(() => openModal('tutorialModal'), 1500);
    else later(1.2, startIntro);
  }
}

/** opening: bubbles boil up around the boat, then the colossal shadow rises */
function startIntro() {
  if (introPhase !== 'wait') return;
  $('skipHint').hidden = false;
  introPhase = 'bubbles';
  introAt = time;
  sound.swell();
}

function introUpdate(dt: number) {
  if (introPhase === 'bubbles') {
    const k = clamp((time - introAt) / 3, 0, 1);
    const n = Math.floor((8 + 70 * k) * dt + Math.random());
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const d = Math.sqrt(Math.random()) * (30 + 60 * k);
      addParticle('bubble', boat.x + Math.cos(a) * d, boat.y + Math.sin(a) * d, rand(1, 2.6), rand(0.6, 2.2));
    }
    if (Math.random() < dt * (1 + 4 * k)) addParticle('ripple', boat.x + rand(-50, 50), boat.y + rand(-40, 40), rand(3, 5), rand(2, 6));
    if (time - introAt > 3.2) spawnIntroWhale();
  } else if (introPhase === 'whale') {
    if (intro && intro.phase === 'rise' && Math.random() < dt * 25) {
      const a = rand(0, TAU);
      const d = Math.sqrt(Math.random()) * 90;
      addParticle('bubble', boat.x + Math.cos(a) * d, boat.y + Math.sin(a) * d, rand(1, 2.4), rand(0.5, 1.8));
    }
    if (!intro || intro.phase === 'dead' || !creatures.includes(intro)) afterIntro();
  }
}

function spawnIntroWhale() {
  const def = specById('whale');
  const size = 510;
  const hd = boat.heading + (Math.random() < 0.5 ? 1 : -1) * Math.PI * 0.5 + rand(-0.3, 0.3);
  // the middle of the body lies right under the boat
  const c = new Creature(def, size, boat.x + Math.cos(hd) * size * 0.45, boat.y + Math.sin(hd) * size * 0.45, hd);
  c.speed = 2;
  c.turnRate = 0;
  c.riseT = 7;
  c.life = 6;
  c.sinkT = 7;
  c.trigger = 'intro';
  c.decor = true;
  creatures.push(c);
  intro = c;
  giant = c;
  introPhase = 'whale';
  later(1.5, () => intro === c && toast('— 真下に、何かいる —', 3));
  later(6.5, () => {
    if (intro !== c) return;
    sound.call('deep');
    later(1.8, () => intro === c && sound.call('whale'));
  });
}

/** skip the opening: the whale sinks away quickly */
function skipIntro() {
  if (introPhase === 'bubbles' || introPhase === 'wait') {
    afterIntro();
  } else if (introPhase === 'whale' && intro && intro.phase !== 'sink') {
    intro.phase = 'sink';
    intro.sinkT = 1.2;
  }
  $('skipHint').hidden = true;
}

function afterIntro() {
  intro = null;
  introPhase = 'none';
  $('skipHint').hidden = true;
  setZoom(1);
  later(0.6, () => toast('まずは浅瀬を進んでみよう。\n水面下に影が見えたら、CAMERAで撮影。', 4.5));
}
$('startSound').addEventListener('click', () => startGame(true));
$('startMute').addEventListener('click', () => startGame(false));

// ---- title screen: side-view cross-section of the sea
const titleScene = new TitleScene($<HTMLCanvasElement>('titleCv'));
titleScene.start();
if (import.meta.env.DEV) {
  const tq = new URLSearchParams(location.search);
  if (tq.get('titlesp')) titleScene.force(tq.get('titlesp') as SpeciesId);
  if (tq.has('titleskip')) titleScene.skip(Number(tq.get('titleskip')) || 9);
}

// ===========================================================================
// loop
// ===========================================================================
let last = performance.now();
let reportedError = false;
/** if a frame keeps costing too much, step the canvas resolution down (2x -> 1.5x -> 1x) */
function adaptQuality(cost: number, dt: number) {
  costEma += (cost - costEma) * 0.05;
  if (costEma > 14 && dprCap > 1 && (window.devicePixelRatio || 1) > 1) {
    slowAcc += dt;
    if (slowAcc > 2.5) {
      slowAcc = 0;
      costEma = 0;
      dprCap = Math.max(1, dprCap - 0.5);
      resize();
    }
  } else slowAcc = Math.max(0, slowAcc - dt);
}
function frame(now: number) {
  // schedule first so one bad frame can never stop the game
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (modal) return;
  try {
    if (started) {
      const t0 = performance.now();
      update(dt);
      zoom += (zoomTarget - zoom) * Math.min(1, dt * 5);
      PPM = BASE_PPM * zoom;
      render();
      updateHud(dt);
      updateCooldowns();
      adaptQuality(performance.now() - t0, dt);
    } else time += dt;
  } catch (err) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    console.error(err);
    if (!reportedError) {
      reportedError = true;
      toast(`描画エラー: ${err instanceof Error ? err.message : String(err)}`, 12);
    }
  }
}
updateDexCount();
requestAnimationFrame(frame);

// dev helper (npm run dev only): ?spawn=serpent starts immediately with that creature in view
if (import.meta.env.DEV && new URLSearchParams(location.search).has('intro')) {
  setFlag(FLAG_TUTORIAL);
  startGame(true);
  const ff = Number(new URLSearchParams(location.search).get('ff') || 0);
  if (ff)
    window.setTimeout(() => {
      for (let k = 0; k < ff / 0.05; k++) update(0.05);
    }, 1500);
}
const dbg = !import.meta.env.DEV ? null : (new URLSearchParams(location.search).get('spawn') as SpeciesId | null);
if (dbg && SPECIES.some((s) => s.id === dbg)) {
  const q = new URLSearchParams(location.search);
  introOff = true;
  if (q.has('rare')) devRare = true;
  if (q.has('bench'))
    window.setTimeout(() => {
      const t0 = performance.now();
      for (let k = 0; k < 60; k++) render();
      const ms = (performance.now() - t0) / 60;
      toast(`BENCH ${ms.toFixed(2)} ms/frame (${creatures.length} creatures)`, 30);
    }, 1200);
  if (q.has('drift')) for (let i = 0; i < 3; i++) drift.spawn(boat.x, boat.y, rand(12, 30));
  if (q.has('storm')) {
    stormNext = 0;
    storm = 1;
  }
  if (q.get('pos')) {
    const [px, py] = q.get('pos')!.split(',').map(Number);
    boat.x = px;
    boat.y = py;
  }
  if (q.has('notut')) {
    setFlag(FLAG_TUTORIAL);
    setFlag(FLAG_DEX);
  }
  startGame(true);
  if (q.has('zoom')) {
    setZoom(Number(q.get('zoom')));
    zoom = zoomTarget;
  }
  const c = spawn(dbg, fwd(20).x, fwd(20).y, 'debug');
  for (const k of creatures) {
    k.emerge = 1;
    k.phase = 'swim';
  }
  if (q.has('size')) {
    c.size = Number(q.get('size'));
    c.seg = (c.size * c.def.chain) / (c.def.segs - 1);
  }
  if (q.has('rare')) c.rare = true;
  if (new URLSearchParams(location.search).has('light')) toggleLight();
  if (new URLSearchParams(location.search).has('move')) {
    stick.x = Math.cos(boat.heading);
    stick.y = Math.sin(boat.heading);
    stick.mag = 0.9;
  }
  if (new URLSearchParams(location.search).has('shot')) window.setTimeout(() => void takePhoto(), 800);
}
