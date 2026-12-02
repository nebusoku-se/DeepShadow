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

// ---------------------------------------------------------------------------
// flotsam: logs (and the odd crate) riding the current
// ---------------------------------------------------------------------------
interface Flot { x: number; y: number; a: number; va: number; len: number; w: number; crate: boolean; seed: number }

export class Drift {
  private list: Flot[] = [];
  private timer = rand(4, 10);

  spawn(bx: number, by: number, d: number) {
    const a = rand(0, TAU);
    const crate = Math.random() < 0.2;
    this.list.push({
      x: wrap(bx + Math.cos(a) * d),
      y: wrap(by + Math.sin(a) * d),
      a: rand(0, TAU),
      va: rand(-0.06, 0.06),
      len: crate ? rand(2, 2.8) : rand(6, 12),
      w: crate ? 0 : rand(0.7, 1.2),
      crate,
      seed: Math.random() * 1000,
    });
  }

  update(dt: number, boat: { x: number; y: number }, boatR: number) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = rand(8, 16);
      if (this.list.length < 4) this.spawn(boat.x, boat.y, rand(110, 170));
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      // same eastward current as the surface ripples
      f.x = wrap(f.x + 0.9 * dt);
      f.y = wrap(f.y + Math.sin(f.seed + f.a) * 0.15 * dt);
      f.a += f.va * dt;
      const dx = wrapDelta(f.x - boat.x);
      const dy = wrapDelta(f.y - boat.y);
      const d = Math.hypot(dx, dy);
      const min = boatR + (f.crate ? f.len * 0.7 : f.len * 0.35);
      if (d < min && d > 0.01) {
        // nudged aside by the hull
        f.x = wrap(f.x + (dx / d) * (min - d));
        f.y = wrap(f.y + (dy / d) * (min - d));
        f.va += (Math.random() - 0.5) * 0.4;
      }
      f.va *= 1 - dt * 0.2;
      if (d > 260) this.list.splice(i, 1);
    }
  }

  draw(g: CanvasRenderingContext2D, rel: Rel, time: number) {
    for (const f of this.list) {
      const p = rel(f.x, f.y);
      const bob = Math.sin(time * 1.3 + f.seed) * 0.08;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(f.a + Math.sin(time * 0.7 + f.seed) * 0.03);
      const hl = f.crate ? f.len / 2 : f.len / 2;
      const hw = f.crate ? f.len / 2 : f.w / 2;
      // foam collar
      g.strokeStyle = `rgba(230,246,250,${0.22 + 0.08 * Math.sin(time * 2 + f.seed)})`;
      g.lineWidth = 0.25;
      g.beginPath();
      g.ellipse(0, 0, hl + 0.6, hw + 0.6, 0, 0, TAU);
      g.stroke();
      // shadow in the water
      g.fillStyle = 'rgba(2,10,20,0.3)';
      g.beginPath();
      g.ellipse(0.35, 0.5, hl, hw * 1.1, 0, 0, TAU);
      g.fill();
      if (f.crate) {
        g.fillStyle = '#6e5a44';
        g.fillRect(-hl, -hw + bob, hl * 2, hw * 2);
        g.strokeStyle = 'rgba(40,30,20,0.7)';
        g.lineWidth = 0.08;
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(-hl, (k / 2.5) * hw + bob);
          g.lineTo(hl, (k / 2.5) * hw + bob);
          g.stroke();
        }
        g.strokeRect(-hl, -hw + bob, hl * 2, hw * 2);
      } else {
        // log: dark bark, a lighter top, knots and sawn ends
        g.fillStyle = '#4b3b2d';
        g.beginPath();
        g.ellipse(0, bob, hl, hw, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#6a5440';
        g.beginPath();
        g.ellipse(0, bob - hw * 0.25, hl * 0.95, hw * 0.45, 0, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(30,22,15,0.6)';
        g.lineWidth = 0.06;
        for (let k = 0; k < 5; k++) {
          const x0 = -hl * 0.8 + ((k * 7.3 + f.seed) % (hl * 1.6));
          g.beginPath();
          g.moveTo(x0, bob - hw * 0.5);
          g.lineTo(x0 + hl * 0.25, bob - hw * 0.4);
          g.stroke();
        }
        g.fillStyle = '#9c8466';
        for (const sx of [-1, 1]) {
          g.beginPath();
          g.ellipse(sx * hl * 0.96, bob, hw * 0.22, hw * 0.85, 0, 0, TAU);
          g.fill();
        }
      }
      g.restore();
    }
  }
}
