// Ember Strait: tuning, missions and display constants.
// Speeds in knots, altitudes in feet, distances in metres. The game steps at
// a fixed 1/60 s; these numbers shape how the plane answers the controls.
export const STEP = 1 / 60;
export const BEST_KEY = 'ember-strait-best-v1';
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Flight model. A light prop plane: honest stall, honest fuel, honest drag.
export const FLIGHT = {
  maxSpeed: 205, // knots at full throttle, level
  cruiseSpeed: 138,
  stallSpeed: 62, // below this the wing stops flying and the nose drops
  flapStallSpeed: 52, // flaps down buys ten knots of margin
  takeoffSpeed: 74,
  accelPerSec: 26, // knots gained per second at full throttle
  dragPerSec: 9, // knots lost per second with throttle shut
  climbRate: 2500, // feet per minute at full power, wings level
  sinkRate: 950, // feet per minute gliding, throttle shut
  rollRate: 98, // degrees per second of bank at full aileron
  maxBank: 66, // degrees; past this the turn tightens and the nose drops
  pitchRate: 44, // degrees per second of pitch at full elevator
  maxPitchUp: 30,
  maxPitchDown: -22,
  turnFactor: 0.46, // heading change per second per degree of bank
  fuelBurn: 0.32, // fuel percent per second at full throttle
  fuelCapacity: 100,
  gearDrag: 3, // extra knots lost per second with the gear down
  flapDrag: 4, // extra knots lost per second with flaps down
  damagePerHit: 34, // terrain strike damage; 100 ends the flight
  runwayHalfWidth: 16, // metres from centreline to the edge paint
  runwayLength: 900,
  ringRadius: 46, // metres; the ring a pilot must fly through
  ringScore: 100,
  gateScore: 150,
  landingBonus: 500,
  perfectLandingBonus: 250,
};

// World layout. The main runway lies along the X axis at z = 0, heading 090.
// The plane starts on it, nose pointing east. The strait runs north-east
// between Ember Island (west, big volcano) and Cinder Island (east, small one).
export const WORLD = {
  size: 5200, // metres across the terrain patch the renderer draws
  gridCells: 72, // terrain mesh cells per side; fine enough that the flat field reads flat
  seaLevel: 0,
  runwayX0: -450,
  runwayX1: 450,
  runwayZ: 0,
  runwayHeight: 12, // metres above sea level, the flattened field
  startX: -380,
  startZ: 0,
  startHeading: 90, // degrees, 90 = east, down the runway
  volcanoWest: { x: -950, z: 620, height: 640, radius: 620 },
  volcanoEast: { x: 1850, z: 1150, height: 470, radius: 520 },
  islandWest: { x: -1000, z: 900, height: 200, radius: 1100 },
  islandEast: { x: 1750, z: 1250, height: 170, radius: 1150 },
  islandNorth: { x: -1500, z: 1700, height: 95, radius: 750 },
  lighthouse: { x: 1180, z: -720 },
  townX0: 260,
  townX1: 780,
  townZ0: -260,
  townZ1: 260,
};

// The three missions. Each one is a different way to fly the same strait.
export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    short: 'Fly all 8 rings in order, then bring her home.',
    rings: 8,
    timeLimit: 0, // no clock; fuel is the limit
    fuel: 100,
    blurb: 'Eight rings over the strait. Clean lines pay double.',
  },
  {
    id: 'canyon',
    name: 'Canyon Time Trial',
    short: 'Ten low gates through the volcanic canyon. Beat the clock.',
    rings: 10,
    timeLimit: 240, // seconds; overtime still counts, score falls
    fuel: 100,
    blurb: 'Low, fast, between the walls. One mistake ends it.',
  },
  {
    id: 'landing',
    name: 'Island Landing',
    short: 'Take off, fly the circuit, grease the landing.',
    rings: 3, // three gates mark the circuit: climb-out, downwind, final
    timeLimit: 0,
    fuel: 100,
    blurb: 'Touch down on the numbers, soft as snowfall.',
  },
];

// Colours. Golden hour over a turquoise strait: warm sun, dark basalt cones,
// orange crater rims, white sand, pine green. One style, sea to sky.
export const PALETTE = {
  skyTop: '#1d4e89',
  skyMid: '#5ea3d8',
  skyHorizon: '#f6d9a0',
  sun: '#fff3c4',
  sunGlow: 'rgba(255, 236, 170, 0.5)',
  seaDeep: '#0e7fa8',
  seaShallow: '#2ec8d8',
  seaSparkle: 'rgba(255, 255, 255, 0.5)',
  sand: '#e3cd9a',
  sandWet: '#c9ad72',
  grassLow: '#5d8a44',
  grassHigh: '#7fae5c',
  forest: '#1f4d2e',
  rock: '#7d7468',
  basalt: '#2e2a28',
  crater: '#ff7a1a',
  lava: '#e8480f',
  runway: '#3a3d44',
  runwayEdge: '#f2f2ea',
  ringNext: '#ffb02e',
  ringPassed: '#37d67a',
  ringFar: '#d8dee6',
  planeBody: '#e85d1f',
  planeBelly: '#f6ead2',
  planeWing: '#f6ead2',
  planeTrim: '#1d3557',
  hud: '#eaf6ff',
  hudAmber: '#ffb02e',
  hudRed: '#ff5a4e',
  hudGreen: '#37d67a',
  panel: 'rgba(8, 16, 28, 0.74)',
  panelLine: 'rgba(234, 246, 255, 0.25)',
};

// Keyboard. Arrows fly the plane; W/S work the throttle; G gear; F flaps; C camera.
export const KEYS = {
  pitchUp: ['ArrowUp'],
  pitchDown: ['ArrowDown'],
  rollLeft: ['ArrowLeft'],
  rollRight: ['ArrowRight'],
  throttleUp: ['KeyW'],
  throttleDown: ['KeyS'],
  gear: ['KeyG'],
  flaps: ['KeyF'],
  camera: ['KeyC'],
  brake: ['KeyB'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
  mute: ['KeyM'],
  mission1: ['Digit1'],
  mission2: ['Digit2'],
  mission3: ['Digit3'],
  restart: ['KeyR'],
};

// Clamp a number into a range. Used everywhere a value must never escape,
// fuel first among them: the gauge never shows more than 100 or less than 0.
export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

// Whole percent, clamped to 0..100. The only way fuel is ever displayed.
export function fuelPercent(fuel) {
  return Math.round(clamp(fuel, 0, 100));
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

// Shortest signed difference between two headings, in degrees.
export function headingDiff(from, to) {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
