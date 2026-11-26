// Ember Strait: the aircraft, drawn as shaded polygons. A light prop plane
// in orange and cream: tapered fuselage with a dark stripe, wings with
// dihedral and coloured tip lights, a striped tail, a spinning prop disc and
// landing gear that shows when it is down. In chase view the plane is drawn
// from behind, nose away from the camera, big enough to read at a glance.
import { PALETTE } from './config.js';

// Draw the plane in chase view, centred at (cx, cy) on `ctx`.
// `len` is the fuselage length in pixels (about 24% of frame height).
// `bank` and `pitch` tilt it; `time` spins the prop; `gearDown` shows gear.
export function drawChasePlane(ctx, cx, cy, len, bank, pitch, time, gearDown) {
  const w = len * 0.85; // wingspan: wide enough to read as a built plane
  const noseLift = -pitch * 1.1; // nose rises on screen when pitching up
  ctx.save();
  ctx.translate(cx, cy + noseLift * 0.3);
  ctx.rotate((bank * Math.PI) / 180);
  ctx.translate(0, -noseLift * 0.3);

  const fusTop = -len * 0.52; // nose, away from the camera
  const fusBottom = len * 0.48; // tail, toward the camera
  const tailW = len * 0.11;
  const noseW = len * 0.05;

  // Prop disc: a broad translucent ellipse at the nose, spokes blurring as
  // it spins, so the engine reads even from directly behind.
  const propR = len * 0.34;
  const propY = fusTop - len * 0.03;
  ctx.save();
  ctx.translate(0, propY);
  ctx.scale(1, 0.34);
  ctx.fillStyle = 'rgba(240, 244, 248, 0.30)';
  ctx.beginPath();
  ctx.arc(0, 0, propR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    const a = time * 9 + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * propR * 0.15, Math.sin(a) * propR * 0.15);
    ctx.lineTo(Math.cos(a) * propR, Math.sin(a) * propR);
    ctx.stroke();
  }
  ctx.restore();
  // Spinner cone.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.ellipse(0, propY, len * 0.04, len * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wings: broad cream wings, low on the fuselage, dihedral tips rising,
  // orange tips, nav lights. Drawn first so the fuselage sits on top.
  drawWing(ctx, -1, len, w);
  drawWing(ctx, 1, len, w);

  // Tailplane, wide and level, then the vertical fin with its orange stripe.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.strokeStyle = 'rgba(29, 53, 87, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-w * 0.40, fusBottom - len * 0.12);
  ctx.lineTo(-w * 0.12, fusBottom - len * 0.02);
  ctx.lineTo(w * 0.12, fusBottom - len * 0.02);
  ctx.lineTo(w * 0.40, fusBottom - len * 0.12);
  ctx.lineTo(w * 0.36, fusBottom - len * 0.01);
  ctx.lineTo(-w * 0.36, fusBottom - len * 0.01);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuselage: orange all the way, tapering to the nose, with a narrow cream
  // belly wedge low down. From behind, the orange is what the eye catches.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(-tailW, fusBottom);
  ctx.lineTo(-noseW, fusTop);
  ctx.lineTo(noseW, fusTop);
  ctx.lineTo(tailW, fusBottom);
  ctx.closePath();
  ctx.fill();
  // Belly shading: a slim cream wedge along the lower fuselage only.
  ctx.fillStyle = PALETTE.planeBelly;
  ctx.beginPath();
  ctx.moveTo(-tailW * 0.55, fusBottom);
  ctx.lineTo(-noseW * 0.5, fusTop + len * 0.30);
  ctx.lineTo(noseW * 0.5, fusTop + len * 0.30);
  ctx.lineTo(tailW * 0.55, fusBottom);
  ctx.closePath();
  ctx.fill();
  // Dark cheatline stripe down each side.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-tailW * 0.92, fusTop + len * 0.16, tailW * 0.16, len * 0.52);
  ctx.fillRect(tailW * 0.76, fusTop + len * 0.16, tailW * 0.16, len * 0.52);
  // Canopy: dark glass just behind the nose.
  ctx.fillStyle = '#16283e';
  ctx.beginPath();
  ctx.moveTo(-noseW * 1.5, fusTop + len * 0.10);
  ctx.lineTo(noseW * 1.5, fusTop + len * 0.10);
  ctx.lineTo(tailW * 0.55, fusTop + len * 0.30);
  ctx.lineTo(-tailW * 0.55, fusTop + len * 0.30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(-noseW * 0.9, fusTop + len * 0.13, noseW * 0.5, len * 0.10);

  // Vertical fin: tall, orange, with a white stripe, above the tail.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(0, fusBottom - len * 0.02);
  ctx.lineTo(-tailW * 0.62, fusBottom + len * 0.22);
  ctx.lineTo(tailW * 0.62, fusBottom + len * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6ead2';
  ctx.beginPath();
  ctx.moveTo(0, fusBottom + len * 0.04);
  ctx.lineTo(-tailW * 0.42, fusBottom + len * 0.17);
  ctx.lineTo(tailW * 0.42, fusBottom + len * 0.17);
  ctx.closePath();
  ctx.fill();
  // Tail light: a small red dot at the very tail.
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(0, fusBottom + len * 0.20, 3, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear: two legs and wheels, only when it is down.
  if (gearDown) {
    ctx.strokeStyle = '#22282e';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * tailW * 0.55, fusBottom - len * 0.06);
      ctx.lineTo(side * tailW * 0.95, fusBottom + len * 0.10);
      ctx.stroke();
      ctx.fillStyle = '#1a1d20';
      ctx.beginPath();
      ctx.arc(side * tailW * 0.95, fusBottom + len * 0.13, len * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWing(ctx, side, len, w) {
  const rootY = len * 0.02; // low wing, near the belly
  const tipY = -len * 0.12; // dihedral: tips sit higher than the root
  const tipX = side * w * 0.5;
  const rootX = side * len * 0.08;
  ctx.fillStyle = PALETTE.planeWing;
  ctx.strokeStyle = 'rgba(29, 53, 87, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY - len * 0.075);
  ctx.lineTo(tipX, tipY - len * 0.06);
  ctx.lineTo(tipX, tipY + len * 0.05);
  ctx.lineTo(rootX, rootY + len * 0.095);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Orange tip and its navigation light: red on the left, green on the right.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(side * w * 0.43, tipY - len * 0.063);
  ctx.lineTo(tipX, tipY - len * 0.06);
  ctx.lineTo(tipX, tipY + len * 0.05);
  ctx.lineTo(side * w * 0.43, tipY + len * 0.047);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = side < 0 ? '#ff3b30' : '#2fd44f';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
  ctx.fill();
}

// The prop disc as seen from the cockpit: a modest spinning blur ahead,
// with the nose cowl at the bottom of the windscreen.
export function drawCockpitProp(ctx, cx, cy, radius, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(230, 238, 245, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    const a = time * 11 + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.2, Math.sin(a) * radius * 0.2);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.92, radius * 0.42, radius * 0.16, 0, Math.PI, 0);
  ctx.fill();
}
