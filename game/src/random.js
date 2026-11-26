// Ember Strait: a small seeded random source so the world, the town and the
// screenshot scenes are the same on every run for a given seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise on a grid, bilinearly interpolated. The terrain and the
// forest patches read it, so hills never look like flat triangles.
export function makeNoise(seed, cells) {
  const rand = mulberry32(seed);
  const grid = [];
  for (let i = 0; i <= cells; i += 1) {
    const row = [];
    for (let j = 0; j <= cells; j += 1) row.push(rand());
    grid.push(row);
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  return function noise(x, z) {
    const fx = x * cells;
    const fz = z * cells;
    const ix = Math.max(0, Math.min(cells - 1, Math.floor(fx)));
    const iz = Math.max(0, Math.min(cells - 1, Math.floor(fz)));
    const tx = smooth(fx - ix);
    const tz = smooth(fz - iz);
    const a = grid[iz][ix];
    const b = grid[iz][ix + 1];
    const c = grid[iz + 1][ix];
    const d = grid[iz + 1][ix + 1];
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  };
}
