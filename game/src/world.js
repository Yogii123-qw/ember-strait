// Ember Strait: the world. A volcanic island chain in a turquoise strait,
// built from analytic height functions so every metre of it is the same on
// every run: two basalt cones with orange crater rims, sandy beaches, a
// coastal town beside the runway, pine forest on the slopes, a lighthouse on
// the cape, and a canyon cut between the cones for the time trial.
import { WORLD, FLIGHT, clamp } from './config.js';
import { makeNoise, mulberry32 } from './random.js';

const noise = makeNoise(20261126, 24);
const detail = makeNoise(77, 48);

// One smooth hill: height falls off with squared distance from its centre.
function bump(x, z, cx, cz, height, radius) {
  const dx = (x - cx) / radius;
  const dz = (z - cz) / radius;
  const d2 = dx * dx + dz * dz;
  if (d2 >= 1) return 0;
  const t = 1 - d2;
  return height * t * t * (3 - 2 * t);
}

// A sharp cone: linear falloff, so the volcano reads as a triangle.
function cone(x, z, cx, cz, height, radius) {
  const d = Math.hypot(x - cx, z - cz) / radius;
  if (d >= 1) return 0;
  return height * (1 - d);
}

// Terrain height in metres above sea level at (x, z). Negative is seabed.
export function heightAt(x, z) {
  const half = WORLD.size / 2;
  if (Math.abs(x) > half || Math.abs(z) > half) return -30;
  let h = -30;
  h += bump(x, z, WORLD.islandWest.x, WORLD.islandWest.z, WORLD.islandWest.height, WORLD.islandWest.radius);
  h += bump(x, z, WORLD.islandEast.x, WORLD.islandEast.z, WORLD.islandEast.height, WORLD.islandEast.radius);
  h += bump(x, z, WORLD.islandNorth.x, WORLD.islandNorth.z, WORLD.islandNorth.height, WORLD.islandNorth.radius);
  h += bump(x, z, WORLD.lighthouse.x, WORLD.lighthouse.z, 26, 260);
  h += cone(x, z, WORLD.volcanoWest.x, WORLD.volcanoWest.z, WORLD.volcanoWest.height, WORLD.volcanoWest.radius);
  h += cone(x, z, WORLD.volcanoEast.x, WORLD.volcanoEast.z, WORLD.volcanoEast.height, WORLD.volcanoEast.radius);
  // Rolling detail on land only, so the sea stays flat and readable.
  if (h > 2) {
    const nx = (x + half) / WORLD.size;
    const nz = (z + half) / WORLD.size;
    h += (noise(nx, nz) - 0.5) * 46 + (detail(nx, nz) - 0.5) * 12;
  }
  // The field: a flat pad around the runway so landings are fair. The blend
  // is a function of distance outside the pad rectangle, so the whole strip
  // is flat at runway height and the land rises smoothly beyond it.
  const padDx = Math.max(Math.abs(x) - 560, 0);
  const padDz = Math.max(Math.abs(z - WORLD.runwayZ) - 130, 0);
  const padD = Math.hypot(padDx, padDz);
  const padT = clamp(padD / 260, 0, 1);
  h = h * padT + WORLD.runwayHeight * (1 - padT);
  // The canyon: a low cut between the cones, where the gates hang.
  const canyon = canyonDepth(x, z);
  h -= canyon;
  return h;
}

// Depth of the canyon cut, metres. Runs north-east through the east
// island, between its slopes and the east volcano, so the cut has real
// walls on both sides instead of open sea.
function canyonDepth(x, z) {
  // Canyon centreline: from (900, 700) to (2000, 1600), direction (0.77, 0.64).
  const ax = 900;
  const az = 700;
  const bx = 2000;
  const bz = 1600;
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  let t = ((x - ax) * abx + (z - az) * abz) / len2;
  t = clamp(t, 0, 1);
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const d = Math.hypot(x - cx, z - cz);
  if (d > 220) return 0;
  const edge = clamp(1 - d / 220, 0, 1);
  return 70 * edge * edge;
}

// What the terrain is at a height, for colouring: sand, grass, forest,
// rock, basalt, crater rim, lava flow.
export function terrainKind(x, z, h) {
  if (h < 3) return 'sand';
  if (h < 7) return 'wetSand';
  const dw = Math.hypot(x - WORLD.volcanoWest.x, z - WORLD.volcanoWest.z);
  const de = Math.hypot(x - WORLD.volcanoEast.x, z - WORLD.volcanoEast.z);
  // Crater rim: a bright orange band near each cone's mouth.
  if ((dw > 60 && dw < 200) || (de > 55 && de < 175)) return 'crater';
  // Lava flow: a dark red scar running down the west cone's south face.
  if (dw < 560 && dw > 120) {
    const ang = Math.atan2(z - WORLD.volcanoWest.z, x - WORLD.volcanoWest.x);
    if (ang > 0.7 && ang < 1.5) return 'lava';
  }
  // Volcano flanks: dark basalt high up, grey rock below it, so each cone
  // reads as a volcano from across the strait instead of a green hill.
  if (dw < WORLD.volcanoWest.radius) {
    if (h > 150) return 'basalt';
    if (h > 70) return 'rock';
  }
  if (de < WORLD.volcanoEast.radius) {
    if (h > 120) return 'basalt';
    if (h > 55) return 'rock';
  }
  if (h > 300) return 'basalt';
  if (h > 190) return 'rock';
  // Pine forest on the east slopes of the main island.
  if (x > -200 && x < 900 && z > 300 && z < 1100) {
    const nx = (x + 2600) / 5200;
    const nz = (z + 2600) / 5200;
    if (noise(nx, nz) > 0.56) return 'forest';
  }
  if (h > 60) return 'grassHigh';
  return 'grassLow';
}

