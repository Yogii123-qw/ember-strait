// Ember Strait: the cockpit. In cockpit view the windscreen shows the world
// and the lower half is a lit instrument panel: the six-pack (artificial
// horizon, airspeed, altimeter, heading, vertical speed, turn coordinator),
// a yoke, a throttle quadrant and the prop disc ahead. The gauges are drawn
// live from the plane state, so they read as flown, not painted on.
import { PALETTE, clamp, degToRad } from './config.js';
import { altitudeAglFt } from './physics.js';
import { drawCockpitProp } from './aircraft.js';

function gaugeFace(ctx, x, y, r, label) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#10161f';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `600 ${Math.round(r * 0.24)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, r + r * 0.34);
  ctx.restore();
}

function needle(ctx, x, y, r, angle, color, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.18);
  ctx.lineTo(0, -r * 0.68);
  ctx.stroke();
  ctx.restore();
}

function dialText(ctx, x, y, text, size, color) {
  ctx.fillStyle = color || '#eaf6ff';
  ctx.font = `700 ${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Artificial horizon: blue sky over brown ground, rolled with the bank and
// shifted with the pitch, with a fixed amber aircraft symbol on top.
function drawHorizon(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'ATT');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(degToRad(plane.bank));
  const pitchShift = clamp(plane.pitch, -25, 25) * (r / 28);
  ctx.fillStyle = '#2f7fc4';
  ctx.fillRect(-r, -r - pitchShift, r * 2, r + pitchShift);
  ctx.fillStyle = '#8a5a30';
  ctx.fillRect(-r, -pitchShift, r * 2, r + pitchShift);
  ctx.strokeStyle = '#eaf6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -pitchShift);
  ctx.lineTo(r, -pitchShift);
  ctx.stroke();
  ctx.restore();
  // Fixed wings symbol.
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y);
  ctx.lineTo(x - r * 0.12, y);
  ctx.moveTo(x + r * 0.12, y);
  ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAirspeed(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'AIRSPEED');
  for (let v = 0; v <= 200; v += 20) {
    const a = degToRad(-120 + (v / 200) * 240);
    const tx = x + Math.sin(a) * r * 0.68;
    const ty = y - Math.cos(a) * r * 0.68;
    dialText(ctx, tx, ty, String(v), Math.round(r * 0.2), '#9fb6c8');
  }
  const a = degToRad(-120 + (clamp(plane.speed, 0, 200) / 200) * 240);
  needle(ctx, x, y, r, a, '#ff5a4e', 3);
  dialText(ctx, x, y + r * 0.42, `${Math.round(plane.speed)}`, Math.round(r * 0.34));
}

function drawAltimeter(ctx, x, y, r, plane, ground) {
  gaugeFace(ctx, x, y, r, 'ALT');
  const alt = altitudeAglFt(plane, ground);
  for (let v = 0; v < 10; v += 1) {
    const a = degToRad((v / 10) * 360);
    const tx = x + Math.sin(a) * r * 0.68;
    const ty = y - Math.cos(a) * r * 0.68;
    dialText(ctx, tx, ty, String(v), Math.round(r * 0.22), '#9fb6c8');
  }
  const a = degToRad(((alt % 1000) / 1000) * 360);
  needle(ctx, x, y, r, a, '#eaf6ff', 3);
  dialText(ctx, x, y + r * 0.42, `${alt}`, Math.round(r * 0.3));
}

function drawHeading(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'HDG');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(degToRad(-plane.heading));
  const labels = ['N', 'E', 'S', 'W'];
  for (let d = 0; d < 360; d += 30) {
    const a = degToRad(d);
    const tx = Math.sin(a) * r * 0.66;
    const ty = -Math.cos(a) * r * 0.66;
    ctx.fillStyle = d % 90 === 0 ? '#ffb02e' : '#9fb6c8';
    ctx.font = `700 ${Math.round(r * 0.19)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d % 90 === 0 ? labels[d / 90] : String(d), tx, ty);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(x, y - r + 4);
  ctx.lineTo(x - 6, y - r + 16);
  ctx.lineTo(x + 6, y - r + 16);
  ctx.closePath();
  ctx.fill();
  dialText(ctx, x, y + r * 0.42, `${Math.round(plane.heading)}`, Math.round(r * 0.3));
}

