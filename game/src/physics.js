// Ember Strait: the flight model. One plane, stepped at 1/60 s.
// The model is honest about the three things that make a sortie a decision:
// speed (stall below 62 kt, 52 with flaps), fuel (it always runs out in the
// end) and the ground (a hard arrival hurts, a soft one on the numbers pays).
import { FLIGHT, WORLD, clamp, degToRad, radToDeg, headingDiff } from './config.js';

export const KNOT_TO_MS = 0.514444;
export const M_TO_FT = 3.28084;

export function createPlane() {
  return {
    x: WORLD.startX,
    z: WORLD.startZ,
    y: WORLD.runwayHeight, // metres above sea level
    heading: WORLD.startHeading,
    pitch: 0,
    bank: 0,
    speed: 0, // knots
    throttle: 0,
    fuel: 100, // percent, clamped 0..100 everywhere it is read or shown
    gear: true,
    flaps: false,
    damage: 0,
    verticalSpeed: 0, // feet per minute
    onGround: true,
    stalled: false,
    airborne: false,
    groundSpeed: 0,
  };
}

// True when the plane sits on the runway strip, within its painted edges.
export function onRunway(plane) {
  return (
    plane.x >= WORLD.runwayX0 &&
    plane.x <= WORLD.runwayX1 &&
    Math.abs(plane.z - WORLD.runwayZ) <= FLIGHT.runwayHalfWidth
  );
}

// True when the plane sits on the flat field around the runway.
export function onField(plane, groundHeight) {
  return groundHeight >= WORLD.runwayHeight - 1 && groundHeight <= WORLD.runwayHeight + 1;
}

