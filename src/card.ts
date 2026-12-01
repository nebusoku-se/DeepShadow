import { tracePolys, straightPose, type SpeciesDef, type Poly } from './creatures';
import { drawBoat } from './boat';
import { pad } from './util';

export interface CardInfo {
  photo: HTMLCanvasElement; // 16:9 capture
  species: SpeciesDef;
  size: number;
  area: string;
  depth: number;
  count: number;
  logNo: number;
  isNew: boolean;
  isMax: boolean;
  isMin: boolean;
  note: string;
  date: Date;
}

const MONO = '"JetBrains Mono", "Noto Sans JP", monospace';
const JP = '"Noto Sans JP", sans-serif';
const CW = 1080;
const CH = 1440;

const fmtDate = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1, 2)}.${pad(d.getDate(), 2)}`;
const fmtTime = (d: Date) => `${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`;

async function fontsReady(text: string) {
  if (!document.fonts) return;
  const specs = [`400 30px ${JP}`, `700 30px ${JP}`, `900 30px ${JP}`, `400 30px ${MONO}`, `700 30px ${MONO}`];
  try {
    await Promise.race([
      Promise.all(specs.map((s) => document.fonts.load(s, text))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

function wrapText(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (g.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

function bbox(polys: Poly[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys)
    for (const v of p) {
      x0 = Math.min(x0, v.x);
      y0 = Math.min(y0, v.y);
      x1 = Math.max(x1, v.x);
      y1 = Math.max(y1, v.y);
    }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

function stamp(g: CanvasRenderingContext2D, x: number, y: number, label: string, color: string) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.1);
  g.globalAlpha = 0.85;
  g.font = `700 34px ${JP}`;
  const tw = g.measureText(label).width;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(-14, -34, tw + 28, 50);
  g.lineWidth = 1;
  g.strokeRect(-9, -29, tw + 18, 40);
  g.fillStyle = color;
  g.textBaseline = 'alphabetic';
  g.fillText(label, 0, 4);
  // ink speckle wear
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = Math.random() * 0.5;
    g.fillRect(-14 + Math.random() * (tw + 28), -34 + Math.random() * 50, 2 + Math.random() * 3, 1 + Math.random() * 2);
  }
  g.restore();
}

function tape(g: CanvasRenderingContext2D, x: number, y: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = 'rgba(222,208,168,0.62)';
  g.beginPath();
  const w = 150, h = 40;
  g.moveTo(-w / 2, -h / 2);
  for (let i = 0; i <= 6; i++) g.lineTo(-w / 2 + (w * i) / 6, -h / 2 + (i % 2 ? 2 : -1));
  g.lineTo(w / 2 + 3, 0);
  g.lineTo(w / 2, h / 2);
  for (let i = 6; i >= 0; i--) g.lineTo(-w / 2 + (w * i) / 6, h / 2 + (i % 2 ? -2 : 1));
  g.lineTo(-w / 2 - 3, 0);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(-w / 2, -h / 2 + 4, w, 6);
  g.restore();
}

export async function buildCard(info: CardInfo): Promise<HTMLCanvasElement> {
  const sp = info.species;
  const sizeStr = info.size.toFixed(1);
  const title = '無料ブラウザ観測ゲーム「DEEP SHADOW」';
  await fontsReady(
    `DEEP SHADOW / 観測記録 OBSERVATION LOG #0123456789 海洋観測報告書 MARINE OBSERVATION REPORT 分類 推定体長 観測海域 観測数 所見 回目 水深 最大 最小 初記録 サイズ比較 SIZE COMPARISON SHIP TARGET REC ${sp.name} ${info.note} ${title} 研究班 レア 個体 m.:/()[]【】`,
  );

  const C = document.createElement('canvas');
  C.width = CW;
  C.height = CH;
  const g = C.getContext('2d')!;

  // background paper
  const bg = g.createLinearGradient(0, 0, 0, CH);
  bg.addColorStop(0, '#14293c');
  bg.addColorStop(1, '#0a1824');
  g.fillStyle = bg;
  g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`;
    g.fillRect(Math.random() * CW, Math.random() * CH, 2, 2);
  }
  g.strokeStyle = 'rgba(150,200,220,0.22)';
  g.lineWidth = 2;
  g.strokeRect(28, 28, CW - 56, CH - 56);

  // header
  g.textBaseline = 'alphabetic';
  g.font = `500 32px ${MONO}`;
  g.fillStyle = '#b7cfdc';
  g.textAlign = 'left';
  g.fillText('DEEP SHADOW / 観測記録', 64, 92);
  g.textAlign = 'right';
  g.font = `400 28px ${MONO}`;
  const num = `#${pad(info.logNo, 4)}`;
  g.fillStyle = '#e2b866';
  g.fillText(num, CW - 64, 92);
  const nw = g.measureText(num).width;
  g.fillStyle = '#8fa9b8';
  g.fillText('OBSERVATION LOG ', CW - 64 - nw, 92);

  // ---- photo (taped)
  const pw = 860;
  const ph = Math.round((pw * 9) / 16);
  const pcx = CW / 2;
  const pcy = 124 + ph / 2;
  g.save();
  g.translate(pcx, pcy);
  g.rotate(-0.012);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(-pw / 2 + 8, -ph / 2 + 12, pw, ph);
  g.fillStyle = '#d9d6cc';
  g.fillRect(-pw / 2 - 10, -ph / 2 - 10, pw + 20, ph + 20);
  g.drawImage(info.photo, -pw / 2, -ph / 2, pw, ph);
  // finder overlay
  g.strokeStyle = 'rgba(220,240,248,0.75)';
  g.lineWidth = 2;
  const m = 26;
  const bl = 44;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = (sx * pw) / 2 - sx * m;
    const cy = (sy * ph) / 2 - sy * m;
    g.beginPath();
    g.moveTo(cx, cy - sy * bl);
    g.lineTo(cx, cy);
    g.lineTo(cx - sx * bl, cy);
    g.stroke();
  }
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(220,240,248,0.45)';
  for (let i = -30; i <= 30; i++) {
    const x = i * 9;
    const len = i % 5 === 0 ? 12 : 6;
    g.beginPath();
    g.moveTo(x, -ph / 2 + 14);
    g.lineTo(x, -ph / 2 + 14 + len);
    g.moveTo(x, ph / 2 - 14);
    g.lineTo(x, ph / 2 - 14 - len);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-14, 0);
  g.lineTo(14, 0);
  g.moveTo(0, -14);
  g.lineTo(0, 14);
  g.stroke();
  g.fillStyle = '#ff4a3d';
  g.shadowColor = 'rgba(255,60,40,0.8)';
  g.shadowBlur = 12;
  g.beginPath();
  g.arc(-pw / 2 + 62, -ph / 2 + 62, 9, 0, Math.PI * 2);
  g.fill();
  g.font = `700 30px ${MONO}`;
  g.textAlign = 'left';
  g.fillText('REC', -pw / 2 + 80, -ph / 2 + 73);
  g.shadowBlur = 0;
  g.font = `400 20px ${MONO}`;
  g.fillStyle = 'rgba(225,240,248,0.85)';
  g.fillText(`${info.area}  DEPTH ${info.depth}m`, -pw / 2 + 50, ph / 2 - 40);
  g.textAlign = 'right';
  g.fillText(`${fmtDate(info.date)} ${fmtTime(info.date)}`, pw / 2 - 50, ph / 2 - 40);
  tape(g, -pw / 2 + 10, -ph / 2 + 6, -0.75);
  tape(g, pw / 2 - 10, -ph / 2 + 6, 0.75);
  tape(g, pw / 2 - 10, ph / 2 - 6, -0.75);
  tape(g, -pw / 2 + 10, ph / 2 - 6, 0.72);
  g.restore();

  // ---- report
  let y = 124 + ph + 70;
  g.textAlign = 'left';
  g.fillStyle = '#ece6d4';
  g.font = `700 40px ${JP}`;
  g.fillText('海洋観測報告書', 64, y);
  g.textAlign = 'right';
  g.font = `400 20px ${MONO}`;
  g.fillStyle = '#7f9aab';
  g.fillText('MARINE OBSERVATION REPORT', CW - 64, y);
  y += 20;
  g.fillStyle = 'rgba(236,230,212,0.7)';
  g.fillRect(64, y, CW - 128, 2);

  const rowLine = (yy: number) => {
    g.fillStyle = 'rgba(150,190,210,0.25)';
    g.fillRect(64, yy, CW - 128, 1);
  };
  const label = (txt: string, en: string, yy: number) => {
    g.textAlign = 'left';
    g.fillStyle = '#9db6c4';
    g.font = `500 26px ${JP}`;
    g.fillText(txt, 80, yy);
    g.font = `400 15px ${MONO}`;
    g.fillStyle = '#5f7c8e';
    g.fillText(en, 80, yy + 22);
  };
  const VX = 300;
  g.fillStyle = 'rgba(150,190,210,0.25)';
  g.fillRect(VX - 24, y + 2, 1, 436);

  // 分類
  let ry = y + 52;
  label('分類', 'CLASS', ry);
  g.textAlign = 'left';
  g.fillStyle = '#f3eee0';
  g.font = `900 44px ${JP}`;
  g.fillText(sp.name, VX, ry + 8);
  const nmW = g.measureText(sp.name).width;
  g.font = `700 24px ${JP}`;
  g.fillStyle = '#f2c94c';
  g.fillText(sp.rare ? '【未確認 / ' : '【未確認】', VX + nmW + 24, ry + 4);
  if (sp.rare) {
    const w1 = g.measureText('【未確認 / ').width;
    g.fillStyle = '#ff5a43';
    g.font = `700 24px ${MONO}`;
    g.fillText('GIANT CLASS', VX + nmW + 24 + w1, ry + 4);
    const w2 = g.measureText('GIANT CLASS').width;
    g.font = `700 24px ${JP}`;
    g.fillStyle = '#f2c94c';
    g.fillText('】', VX + nmW + 24 + w1 + w2, ry + 4);
  }
  ry += 32;
  rowLine(ry);

  // 推定体長
  ry += 84;
  label('推定体長', 'EST. LENGTH', ry - 26);
  g.save();
  g.fillStyle = '#fbf5e4';
  g.shadowColor = 'rgba(255,240,200,0.35)';
  g.shadowBlur = 18;
  g.font = `700 96px ${MONO}`;
  g.fillText(sizeStr, VX - 4, ry);
  const sw = g.measureText(sizeStr).width;
  g.font = `700 52px ${MONO}`;
  g.fillText('m', VX + sw + 4, ry);
  g.restore();
  const stampX = VX + sw + 90;
  if (info.isMax) stamp(g, stampX, ry - 18, '[ 最大 ]', '#d9472b');
  else if (info.isMin) stamp(g, stampX, ry - 18, '[ 最小 ]', '#d9472b');
  else if (info.isNew) stamp(g, stampX, ry - 18, '[ 初記録 ]', '#c99a4a');
  ry += 26;
  rowLine(ry);

  // 観測海域
  ry += 46;
  label('観測海域', 'AREA', ry - 6);
  g.textAlign = 'left';
  g.fillStyle = '#e8e2d0';
  g.font = `700 36px ${MONO}`;
  g.fillText(info.area, VX, ry);
  const aw = g.measureText(info.area).width;
  g.font = `500 30px ${JP}`;
  g.fillText(` ／ 水深 ${info.depth}m`, VX + aw, ry);
  ry += 26;
  rowLine(ry);

  // 観測数
  ry += 46;
  label('観測数', 'COUNT', ry - 6);
  g.fillStyle = '#e8e2d0';
  g.font = `700 36px ${MONO}`;
  const cs = String(info.count);
  g.fillText(cs, VX, ry);
  const cw = g.measureText(cs).width;
  g.font = `500 30px ${JP}`;
  g.fillText(' 回目', VX + cw, ry);
  ry += 26;
  rowLine(ry);

  // 所見
  ry += 46;
  label('所見', 'NOTES', ry - 6);
  g.fillStyle = '#d9d3c2';
  g.font = `400 27px ${JP}`;
  const lines = wrapText(g, info.note, CW - 64 - VX - 16).slice(0, 2);
  lines.forEach((l, i) => g.fillText(l, VX, ry + i * 40));
  ry += 56;
  g.fillStyle = 'rgba(236,230,212,0.7)';
  g.fillRect(64, ry, CW - 128, 2);

  // ---- size comparison
  ry += 40;
  g.fillStyle = '#5d7586';
  g.fillRect(64, ry - 26, 6, 32);
  g.textAlign = 'left';
  g.fillStyle = '#a9c0cd';
  g.font = `500 26px ${JP}`;
  g.fillText('サイズ比較', 84, ry);
  g.textAlign = 'right';
  g.font = `400 20px ${MONO}`;
  g.fillStyle = '#7f9aab';
  g.fillText('SIZE COMPARISON', CW - 64, ry);

  const zoneTop = ry + 20;
  const zoneH = CH - 92 - zoneTop - 70;
  const pose = straightPose(sp, info.size);
  const polys = pose.polys(0);
  const bb = bbox(polys);
  const gap = 46;
  const availW = CW - 128 - 40 - gap;
  const ppm = Math.min(availW / (10 + bb.w), zoneH / Math.max(bb.h, 4));
  const cy = zoneTop + zoneH / 2;
  const shipX = 84;
  const tgtX = shipX + 10 * ppm + gap;

  g.save();
  g.translate(shipX + 5 * ppm, cy);
  g.scale(ppm, ppm);
  drawBoat(g, 0, 0, Math.PI, { flat: 'rgba(200,215,222,0.9)', stroke: 'rgba(240,250,255,0.9)', lw: 1.5 / ppm });
  g.restore();

  g.save();
  g.translate(tgtX - bb.x0 * ppm, cy - (bb.y0 + bb.h / 2) * ppm);
  g.scale(ppm, ppm);
  tracePolys(g, polys);
  g.fillStyle = 'rgba(95,140,165,0.45)';
  g.fill();
  g.strokeStyle = 'rgba(150,215,235,0.85)';
  g.lineWidth = 2 / ppm;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();

  const brY = zoneTop + zoneH + 10;
  const bracket = (x0: number, x1: number) => {
    g.strokeStyle = 'rgba(200,220,230,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, brY - 12);
    g.lineTo(x0, brY);
    g.lineTo(x1, brY);
    g.lineTo(x1, brY - 12);
    g.stroke();
  };
  bracket(shipX, shipX + 10 * ppm);
  bracket(tgtX, tgtX + bb.w * ppm);
  const tag = (x: number, a: string, b: string, align: CanvasTextAlign) => {
    g.textAlign = 'left';
    g.font = `700 26px ${MONO}`;
    const wa = g.measureText(a).width;
    g.font = `400 26px ${MONO}`;
    const wb = g.measureText(b).width;
    const start = align === 'center' ? x - (wa + wb) / 2 : x;
    g.font = `700 26px ${MONO}`;
    g.fillStyle = '#e8eef0';
    g.fillText(a, start, brY + 40);
    g.font = `400 26px ${MONO}`;
    g.fillStyle = '#d7b27a';
    g.fillText(b, start + wa, brY + 40);
  };
  tag(shipX - 8, 'SHIP ', '(10m)', 'left');
  tag(tgtX + (bb.w * ppm) / 2, 'TARGET ', `(${sizeStr}m)`, 'center');

  // ---- footer
  const fy = CH - 92;
  g.fillStyle = 'rgba(150,190,210,0.3)';
  g.fillRect(64, fy, CW - 128, 1);
  g.textAlign = 'left';
  g.fillStyle = '#cfe0e8';
  g.font = `700 28px ${JP}`;
  g.fillText(title, 64, fy + 46);
  g.textAlign = 'right';
  g.font = `400 20px ${MONO}`;
  g.fillStyle = '#7f9aab';
  g.fillText(`${fmtDate(info.date)} / SENSOR: HIGH`, CW - 64, fy + 44);

  return C;
}
