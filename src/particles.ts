// Short-lived surface effects: bubbles, ripples, bait, blood, raindrops.
import { TAU, rand, type Vec } from './util';
import { MAX_PARTS } from './config';

export type PKind = 'bubble' | 'ripple' | 'bait' | 'blood' | 'drop';
export interface Particle {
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
export const parts: Particle[] = [];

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

export const GLOW_SPRITE = radialSprite([
  [0, 'rgba(150,235,255,0.34)'],
  [1, 'rgba(120,220,255,0)'],
]);
const BLOOD_SPRITE = radialSprite([
  [0, 'rgba(165,22,26,0.55)'],
  [0.7, 'rgba(130,14,20,0.33)'],
  [1, 'rgba(80,8,14,0)'],
]);

export function addParticle(kind: PKind, x: number, y: number, max: number, r = 0, vx = 0, vy = 0) {
  parts.push({ x, y, vx, vy, life: 0, max, r, kind });
}

export function bubbleBurst(x: number, y: number, n: number, spread: number) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const d = Math.sqrt(Math.random()) * spread;
    addParticle('bubble', x + Math.cos(a) * d, y + Math.sin(a) * d, rand(0.8, 2.2), rand(0.25, 0.9));
  }
}

export function updateParticles(dt: number) {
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
}

export function drawParticles(g: CanvasRenderingContext2D, rel: (x: number, y: number) => Vec) {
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
