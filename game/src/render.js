// Ember Strait: the renderer. A hand-rolled pseudo-3D view on a plain 2D
// canvas: sky gradient and sun, a turquoise sea with sparkle, the island
// mesh painted back to front, the runway, the town, the pines, the
// lighthouse, the rings, and soft clouds that live only in the upper sky.
// Nothing in the world ever draws over the HUD: the HUD is a separate
// canvas stacked above this one.
import { PALETTE, WORLD, clamp, degToRad } from './config.js';
import { heightAt, meshHeight, terrainKind } from './world.js';
import { drawChasePlane } from './aircraft.js';

const FOV = 62; // degrees, vertical
const CHASE_DIST = 26; // metres behind the plane
const CHASE_HEIGHT = 7; // metres above the plane

const KIND_COLORS = {
  sand: '#e3cd9a',
  wetSand: '#c9ad72',
  grassLow: '#5d8a44',
  grassHigh: '#7fae5c',
  forest: '#2c6b3c',
  rock: '#7d7468',
  basalt: '#33302d',
  crater: '#ff7a1a',
  lava: '#c23a0e',
};

// Build a camera from the plane: chase position behind it, looking forward
// along its heading with a little of its bank, so the view never fights.
export function makeCamera(plane, cockpit) {
  const headingRad = degToRad(plane.heading);
  const pitchRad = degToRad(plane.pitch);
  const fx = Math.sin(headingRad) * Math.cos(pitchRad);
  const fz = Math.cos(headingRad) * Math.cos(pitchRad);
  const fy = Math.sin(pitchRad);
  let cx = plane.x;
  let cy = plane.y;
  let cz = plane.z;
  let bank = 0;
  if (cockpit) {
    cx += fx * 2.2;
    cy += 1.1;
    cz += fz * 2.2;
    bank = plane.bank * 0.35;
  } else {
    cx -= fx * CHASE_DIST;
    cy = plane.y + CHASE_HEIGHT;
    cz -= fz * CHASE_DIST;
    bank = plane.bank * 0.45;
  }
  // Basis: forward, right, up (rolled by the bank).
  const bankRad = degToRad(bank);
  const rx = Math.cos(headingRad);
  const rz = -Math.sin(headingRad);
  const cosB = Math.cos(bankRad);
  const sinB = Math.sin(bankRad);
  const right = { x: rx * cosB, y: sinB, z: rz * cosB };
  const up = { x: -rx * sinB, y: cosB, z: -rz * sinB };
  return {
    x: cx,
    y: cy,
    z: cz,
    fx,
    fy,
    fz,
    right,
    up,
    bank,
  };
}

// Project a world point to screen space. Returns null behind the camera.
export function project(cam, px, py, pz, w, h) {
  const dx = px - cam.x;
  const dy = py - cam.y;
  const dz = pz - cam.z;
  const fwd = dx * cam.fx + dy * cam.fy + dz * cam.fz;
  if (fwd < 4) return null;
  const rx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const ry = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  const f = (h / 2) / Math.tan(degToRad(FOV / 2));
  return { x: w / 2 + (rx * f) / fwd, y: h / 2 - (ry * f) / fwd, d: fwd, s: f / fwd };
}