function drawVsi(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'V/S');
  const vs = clamp(plane.verticalSpeed, -2000, 2000);
  const a = degToRad((vs / 2000) * 120);
  needle(ctx, x, y, r, a, '#37d67a', 3);
  dialText(ctx, x, y + r * 0.42, `${Math.round(plane.verticalSpeed)}`, Math.round(r * 0.26));
}

function drawTurn(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'TURN');
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath();
  ctx.arc(clamp(-plane.bank / 66, -1, 1) * r * 0.5, -r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
  dialText(ctx, x, y + r * 0.42, `${Math.round(plane.bank)}`, Math.round(r * 0.3));
}

// Draw the full cockpit over the world frame: windscreen frame, prop disc,
// panel with the six-pack, yoke and throttle quadrant.
export function drawCockpit(ctx, w, h, plane, ground, time) {
  // Windscreen pillars and top frame: narrow, so the world stays visible.
  ctx.fillStyle = '#232e3a';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.035, 0);
  ctx.lineTo(w * 0.075, h * 0.52);
  ctx.lineTo(w * 0.03, h * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w * 0.965, 0);
  ctx.lineTo(w * 0.925, h * 0.52);
  ctx.lineTo(w * 0.97, h * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.035);

  // Prop disc ahead, centred on the windscreen, modest in size.
  drawCockpitProp(ctx, w / 2, h * 0.30, h * 0.12, time);

  // Instrument panel.
  const panelTop = h * 0.56;
  ctx.fillStyle = 'rgba(12, 18, 26, 0.97)';
  ctx.fillRect(0, panelTop, w, h - panelTop);
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelTop);
  ctx.lineTo(w, panelTop);
  ctx.stroke();

  // Six-pack, spread across the left two thirds of the panel so the HUD
  // mission panel on the right never covers a gauge.
  const r = 46;
  const x0 = w * 0.07;
  const x1 = w * 0.70;
  const stepX = (x1 - x0) / 5;
  const cy = panelTop + (h - panelTop) * 0.42;
  drawHorizon(ctx, x0 + stepX * 0, cy, r, plane);
  drawAirspeed(ctx, x0 + stepX * 1, cy, r, plane);
  drawAltimeter(ctx, x0 + stepX * 2, cy, r, plane, ground);
  drawHeading(ctx, x0 + stepX * 3, cy, r, plane);
  drawVsi(ctx, x0 + stepX * 4, cy, r, plane);
  drawTurn(ctx, x0 + stepX * 5, cy, r, plane);

  // Yoke, centred under the six-pack, tilted with the bank.
  ctx.save();
  ctx.translate(w * 0.38, h - 34);
  ctx.rotate(degToRad(clamp(plane.bank, -30, 30) * 0.4));
  ctx.strokeStyle = '#c8d2dc';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-56, -34);
  ctx.lineTo(-56, 4);
  ctx.lineTo(56, 4);
  ctx.lineTo(56, -34);
  ctx.stroke();
  ctx.strokeStyle = '#8a97a5';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(0, 34);
  ctx.stroke();
  ctx.restore();

  // Throttle quadrant, bottom right of the panel under the gauges: lever
  // position follows throttle, gear state beside it. It sits clear of the
  // HUD throttle panel on the left and the mission panel on the right.
  const qx = w * 0.60;
  const qy = h - 104;
  ctx.fillStyle = '#0a0f16';
  ctx.fillRect(qx, qy, 34, 88);
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.strokeRect(qx, qy, 34, 88);
  const leverY = qy + 80 - plane.throttle * 70;
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(qx + 17, qy + 80);
  ctx.lineTo(qx + 17, leverY);
  ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath();
  ctx.arc(qx + 17, leverY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb6c8';
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('THR', qx + 42, qy + 20);
  ctx.fillText('GEAR', qx + 42, qy + 44);
  ctx.fillStyle = plane.gear ? '#37d67a' : '#ffb02e';
  ctx.fillText(plane.gear ? 'DOWN' : 'UP', qx + 42, qy + 62);
}
