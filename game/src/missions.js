// Ember Strait: missions. Three ways to fly the same strait, each with its
// own goal, its own scoring and its own end: rings and a landing, low gates
// against the clock, or a circuit judged on how softly and how straight the
// wheels touch. Fuel and damage are the decisions in all three.
import { MISSIONS, FLIGHT, clamp } from './config.js';
import { ringCourse } from './world.js';
import { bearingTo } from './physics.js';

export function createMission(index) {
  const def = MISSIONS[index] || MISSIONS[0];
  const course = ringCourse(def.id);
  return {
    def,
    index,
    rings: course.map((r) => ({ ...r, state: 'far' })),
    ringsHit: 0,
    ringsTotal: course.length,
    score: 0,
    time: 0,
    timeLeft: def.timeLimit,
    done: false,
    landed: false,
    landingScore: 0,
    landingQuality: '',
    result: '', // '', 'landed', 'complete', 'crashed', 'ditched', 'outoffuel'
    message: def.short,
    messageTime: 0,
  };
}

export function nextRing(mission) {
  for (const ring of mission.rings) {
    if (ring.state !== 'done') return ring;
  }
  return null;
}

// Called when the plane passes near a ring: within its radius in 3D, or
// close in plan view while near its altitude, counts as flown through.
export function checkRings(mission, plane) {
  const ring = nextRing(mission);
  if (!ring) return null;
  const dx = plane.x - ring.x;
  const dz = plane.z - ring.z;
  const dy = plane.y - ring.y;
  const plan = Math.hypot(dx, dz);
  const dist3 = Math.hypot(plan, dy);
  if (dist3 < ring.r) {
    ring.state = 'done';
    mission.ringsHit += 1;
    const next = nextRing(mission);
    if (next) next.state = 'next';
    const points = mission.def.id === 'canyon' ? FLIGHT.gateScore : FLIGHT.ringScore;
    // Clean line bonus: through the middle, wings near level.
    const clean = plan < ring.r * 0.45 && Math.abs(plane.bank) < 25;
    const earned = clean ? points * 2 : points;
    mission.score += earned;
    return { ring, earned, clean };
  }
  return null;
}

// Landing judgement: softness of the touchdown plus centreline accuracy.
// A greaser on the numbers earns the perfect bonus; a firm arrival on the
// grass still counts, just for less.
export function judgeLanding(mission, plane, sinkFpm) {
  const centreError = Math.abs(plane.z);
  const soft = sinkFpm < 300;
  const decent = sinkFpm < 520;
  let points = 0;
  let quality = '';
  if (soft && centreError < 6) {
    points = FLIGHT.landingBonus + FLIGHT.perfectLandingBonus;
    quality = 'PERFECT: greased on the numbers';
  } else if (soft) {
    points = FLIGHT.landingBonus;
    quality = 'Soft touchdown, off the centreline';
  } else if (decent) {
    points = Math.round(FLIGHT.landingBonus * 0.6);
    quality = 'Firm arrival, but on the strip';
  } else {
    points = Math.round(FLIGHT.landingBonus * 0.3);
    quality = 'Hard landing: the airframe felt that one';
  }
  mission.landingScore = points;
  mission.landingQuality = quality;
  mission.score += points;
  return { points, quality };
}

// Step the mission clock and fuel state. Returns an event for the main loop.
export function stepMission(mission, dt, plane) {
  mission.time += dt;
  if (mission.def.timeLimit > 0) {
    mission.timeLeft = Math.max(0, mission.def.timeLimit - mission.time);
  }
  if (mission.messageTime > 0) mission.messageTime -= dt;
  if (plane.fuel <= 0 && plane.onGround) return 'outoffuel';
  return '';
}

export function setMessage(mission, text, seconds) {
  mission.message = text;
  mission.messageTime = seconds || 4;
}

// What the end screen shows for this mission.
export function missionSummary(mission) {
  const lines = [`Score ${mission.score}`, `Rings ${mission.ringsHit}/${mission.ringsTotal}`];
  if (mission.landingQuality) lines.push(mission.landingQuality);
  if (mission.def.timeLimit > 0) {
    const t = Math.round(mission.time);
    lines.push(`Time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
  }
  return lines;
}

// Where the next ring sits relative to the plane, for the HUD arrow.
export function nextRingBearing(mission, plane) {
  const ring = nextRing(mission);
  if (!ring) return null;
  return { ring, ...bearingTo(plane, ring.x, ring.z) };
}