function shade(color, light) {
  const n = parseInt(color.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * light), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * light), 0, 255);
  const b = clamp(Math.round((n & 255) * light), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Draw the whole world frame. `view` carries plane, mesh, town, trees,
// rings (with per-ring state), time and the camera mode.
export function renderWorld(ctx, w, h, view) {
  const { plane, mesh, town, trees, rings, time, cockpit } = view;
  const cam = makeCamera(plane, cockpit);
  const horizonY = h * 0.42 - plane.pitch * 2.2;

  // Sky: deep blue at the top, warm gold at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.62, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(horizonY + 2, 1));

  // Sun, low in the west, with a soft glow.
  const sunX = w * 0.16;
  const sunY = horizonY - h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  // Sea: turquoise below the horizon, brighter near the shore light.
  const sea = ctx.createLinearGradient(0, horizonY, 0, h);
  sea.addColorStop(0, PALETTE.seaShallow);
  sea.addColorStop(0.35, '#17a8c4');
  sea.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);
  // Sun glitter on the water.
  ctx.fillStyle = PALETTE.seaSparkle;
  for (let i = 0; i < 26; i += 1) {
    const gx = ((i * 173 + Math.floor(time * 12)) % 1000) / 1000;
    const gy = horizonY + 26 + ((i * 97) % 200);
    const gw = 12 + ((i * 31) % 46);
    ctx.globalAlpha = 0.10 + ((i * 7) % 10) / 60;
    ctx.fillRect(w * gx, gy, gw, 2);
  }
  ctx.globalAlpha = 1;

  // Terrain mesh, painted far to near so near cells cover far ones.
  const cells = mesh.cells;
  const order = [];
  for (let iz = 0; iz < cells; iz += 1) {
    for (let ix = 0; ix < cells; ix += 1) {
      const cx = -mesh.half + (ix + 0.5) * mesh.step;
      const cz = -mesh.half + (iz + 0.5) * mesh.step;
      const dx = cx - cam.x;
      const dz = cz - cam.z;
      order.push({ ix, iz, d: dx * dx + dz * dz });
    }
  }
  order.sort((a, b) => b.d - a.d);
  for (const cell of order) {
    const { ix, iz } = cell;
    const x0 = -mesh.half + ix * mesh.step;
    const z0 = -mesh.half + iz * mesh.step;
    const x1 = x0 + mesh.step;
    const z1 = z0 + mesh.step;
    const h00 = mesh.heights[iz][ix];
    const h10 = mesh.heights[iz][ix + 1];
    const h01 = mesh.heights[iz + 1][ix];
    const h11 = mesh.heights[iz + 1][ix + 1];
    // Skip cells entirely under water: the sea already covers them.
    if (h00 < 0.5 && h10 < 0.5 && h01 < 0.5 && h11 < 0.5) continue;
    const p00 = project(cam, x0, h00, z0, w, h);
    const p10 = project(cam, x1, h10, z0, w, h);
    const p01 = project(cam, x0, h01, z1, w, h);
    const p11 = project(cam, x1, h11, z1, w, h);
    if (!p00 && !p10 && !p01 && !p11) continue;
    const pts = [p00, p10, p11, p01].filter(Boolean);
    if (pts.length < 3) continue;
    const midH = (h00 + h10 + h01 + h11) / 4;
    const midX = (x0 + x1) / 2;
    const midZ = (z0 + z1) / 2;
    const kind = terrainKind(midX, midZ, midH);
    // Sun from the west: west-facing slopes read brighter.
    const slope = clamp(1 + ((h10 - h00) / mesh.step) * 0.9, 0.82, 1.12);
    ctx.fillStyle = shade(KIND_COLORS[kind], slope);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }

  drawRunway(ctx, cam, w, h);
  drawTown(ctx, cam, w, h, town);
  drawTrees(ctx, cam, w, h, trees);
  drawLighthouse(ctx, cam, w, h);
  drawRings(ctx, cam, w, h, rings, time);
  drawClouds(ctx, w, h, time, horizonY);

  // Chase view: the aircraft, big in the lower centre of the frame.
  if (!cockpit) {
    const len = h * 0.24;
    drawChasePlane(ctx, w / 2, h * 0.62, len, plane.bank, plane.pitch, time, plane.gear);
  }
  return cam;
}

