/** Player boat (10m), drawn in meters at (x, y) facing angle a. */
function hull(g: CanvasRenderingContext2D) {
  g.beginPath();
  g.moveTo(5.2, 0);
  g.quadraticCurveTo(3.6, 1.85, 0.8, 1.85);
  g.lineTo(-4.7, 1.7);
  g.quadraticCurveTo(-5, 1.7, -5, 1.4);
  g.lineTo(-5, -1.4);
  g.quadraticCurveTo(-5, -1.7, -4.7, -1.7);
  g.lineTo(0.8, -1.85);
  g.quadraticCurveTo(3.6, -1.85, 5.2, 0);
  g.closePath();
}

export function drawBoat(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: number,
  opts: { shadow?: boolean; flat?: string; stroke?: string; lw?: number } = {},
) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (opts.flat) {
    hull(g);
    g.fillStyle = opts.flat;
    g.fill();
    if (opts.stroke) {
      g.strokeStyle = opts.stroke;
      g.lineWidth = opts.lw ?? 0.2;
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(-1.4, -1.0, 2.6, 2.0);
    g.restore();
    return;
  }
  if (opts.shadow) {
    g.save();
    g.translate(0.5, 0.8);
    g.scale(1.04, 1.08);
    hull(g);
    g.fillStyle = 'rgba(0,8,18,0.35)';
    g.fill();
    g.restore();
  }
  hull(g);
  g.fillStyle = '#e9eef0';
  g.fill();
  g.strokeStyle = '#7f939e';
  g.lineWidth = 0.16;
  g.stroke();
  g.save();
  g.translate(-0.4, 0);
  g.scale(0.8, 0.72);
  hull(g);
  g.fillStyle = '#8d9ba4';
  g.fill();
  g.restore();
  g.fillStyle = '#f4f7f8';
  g.fillRect(-1.4, -1.05, 2.6, 2.1);
  g.strokeStyle = '#5d6f79';
  g.lineWidth = 0.1;
  g.strokeRect(-1.4, -1.05, 2.6, 2.1);
  g.fillStyle = '#3a4a55';
  g.fillRect(1.0, -0.95, 0.22, 1.9);
  g.beginPath();
  g.arc(-3, 0, 0.35, 0, Math.PI * 2);
  g.fillStyle = '#22303a';
  g.fill();
  g.restore();
}
