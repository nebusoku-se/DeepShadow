// Sea events: storms that come and go, and whirlpools that sweep the boat around.
import { TAU, rand, wrapDelta, hash2, type Vec } from './util';
import { FIRST_STORM, STORM_LENGTH, STORM_GAP, WHIRL_R, WHIRL_CYCLE, WHIRL_ON, WHIRL_SPOTS } from './config';
import { addParticle } from './particles';

type Boat = { x: number; y: number; heading: number };
type Toast = (msg: string, dur?: number) => void;

export const weather = {
  storm: 0, // eased 0..1
  stormOn: false,
  stormNext: rand(...FIRST_STORM),
  stormEnd: 0,
};
export const WHIRLS = WHIRL_SPOTS.map((w) => ({ ...w, s: 0, inside: false }));
const whirlActive = (w: { off: number }, time: number) => (time + w.off) % WHIRL_CYCLE < WHIRL_ON;

/** dev: start a storm right away */
export function forceStorm() {
  weather.stormNext = 0;
  weather.storm = 1;
}

/** whirlpools: swept around the eddy and drawn gently toward its eye (never harmful) */
export function updateWhirlpools(dt: number, time: number, boat: Boat, toast: Toast) {
  for (const w of WHIRLS) {
    w.s += ((whirlActive(w, time) ? 1 : 0) - w.s) * Math.min(1, dt * 0.4);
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
}

/** storms come and go on their own */
export function updateStorm(dt: number, time: number, boat: Boat, toast: Toast, setRain: (v: number) => void) {
  if (!weather.stormOn && time > weather.stormNext) {
    weather.stormOn = true;
    weather.stormEnd = time + rand(...STORM_LENGTH);
    toast('— 空が暗くなってきた。雨だ —', 3);
  } else if (weather.stormOn && time > weather.stormEnd) {
    weather.stormOn = false;
    weather.stormNext = time + rand(...STORM_GAP);
    toast('— 雨が上がった —', 2.4);
  }
  weather.storm += ((weather.stormOn ? 1 : 0) - weather.storm) * Math.min(1, dt * 0.25);
  setRain(weather.storm);
  if (weather.storm > 0.05) {
    const n = Math.floor(weather.storm * 40 * dt + Math.random());
    for (let i = 0; i < n; i++) addParticle('drop', boat.x + rand(-90, 90), boat.y + rand(-60, 60), rand(0.4, 0.7), 0.1);
  }
}

export function drawWhirls(g: CanvasRenderingContext2D, rel: (x: number, y: number) => Vec, boat: Boat, zoom: number, time: number) {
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
    // foam streaks that spiral inward, faster near the eye (batched into 5 Path2D buckets)
    const FOAM_BUCKETS = 5;
    const foamPaths: Path2D[] = Array.from({ length: FOAM_BUCKETS }, () => new Path2D());
    for (let i = 0; i < 170; i++) {
      const h1 = hash2(i, 91);
      const h2 = hash2(i, 37);
      const life = (time * 0.09 + h1) % 1; // 0 = outer edge, 1 = swallowed
      const r = R * 0.95 - life * (R * 0.95 - 5);
      const a = h2 * TAU - time * (9 / (r + 4)) - Math.log(r / 5) * 1.9;
      const len = Math.min(1.1, (2 + r * 0.12) / r);
      const fade = Math.sin(life * Math.PI);
      const b = Math.min(FOAM_BUCKETS - 1, Math.floor(fade * FOAM_BUCKETS));
      const path = foamPaths[b];
      // a short piece of spiral: the radius shrinks along the streak
      for (let j = 0; j <= 5; j++) {
        const f = j / 5;
        const rr = r * (1 - 0.22 * f);
        const aa = a + len * f;
        const px = q.x + Math.cos(aa) * rr;
        const py = q.y + Math.sin(aa) * rr;
        if (j) path.lineTo(px, py);
        else path.moveTo(px, py);
      }
    }
    for (let b = 0; b < FOAM_BUCKETS; b++) {
      const k = (b + 0.5) / FOAM_BUCKETS;
      g.strokeStyle = `rgba(236,248,252,${0.72 * k * s})`;
      g.lineWidth = 0.3 + 0.45 * k;
      g.stroke(foamPaths[b]);
    }
    // broken swirling arcs around the funnel lip (more organic than rigid full circles)
    for (let k = 0; k < 4; k++) {
      const a0 = -time * 1.85 + k * (TAU / 4) + Math.sin(time * 1.1 + k) * 0.25;
      const span = 0.85 + 0.35 * Math.sin(time * 1.6 + k * 2.1);
      const rad = 5.4 + 0.55 * Math.sin(time * 2.2 + k * 1.5);
      g.strokeStyle = `rgba(235,248,252,${(0.45 + 0.15 * Math.sin(time * 2 + k)) * s})`;
      g.lineWidth = 0.65;
      g.beginPath();
      g.arc(q.x, q.y, rad, a0, a0 + span);
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const a0 = -time * 1.25 + k * (TAU / 3) + 0.4;
      const span = 1.05 + 0.3 * Math.cos(time * 1.3 + k);
      const rad = 8.8 + 0.7 * Math.sin(time * 1.7 + k * 2);
      g.strokeStyle = `rgba(235,248,252,${0.26 * s})`;
      g.lineWidth = 0.42;
      g.beginPath();
      g.arc(q.x, q.y, rad, a0, a0 + span);
      g.stroke();
    }
  }
}

/** rain streaks and a darker sky, in screen space */
export function drawStorm(g: CanvasRenderingContext2D, W: number, H: number, time: number) {
  if (weather.storm < 0.02) return;
  g.fillStyle = `rgba(8,14,22,${0.3 * weather.storm})`;
  g.fillRect(0, 0, W, H);
  const n = Math.floor(220 * weather.storm);
  g.strokeStyle = `rgba(205,222,235,${0.28 * weather.storm})`;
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