function drawRunway(ctx, cam, w, h) {
  const y = WORLD.runwayHeight + 0.6; // just above the flat field, never buried
  const hw = 20;
  // The strip in 90 m segments: a segment with an end behind the camera is
  // skipped on its own, instead of the whole runway vanishing because its
  // far end sits behind the camera.
  ctx.fillStyle = PALETTE.runway;
  for (let x = WORLD.runwayX0; x < WORLD.runwayX1; x += 90) {
    const x1 = Math.min(x + 90, WORLD.runwayX1);
    const corners = [
      project(cam, x, y, WORLD.runwayZ - hw, w, h),
      project(cam, x1, y, WORLD.runwayZ - hw, w, h),
      project(cam, x1, y, WORLD.runwayZ + hw, w, h),
      project(cam, x, y, WORLD.runwayZ + hw, w, h),
    ];
    if (corners.some((p) => !p)) continue;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fill();
  }
  // Edge paint: two lines along the strip, sampled every 90 m so the part
  // behind the camera is skipped without losing the rest.
  ctx.strokeStyle = PALETTE.runwayEdge;
  ctx.lineWidth = 2;
  for (const side of [-hw, hw]) {
    ctx.beginPath();
    let penDown = false;
    for (let x = WORLD.runwayX0; x <= WORLD.runwayX1; x += 90) {
      const p = project(cam, x, y, WORLD.runwayZ + side, w, h);
      if (!p) {
        penDown = false;
        continue;
      }
      if (!penDown) {
        ctx.moveTo(p.x, p.y);
        penDown = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
  }
  // Centreline dashes.
  ctx.strokeStyle = '#f2f2ea';
  ctx.lineWidth = 3;
  for (let x = WORLD.runwayX0 + 60; x < WORLD.runwayX1 - 40; x += 90) {
    const a = project(cam, x, y + 0.2, WORLD.runwayZ, w, h);
    const b = project(cam, x + 44, y + 0.2, WORLD.runwayZ, w, h);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Threshold numbers: 09 at the west end, 27 at the east end.
  drawRunwayNumber(ctx, cam, w, h, WORLD.runwayX0 + 42, '09');
  drawRunwayNumber(ctx, cam, w, h, WORLD.runwayX1 - 42, '27');
}

function drawRunwayNumber(ctx, cam, w, h, x, text) {
  const p = project(cam, x, WORLD.runwayHeight + 0.9, WORLD.runwayZ, w, h);
  if (!p || p.d > 2600) return;
  const size = clamp(p.s * 26, 8, 44);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(0, 1));
  ctx.fillStyle = '#f2f2ea';
  ctx.font = `700 ${Math.round(size)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawTown(ctx, cam, w, h, town) {
  for (const house of town) {
    const gy = heightAt(house.x, house.z);
    const base = project(cam, house.x, gy, house.z, w, h);
    if (!base || base.d > 3200) continue;
    const s = base.s;
    const bw = house.w * s;
    const bh = house.h * s;
    if (bw < 1.5) continue;
    ctx.fillStyle = house.wall;
    ctx.fillRect(base.x - bw / 2, base.y - bh, bw, bh);
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(base.x - bw / 2 - 1, base.y - bh);
    ctx.lineTo(base.x, base.y - bh - bw * 0.42);
    ctx.lineTo(base.x + bw / 2 + 1, base.y - bh);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTrees(ctx, cam, w, h, trees) {
  ctx.fillStyle = PALETTE.forest;
  for (const tree of trees) {
    const gy = heightAt(tree.x, tree.z);
    const base = project(cam, tree.x, gy, tree.z, w, h);
    if (!base || base.d > 2600) continue;
    const tw = tree.w * base.s;
    const th = tree.h * base.s;
    if (tw < 1) continue;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - th);
    ctx.lineTo(base.x - tw / 2, base.y);
    ctx.lineTo(base.x + tw / 2, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLighthouse(ctx, cam, w, h) {
  const lx = WORLD.lighthouse.x;
  const lz = WORLD.lighthouse.z;
  const gy = heightAt(lx, lz);
  const base = project(cam, lx, gy, lz, w, h);
  if (!base || base.d > 4200) return;
  const s = base.s;
  const towerH = 34 * s;
  const towerW = 9 * s;
  if (towerW < 1) return;
  ctx.fillStyle = '#f4f1e8';
  ctx.fillRect(base.x - towerW / 2, base.y - towerH, towerW, towerH);
  ctx.fillStyle = '#c23a0e';
  ctx.beginPath();
  ctx.moveTo(base.x - towerW / 2, base.y - towerH);
  ctx.lineTo(base.x, base.y - towerH - towerW * 0.9);
  ctx.lineTo(base.x + towerW / 2, base.y - towerH);
  ctx.closePath();
  ctx.fill();
  // The lamp: a warm glow that reads from across the strait.
  ctx.fillStyle = 'rgba(255, 214, 120, 0.9)';
  ctx.beginPath();
  ctx.arc(base.x, base.y - towerH - towerW * 0.4, Math.max(2, towerW * 0.28), 0, Math.PI * 2);
  ctx.fill();
}

function drawRings(ctx, cam, w, h, rings, time) {
  for (const ring of rings) {
    if (ring.state === 'done') continue;
    const next = ring.state === 'next';
    const color = next ? PALETTE.ringNext : PALETTE.ringFar;
    const cx = ring.x;
    const cz = ring.z;
    const cy = ring.y;
    // The ring hangs in the vertical plane across the course: its face
    // looks back along the course heading, so a pilot flying the course
    // sees a circle to fly through, never a line.
    const hr = degToRad(ring.heading ?? 90);
    const rx = Math.cos(hr);
    const rz = -Math.sin(hr);
    const segs = 20;
    const pts = [];
    let ok = true;
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      const px = cx + rx * Math.cos(a) * ring.r;
      const py = cy + Math.sin(a) * ring.r;
      const pz = cz + rz * Math.cos(a) * ring.r;
      const p = project(cam, px, py, pz, w, h);
      if (!p) {
        ok = false;
        break;
      }
      pts.push(p);
    }
    if (!ok || pts.length < 4) continue;
    const pulse = next ? 1 + Math.sin(time * 5) * 0.12 : 1;
    ctx.save();
    ctx.globalAlpha = next ? 0.95 : 0.35;
    ctx.strokeStyle = color;
    ctx.lineWidth = (next ? 7 : 3) * pulse;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

// Soft clouds, screen-space, only in the upper sky: they drift slowly and
// never cross the heading tape or the instruments below.
function drawClouds(ctx, w, h, time, horizonY) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 7; i += 1) {
    const speed = 6 + i * 2;
    const cx = (((i * 211 + time * speed) % (w + 320)) - 160 + w) % (w + 320) - 160;
    const cy = 34 + ((i * 53) % Math.max(20, Math.floor(horizonY * 0.45)));
    const cw = 90 + ((i * 37) % 90);
    ctx.globalAlpha = 0.55 + ((i * 13) % 20) / 100;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, cw * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.4, cy + 6, cw * 0.6, cw * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
