// Sea chart (modal) and minimap drawing.
import { WORLD, CELL, TAU } from './util';
import { LANDMARKS, type Landmark } from './world';
import { WHIRLS } from './weather';

type Boat = { x: number; y: number; heading: number };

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

export function drawChart(c: HTMLCanvasElement, big: boolean, chart: HTMLCanvasElement, boat: Boat, time: number) {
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
