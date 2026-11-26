// Ember Strait: the HUD. Drawn on its own overlay canvas stacked above the
// world canvas, so no cloud, hill or ring can ever cover it. Big numbers for
// speed and altitude, a heading tape with cardinal labels across the top,
// throttle and fuel bars (fuel clamped to 0..100 and shown as a whole
// percent), the mission panel, a pointer to the next ring, and the warnings
// a pilot actually needs: stall, low fuel, gear and flaps.
import { PALETTE, fuelPercent, clamp, headingDiff } from './config.js';
import { altitudeAglFt, bearingTo } from './physics.js';

const FONT = 'monospace';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = 'rgba(234,246,255,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 10);
}

// Heading tape across the top: cardinal letters, ticks every 15 degrees,
// the current heading boxed in the middle. Never covered: it lives on the
// overlay canvas, above every world object.
function drawHeadingTape(ctx, w, heading) {
  const tapeH = 44;
  const cx = w / 2;
  panel(ctx, cx - 340, 10, 680, tapeH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 340, 10, 680, tapeH);
  ctx.clip();
  const pxPerDeg = 4.2;
  const labels = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  for (let d = -60; d <= 60; d += 5) {
    let deg = Math.round(heading + d);
    deg = ((deg % 360) + 360) % 360;
    const x = cx + d * pxPerDeg;
    const major = deg % 15 === 0;
    ctx.strokeStyle = major ? '#eaf6ff' : 'rgba(234,246,255,0.45)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, major ? 34 : 28);
    ctx.stroke();
    if (deg % 30 === 0 && Math.abs(d) > 12) {
      ctx.fillStyle = labels[deg] ? PALETTE.hudAmber : '#c8d8e6';
      ctx.font = `700 ${labels[deg] ? 17 : 13}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(labels[deg] || String(deg).padStart(3, '0'), x, 36);
    }
  }
  ctx.restore();
  // Centre marker: current heading, boxed in amber so it reads on the dark tape.
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx, 10);
  ctx.lineTo(cx - 8, 2);
  ctx.lineTo(cx + 8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hdg = `${Math.round(heading)}`.padStart(3, '0');
  ctx.fillText(hdg, cx, 46);
}

// Draw the full HUD frame. `s` is the game state the HUD reads.
export function drawHud(ctx, w, h, s) {
  ctx.clearRect(0, 0, w, h);
  const plane = s.plane;
  const ground = s.ground;
  const alt = altitudeAglFt(plane, ground);
  const fuel = fuelPercent(plane.fuel);

  drawHeadingTape(ctx, w, plane.heading);

  // Speed, top left. Altitude, top right. Big, tabular, readable at a glance.
  panel(ctx, 16, 10, 190, 64);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SPEED', 28, 18);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(`${Math.round(plane.speed)}`, 28, 32);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#9fb6c8';
  ctx.fillText('kt', 28 + ctx.measureText(`${Math.round(plane.speed)}`).width + 34, 46);

  panel(ctx, w - 206, 10, 190, 64);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('ALTITUDE', w - 194, 18);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(`${alt}`, w - 194, 32);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#9fb6c8';
  ctx.fillText('ft AGL', w - 194 + ctx.measureText(`${alt}`).width + 34, 46);

  // Throttle and fuel, bottom left. Fuel is a whole percent, never over 100.
  const bx = 16;
  const by = h - 96;
  panel(ctx, bx, by, 250, 84);
  bar(ctx, bx + 14, by + 30, 222, 12, plane.throttle, '#37d67a', 'THROTTLE');
  const fuelColor = fuel > 25 ? '#37d67a' : fuel > 10 ? '#ffb02e' : '#ff5a4e';
  bar(ctx, bx + 14, by + 62, 222, 12, fuel / 100, fuelColor, `FUEL ${fuel}%`);
  if (fuel <= 10) {
    ctx.fillStyle = fuelColor;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('LOW FUEL', bx + 150, by + 30);
  }

  // Mission panel, bottom right: goal, progress, score, clock.
  const mx = w - 266;
  const my = h - 132;
  panel(ctx, mx, my, 250, 120);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(s.mission.name.toUpperCase(), mx + 14, my + 10);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `600 14px ${FONT}`;
  const progress = s.missionDone
    ? 'COMPLETE'
    : s.ringsTotal > 0
      ? `RINGS ${s.ringsHit}/${s.ringsTotal}`
      : `SCORE ${s.score}`;
  ctx.fillText(progress, mx + 14, my + 34);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`SCORE ${s.score}`, mx + 14, my + 58);
  if (s.timeLeft > 0) {
    const t = Math.max(0, Math.ceil(s.timeLeft));
    ctx.fillStyle = t < 30 ? PALETTE.hudRed : PALETTE.hud;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`TIME ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, mx + 14, my + 80);
  }
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(`BEST ${s.best}`, mx + 14, my + 100);

  // Gear and flaps indicators, above the mission panel. The cockpit view
  // already shows them on its throttle quadrant, so they stay out of it.
  if (!s.cockpit) {
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`GEAR ${plane.gear ? 'DOWN' : 'UP'}`, w - 16, my - 34);
    ctx.fillText(`FLAPS ${plane.flaps ? 'DOWN' : 'UP'}`, w - 16, my - 14);
  }

  // Next-ring pointer: a small chip under the heading tape, with an arrow
  // that turns toward the ring and the distance. It never sits on the world,
  // so it can never cover the ring it points at.
  if (s.nextRing && !s.missionDone && s.screen !== 'title') {
    const { diff, dist } = bearingTo(plane, s.nextRing.x, s.nextRing.z);
    const chipX = w / 2 - 105;
    const chipY = 62;
    panel(ctx, chipX, chipY, 210, 34);
    const ax = chipX + 24;
    const ay = chipY + 17;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate((diff * Math.PI) / 180);
    ctx.fillStyle = Math.abs(diff) < 12 ? PALETTE.hudGreen : PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 7);
    ctx.lineTo(0, 2);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const kind = s.mission.id === 'canyon' ? 'GATE' : 'RING';
    ctx.fillText(`${kind} ${Math.round(dist)} m`, chipX + 44, ay);
  }

  // Stall warning: big, flashing, impossible to miss.
  if (plane.stalled && s.screen === 'play') {
    const blink = Math.floor(s.time * 4) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.hudRed;
      ctx.font = `700 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('STALL: NOSE DOWN, FULL THROTTLE', w / 2, h * 0.30);
    }
  }

  // Damage bar, under the heading tape when the airframe is hurt.
  if (plane.damage > 0) {
    const dx = w / 2 - 110;
    const dy = 64;
    ctx.fillStyle = 'rgba(255,90,78,0.25)';
    ctx.fillRect(dx, dy, 220, 10);
    ctx.fillStyle = PALETTE.hudRed;
    ctx.fillRect(dx, dy, 220 * clamp(plane.damage / 100, 0, 1), 10);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`DAMAGE ${Math.round(plane.damage)}%`, w / 2, dy + 24);
  }

  // Message line, centre bottom: what just happened, or what to do next.
  if (s.message) {
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.message, w / 2, h - 14);
  }
}

// Title screen, drawn on the HUD canvas over the world backdrop.
export function drawTitle(ctx, w, h, best) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(6, 12, 20, 0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ead2';
  ctx.font = `700 84px ${FONT}`;
  ctx.fillText('EMBER STRAIT', w / 2, h * 0.30);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('A VOLCANIC ISLAND FLIGHT GAME', w / 2, h * 0.30 + 40);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('1  Ring Run          2  Canyon Time Trial          3  Island Landing', w / 2, h * 0.48);
  ctx.fillStyle = '#c8d8e6';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('Arrows fly  -  W/S throttle  -  G gear  -  F flaps  -  C cockpit  -  P pause  -  M mute', w / 2, h * 0.58);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(`BEST SCORE ${best}`, w / 2, h * 0.66);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('Press 1, 2 or 3 to fly', w / 2, h * 0.74);
}

// End screen: crashed, landed, or mission complete.
export function drawEnd(ctx, w, h, title, lines) {
  ctx.fillStyle = 'rgba(6, 12, 20, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ead2';
  ctx.font = `700 56px ${FONT}`;
  ctx.fillText(title, w / 2, h * 0.34);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = `600 22px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, h * 0.34 + 48 + i * 34);
  });
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('Press R to fly again, or 1 / 2 / 3 for another mission', w / 2, h * 0.34 + 48 + lines.length * 34 + 30);
}