// Step the plane one tick. `ground` is the terrain height under the plane in
// metres, `ctl` carries pitch/roll axes (-1..1), throttle keys and brake.
// Returns an event string: '', 'takeoff', 'landed', 'crash' or 'ditch'.
export function stepPlane(plane, dt, ground, ctl) {
  const wasGround = plane.onGround;
  const stallSpeed = plane.flaps ? FLIGHT.flapStallSpeed : FLIGHT.stallSpeed;

  // Throttle. W/S move it at a steady rate; it never leaves 0..1.
  if (ctl.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (ctl.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);

  // Speed. Full throttle pulls toward max speed; shut throttle glides down.
  // Gear and flaps are drag: they cost knots, which is why you raise them.
  let drag = FLIGHT.dragPerSec * (1 - plane.throttle * 0.55);
  if (plane.gear) drag += FLIGHT.gearDrag;
  if (plane.flaps) drag += FLIGHT.flapDrag;
  const accel = plane.throttle * FLIGHT.accelPerSec - drag;
  plane.speed = clamp(plane.speed + accel * dt, 0, FLIGHT.maxSpeed);

  // Fuel. Burns with throttle; empty tanks mean a glider, not a crash.
  plane.fuel = clamp(plane.fuel - FLIGHT.fuelBurn * plane.throttle * dt, 0, 100);

  // Attitude. Bank and pitch answer at once, then ease back toward level
  // when the stick is centred, so the plane never fights the pilot.
  plane.bank = clamp(plane.bank + ctl.roll * FLIGHT.rollRate * dt, -FLIGHT.maxBank, FLIGHT.maxBank);
  if (ctl.roll === 0) plane.bank *= Math.max(0, 1 - dt * 1.6);
  plane.pitch = clamp(plane.pitch + -ctl.pitch * FLIGHT.pitchRate * dt, FLIGHT.maxPitchDown, FLIGHT.maxPitchUp);
  if (ctl.pitch === 0) plane.pitch *= Math.max(0, 1 - dt * 1.2);

  // Turn. Bank turns the nose; faster flight turns harder. A steep bank
  // without speed drops the nose, the way a real wing does.
  const turnRate = plane.bank * FLIGHT.turnFactor * clamp(plane.speed / FLIGHT.cruiseSpeed, 0.25, 1.4);
  plane.heading = (plane.heading + turnRate * dt + 360) % 360;
  if (Math.abs(plane.bank) > 55 && plane.speed < stallSpeed + 12) {
    plane.pitch = Math.max(plane.pitch - dt * 14, FLIGHT.maxPitchDown);
  }

  // Stall. Below stall speed the wing quits: the nose drops and the plane
  // sinks fast. Recovery is throttle plus nose down, the honest way.
  plane.stalled = !plane.onGround && plane.speed < stallSpeed;
  if (plane.stalled) {
    plane.pitch = Math.max(plane.pitch - dt * 22, FLIGHT.maxPitchDown);
  }

  // Vertical speed. Pitch up climbs when there is speed to spend; pitch
  // down and idle throttle sink. The stall sinks fastest of all.
  let climbFpm = 0;
  if (!plane.onGround) {
    const power = plane.throttle;
    const pitchFactor = plane.pitch / FLIGHT.maxPitchUp;
    climbFpm = pitchFactor * FLIGHT.climbRate * (0.35 + 0.65 * power);
    if (plane.pitch <= 0) climbFpm = plane.pitch * (FLIGHT.sinkRate / 12);
    if (plane.throttle < 0.15 && plane.pitch <= 0) climbFpm -= FLIGHT.sinkRate * 0.4;
    if (plane.stalled) climbFpm = -2600;
    climbFpm = clamp(climbFpm, -3200, FLIGHT.climbRate);
  }
  plane.verticalSpeed = climbFpm;

  // Move. Forward along the heading, up or down by the climb rate.
  const speedMs = plane.speed * KNOT_TO_MS;
  const headingRad = degToRad(plane.heading);
  plane.x += Math.sin(headingRad) * speedMs * dt;
  plane.z += Math.cos(headingRad) * speedMs * dt;
  plane.y += (plane.verticalSpeed / 60) * 0.3048 * dt;

  // Ground contact.
  const groundY = ground;
  if (plane.y <= groundY + 0.05) {
    plane.y = groundY;
    plane.onGround = true;
    const sink = -plane.verticalSpeed;
    if (!wasGround) {
      // Arrival. Gear down, slow sink, on the runway: a landing. Anything
      // else is a strike, and a hard one bends the airframe.
      const soft = sink < 420;
      const onStrip = onRunway(plane);
      if (plane.gear && soft && plane.speed < 110 && (onStrip || onField(plane, groundY))) {
        plane.verticalSpeed = 0;
        plane.pitch = 0;
        plane.bank *= 0.5;
        return 'landed';
      }
      if (groundY <= 0.5) return 'ditch';
      plane.damage = clamp(plane.damage + FLIGHT.damagePerHit + Math.max(0, sink - 420) / 12, 0, 100);
      plane.verticalSpeed = 0;
      if (plane.damage >= 100) return 'crash';
      return 'strike';
    }
    // Rolling on the ground: brake and drag bleed speed. The nose stays
    // level unless the pilot is pulling up for rotation at flying speed:
    // zeroing the pitch here would make takeoff impossible, since the
    // liftoff check below reads the pitch the pilot built.
    plane.verticalSpeed = 0;
    plane.bank *= Math.max(0, 1 - dt * 3);
    if (ctl.brake) plane.speed = Math.max(0, plane.speed - 34 * dt);
    if (plane.speed < FLIGHT.takeoffSpeed && plane.throttle < 0.2) {
      plane.speed = Math.max(0, plane.speed - 6 * dt);
    }
    if (plane.speed < FLIGHT.takeoffSpeed || ctl.pitch >= 0) {
      plane.pitch = 0;
    }
  } else {
    plane.onGround = false;
    if (wasGround && plane.speed >= FLIGHT.takeoffSpeed) return 'takeoff';
  }
  // Liftoff: rotation speed, power on, nose up. The half-metre hop clears
  // the ground-contact band at once: without it the plane porpoises on the
  // runway, touching down every other tick at rotation climb rates.
  if (plane.speed >= FLIGHT.takeoffSpeed && plane.onGround && plane.throttle > 0.7 && plane.pitch > 4) {
    plane.onGround = false;
    plane.y = groundY + 0.5;
    return 'takeoff';
  }
  plane.airborne = !plane.onGround;
  plane.groundSpeed = plane.speed;
  return '';
}

// Heading error to a target point, in degrees, and distance in metres.
export function bearingTo(plane, tx, tz) {
  const dx = tx - plane.x;
  const dz = tz - plane.z;
  const bearing = (radToDeg(Math.atan2(dx, dz)) + 360) % 360;
  return { bearing, diff: headingDiff(plane.heading, bearing), dist: Math.hypot(dx, dz) };
}

// Height above ground in feet, the number the HUD shows.
export function altitudeAglFt(plane, ground) {
  return Math.max(0, Math.round((plane.y - ground) * M_TO_FT));
}
