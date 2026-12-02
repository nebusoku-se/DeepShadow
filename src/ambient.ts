// Ambient life that makes the sea feel inhabited. None of it can be photographed.
import { rand, TAU, wrap, wrapDelta, type Vec } from './util';

type Rel = (x: number, y: number) => Vec;

// ---------------------------------------------------------------------------
// gulls crossing overhead (white bodies, flapping wings, small shadows on the sea)
// ---------------------------------------------------------------------------
interface Gull { x: number; y: number; h: number; v: number; ph: number; glide: number }

export class Gulls {
  private list: Gull[] = [];
  private timer = rand(5, 10);

  update(dt: number, bx: number, by: number) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = rand(14, 28);
      const a = rand(0, TAU);
      const h = a + Math.PI + rand(-0.5, 0.5);
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const back = i * rand(3, 6);
        const side = (i % 2 ? 1 : -1) * i * rand(2, 4);
        this.list.push({
          x: wrap(bx + Math.cos(a) * 130 - Math.cos(h) * back - Math.sin(h) * side),
          y: wrap(by + Math.sin(a) * 130 - Math.sin(h) * back + Math.cos(h) * side),
          h,
          v: rand(10, 13),
          ph: rand(0, TAU),
          glide: rand(0, 10),
        });
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const gl = this.list[i];
      gl.h += Math.sin(gl.ph + gl.glide) * 0.05 * dt;
      gl.x = wrap(gl.x + Math.cos(gl.h) * gl.v * dt);
      gl.y = wrap(gl.y + Math.sin(gl.h) * gl.v * dt);
      gl.glide += dt;
      if (Math.hypot(wrapDelta(gl.x - bx), wrapDelta(gl.y - by)) > 200) this.list.splice(i, 1);
    }
  }

  draw(g: CanvasRenderingContext2D, rel: Rel, time: number) {
    for (const gl of this.list) {
      const p = rel(gl.x, gl.y);
      // flap in bursts, glide in between
      const flapping = Math.sin(gl.glide * 0.6 + gl.ph) > -0.2;
      const f = flapping ? Math.sin(time * 9 + gl.ph) : 0.6;
      const span = 0.75 * (0.6 + 0.4 * f);
      const sweep = 0.25 - 0.18 * f;
      const c = Math.cos(gl.h);
      const s = Math.sin(gl.h);
      const wing = (side: number, ox: number, oy: number) => {
        // root -> elbow -> tip, swept back
        const pts = [
          [0.05, 0.08],
          [-sweep * 0.6, 0.45 * span / 0.75],
          [-sweep * 1.4, span],
        ];
        g.beginPath();
        pts.forEach(([fw, sd], i) => {
          const x = ox + p.x + c * fw - s * sd * side;
          const y = oy + p.y + s * fw + c * sd * side;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.stroke();
      };
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // shadow on the water
      g.strokeStyle = 'rgba(2,10,20,0.22)';
      g.lineWidth = 0.22;
      for (const sd of [-1, 1]) wing(sd, 2.6, 3.4);
      g.fillStyle = 'rgba(2,10,20,0.22)';
      g.beginPath();
      g.ellipse(p.x + 2.6, p.y + 3.4, 0.32, 0.1, gl.h, 0, TAU);
      g.fill();
      // bird
      g.strokeStyle = 'rgba(245,248,250,0.95)';
      g.lineWidth = 0.2;
      for (const sd of [-1, 1]) wing(sd, 0, 0);
      g.fillStyle = '#f4f7f8';
      g.beginPath();
      g.ellipse(p.x, p.y, 0.34, 0.1, gl.h, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(70,80,88,0.9)';
      g.beginPath();
      g.arc(p.x - c * 0.05 + 0, p.y - s * 0.05, 0.05, 0, TAU);
      g.fill();
    }
  }
}

// ---------------------------------------------------------------------------
// little fish schools swimming around the boat; they scatter when it comes close
// ---------------------------------------------------------------------------
interface Fish { ox: number; oy: number; ph: number; l: number }
interface School { x: number; y: number; h: number; v: number; fish: Fish[]; scare: number; turn: number }

export class SmallFish {
  private list: School[] = [];

  private spawn(bx: number, by: number, near = false) {
    const a = rand(0, TAU);
    const d = near ? rand(25, 110) : rand(100, 150);
    const n = 5 + Math.floor(Math.random() * 8);
    const fish: Fish[] = [];
    for (let i = 0; i < n; i++) fish.push({ ox: rand(-2.5, 2.5), oy: rand(-2, 2), ph: rand(0, TAU), l: rand(0.45, 0.8) });
    this.list.push({ x: wrap(bx + Math.cos(a) * d), y: wrap(by + Math.sin(a) * d), h: rand(0, TAU), v: rand(1.5, 3), fish, scare: 0, turn: rand(-0.3, 0.3) });
  }

  update(dt: number, bx: number, by: number) {
    if (!this.list.length) for (let i = 0; i < 6; i++) this.spawn(bx, by, true);
    while (this.list.length < 6) this.spawn(bx, by);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      const dx = wrapDelta(s.x - bx);
      const dy = wrapDelta(s.y - by);
      const d = Math.hypot(dx, dy);
      if (d < 22 && s.scare <= 0) {
        // dart away from the boat
        s.scare = rand(1.6, 2.4);
        s.h = Math.atan2(dy, dx) + rand(-0.5, 0.5);
      }
      if (s.scare > 0) s.scare -= dt;
      else {
        s.turn += rand(-0.4, 0.4) * dt;
        s.turn = Math.max(-0.4, Math.min(0.4, s.turn));
        s.h += s.turn * dt;
      }
      const sp = s.scare > 0 ? 10 : s.v;
      s.x = wrap(s.x + Math.cos(s.h) * sp * dt);
      s.y = wrap(s.y + Math.sin(s.h) * sp * dt);
      if (d > 190) this.list.splice(i, 1);
    }
  }

  draw(g: CanvasRenderingContext2D, rel: Rel, time: number) {
    g.fillStyle = 'rgba(5,17,30,0.42)';
    for (const s of this.list) {
      const p = rel(s.x, s.y);
      const c = Math.cos(s.h);
      const sn = Math.sin(s.h);
      const spread = s.scare > 0 ? 1.8 : 1;
      g.beginPath();
      for (const f of s.fish) {
        const wob = Math.sin(time * 3 + f.ph);
        const lx = f.ox * spread + wob * 0.2;
        const ly = f.oy * spread + Math.cos(time * 2.3 + f.ph) * 0.3;
        const x = p.x + c * lx - sn * ly;
        const y = p.y + sn * lx + c * ly;
        g.moveTo(x + c * f.l, y + sn * f.l);
        g.ellipse(x, y, f.l, f.l * 0.28, s.h + wob * 0.25, 0, TAU);
      }
      g.fill();
    }
  }
}