// The terrain mesh: a grid of heights, precomputed once per seed.
export function buildMesh(seed) {
  const cells = WORLD.gridCells;
  const half = WORLD.size / 2;
  const step = WORLD.size / cells;
  const heights = [];
  for (let iz = 0; iz <= cells; iz += 1) {
    const row = [];
    for (let ix = 0; ix <= cells; ix += 1) {
      row.push(heightAt(-half + ix * step, -half + iz * step));
    }
    heights.push(row);
  }
  return { cells, step, half, heights, seed };
}

export function meshHeight(mesh, x, z) {
  const fx = (x + mesh.half) / mesh.step;
  const fz = (z + mesh.half) / mesh.step;
  const ix = clamp(Math.floor(fx), 0, mesh.cells - 1);
  const iz = clamp(Math.floor(fz), 0, mesh.cells - 1);
  const tx = clamp(fx - ix, 0, 1);
  const tz = clamp(fz - iz, 0, 1);
  const a = mesh.heights[iz][ix];
  const b = mesh.heights[iz][ix + 1];
  const c = mesh.heights[iz + 1][ix];
  const d = mesh.heights[iz + 1][ix + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

// The coastal town: small houses with orange roofs beside the runway.
export function buildTown() {
  const rand = mulberry32(4242);
  const houses = [];
  for (let i = 0; i < 46; i += 1) {
    const x = WORLD.townX0 + rand() * (WORLD.townX1 - WORLD.townX0);
    const z = WORLD.townZ0 + rand() * (WORLD.townZ1 - WORLD.townZ0);
    // Keep the runway strip itself clear of houses.
    if (Math.abs(z - WORLD.runwayZ) < 46 && x > WORLD.runwayX0 - 60 && x < WORLD.runwayX1 + 60) continue;
    houses.push({
      x,
      z,
      w: 14 + rand() * 16,
      d: 12 + rand() * 12,
      h: 7 + rand() * 7,
      roof: rand() < 0.6 ? '#c65a2e' : '#a8442a',
      wall: rand() < 0.5 ? '#f2e6c8' : '#e8d9b0',
    });
  }
  return houses;
}

// Pine trees scattered on the forested slopes.
export function buildTrees() {
  const rand = mulberry32(991);
  const trees = [];
  for (let i = 0; i < 170; i += 1) {
    const x = -200 + rand() * 1100;
    const z = 300 + rand() * 800;
    const h = heightAt(x, z);
    if (h < 20 || h > 200) continue;
    if (terrainKind(x, z, h) !== 'forest' && rand() < 0.55) continue;
    trees.push({ x, z, h: 14 + rand() * 12, w: 9 + rand() * 6 });
  }
  return trees;
}

// Ring and gate courses, one per mission. Rings hang in the air; the plane
// flies through them in order. Each entry carries its centre, its altitude
// and the heading of the course through it, so the ring hangs face-on to
// the pilot flying the course instead of edge-on like a scratch.
export function ringCourse(missionId) {
  let points;
  let start;
  if (missionId === 'canyon') {
    // Ten low gates threading the canyon, each hanging just above the
    // valley floor, rising with it.
    points = [];
    for (let i = 0; i < 10; i += 1) {
      const t = i / 9;
      const x = 900 + t * 1100 + Math.sin(t * 9) * 90;
      const z = 700 + t * 900 + Math.cos(t * 7) * 70;
      const floor = heightAt(x, z);
      points.push({ x, z, y: Math.max(45, floor + 55), r: FLIGHT.ringRadius });
    }
    start = { x: 900, z: 700 };
  } else if (missionId === 'landing') {
    // Three circuit markers: climb-out, downwind, final.
    points = [
      { x: 700, z: 0, y: 180, r: FLIGHT.ringRadius },
      { x: 1050, z: 420, y: 220, r: FLIGHT.ringRadius },
      { x: -700, z: 120, y: 130, r: FLIGHT.ringRadius },
    ];
    start = { x: -380, z: 0 };
  } else {
    // Ring Run: eight rings out over the strait and back to the field.
    points = [
      { x: -150, z: 0, y: 190, r: FLIGHT.ringRadius },
      { x: 250, z: -120, y: 230, r: FLIGHT.ringRadius },
      { x: 650, z: 180, y: 260, r: FLIGHT.ringRadius },
      { x: 1050, z: 480, y: 280, r: FLIGHT.ringRadius },
      { x: 1350, z: 900, y: 300, r: FLIGHT.ringRadius },
      { x: 1150, z: 1300, y: 280, r: FLIGHT.ringRadius },
      { x: 650, z: 1150, y: 240, r: FLIGHT.ringRadius },
      { x: 150, z: 700, y: 210, r: FLIGHT.ringRadius },
    ];
    start = { x: -380, z: 0 };
  }
  return points.map((p, i) => {
    const from = i === 0 ? start : points[i - 1];
    const to = i === points.length - 1 ? p : points[i + 1];
    const heading = (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;
    return { ...p, heading: (heading + 360) % 360 };
  });
}
