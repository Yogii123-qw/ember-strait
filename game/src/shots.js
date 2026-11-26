// Ember Strait: staged screenshot scenes behind ?shot=cover|canyon|cockpit|
// landing. Each scene sets the plane, the mission and the score to a fixed,
// deterministic state and returns the screen to draw, so the screenshots
// are real frames of the game, taken the same way every time. The cover is
// the Ring Run mid-course: one ring banked, score on the board, the next
// ring ahead over the runway, town and sea in frame, fuel at 78 percent.
import { createPlane } from './physics.js';
import { createMission, nextRing } from './missions.js';

function placePlane(plane, x, z, y, heading, speed, throttle, pitch, bank) {
  plane.x = x;
  plane.z = z;
  plane.y = y;
  plane.heading = heading;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.pitch = pitch;
  plane.bank = bank;
  plane.onGround = false;
  plane.airborne = true;
  plane.stalled = false;
  plane.verticalSpeed = 0;
}

// Stage one of the four named scenes and return { screen, cockpit, mission,
// plane, score, best }. Any other name stages the title screen.
export function stageShot(name, seed) {
  const plane = createPlane();
  if (name === 'canyon') {
    const mission = createMission(1);
    mission.ringsHit = 4;
    for (let i = 0; i < 4; i += 1) mission.rings[i].state = 'done';
    const next = nextRing(mission);
    if (next) next.state = 'next';
    mission.score = 620;
    mission.time = 74;
    mission.timeLeft = 240 - 74;
    placePlane(plane, 1203, 868, 145, 36, 168, 0.92, -2, -14);
    plane.fuel = 71;
    plane.gear = false;
    return { screen: 'play', cockpit: false, mission, plane };
  }
  if (name === 'cockpit') {
    const mission = createMission(0);
    mission.ringsHit = 1;
    mission.rings[0].state = 'done';
    const next = nextRing(mission);
    if (next) next.state = 'next';
    mission.score = 200;
    placePlane(plane, -150, -120, 230, 90, 142, 0.72, 3, 6);
    plane.fuel = 84;
    plane.gear = false;
    return { screen: 'play', cockpit: true, mission, plane };
  }
  if (name === 'landing') {
    const mission = createMission(2);
    mission.ringsHit = 3;
    for (const ring of mission.rings) ring.state = 'done';
    mission.score = 450;
    placePlane(plane, -750, -70, 70, 90, 86, 0.32, -4, 0);
    plane.fuel = 63;
    plane.gear = true;
    plane.flaps = true;
    return { screen: 'play', cockpit: false, mission, plane };
  }
  if (name === 'title') {
    const mission = createMission(0);
    placePlane(plane, -380, 0, 12, 90, 0, 0, 0, 0);
    plane.onGround = true;
    plane.airborne = false;
    return { screen: 'title', cockpit: false, mission, plane };
  }
  // Cover: Ring Run, one ring banked, score 200, the next ring dead ahead
  // over the runway, town and sea in frame, fuel 78 percent.
  const mission = createMission(0);
  mission.ringsHit = 1;
  mission.rings[0].state = 'done';
  const next = nextRing(mission);
  if (next) next.state = 'next';
  mission.score = 200;
  placePlane(plane, -250, -140, 230, 90, 146, 0.74, 2, -6);
  plane.fuel = 78;
  plane.gear = false;
  return { screen: 'play', cockpit: false, mission, plane };
}
