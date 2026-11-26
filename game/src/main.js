// Ember Strait: the game loop and screens. Title, play, pause, end. The
// loop steps the plane at a fixed 1/60 s, checks rings and landings, and
// draws the world on one canvas and the HUD on a separate overlay canvas
// stacked above it. Screenshot scenes (?shot=) stage a fixed state and
// render one frame, so the cover is a real frame of the game.
import { STEP, BEST_KEY, VIEW_W, VIEW_H, FLIGHT } from './config.js';
import { createInput } from './input.js';
import { createPlane, stepPlane, onRunway, altitudeAglFt } from './physics.js';
import { buildMesh, meshHeight, buildTown, buildTrees } from './world.js';
import { renderWorld } from './render.js';
import { drawCockpit } from './cockpit.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { createAudio } from './audio.js';
import { createMission, checkRings, judgeLanding, stepMission, setMessage, missionSummary, nextRing } from './missions.js';
import { stageShot } from './shots.js';

const worldCanvas = document.getElementById('world');
const hudCanvas = document.getElementById('hud');
const worldCtx = worldCanvas.getContext('2d');
const hudCtx = hudCanvas.getContext('2d');
const statusEl = document.getElementById('status');

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}
function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage is a nicety, never a blocker.
  }
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7) || 7;

const mesh = buildMesh(seed);
const town = buildTown();
const trees = buildTrees();
const input = createInput();
const audio = createAudio();

const game = {
  screen: 'title', // title | play | pause | end
  cockpit: false,
  plane: createPlane(),
  mission: createMission(0),
  best: readBest(),
  time: 0,
  endTitle: '',
  endLines: [],
  stallBeep: 0,
  shot: Boolean(shotName),
};

function groundUnder(plane) {
  return meshHeight(mesh, plane.x, plane.z);
}

function startMission(index) {
  game.mission = createMission(index);
  game.plane = createPlane();
  game.plane.fuel = game.mission.def.fuel;
  game.screen = 'play';
  game.cockpit = false;
  audio.unlock();
  audio.click();
  setMessage(game.mission, game.mission.def.short, 5);
}

function endGame(title, lines) {
  game.screen = 'end';
  game.endTitle = title;
  game.endLines = lines;
  if (game.mission.score > game.best) {
    game.best = game.mission.score;
    saveBest(game.best);
  }
}

function finishMissionLanding(plane, sinkFpm) {
  const mission = game.mission;
  const allRingsDone = mission.ringsHit >= mission.ringsTotal;
  // The landing only scores when it finishes the mission. An early
  // touchdown is just a touch-and-go: no points, so bouncing on the runway
  // can never farm the score, and the mission carries on.
  if (mission.def.id === 'canyon') {
    const judged = judgeLanding(mission, plane, sinkFpm);
    audio.touchdown(sinkFpm < 300);
    mission.done = true;
    mission.result = 'complete';
    endGame('TIME TRIAL DONE', missionSummary(mission));
    return;
  }
  if (!allRingsDone) {
    audio.touchdown(sinkFpm < 300);
    setMessage(mission, 'Down early. The rings are still waiting. Take off again.', 5);
    return;
  }
  const judged = judgeLanding(mission, plane, sinkFpm);
  audio.touchdown(sinkFpm < 300);
  mission.done = true;
  mission.result = 'landed';
  endGame('MISSION COMPLETE', [...missionSummary(mission), judged.quality]);
}

function stepGame(dt) {
  const plane = game.plane;
  const mission = game.mission;
  if (plane.fuel <= 0) plane.throttle = 0;

  const ctl = {
    pitch: input.pitch(),
    roll: input.roll(),
    throttleUp: input.throttleUp(),
    throttleDown: input.throttleDown(),
    brake: input.brake(),
  };
  const ground = groundUnder(plane);
  const sinkBefore = plane.verticalSpeed;
  const event = stepPlane(plane, dt, ground, ctl);

  if (input.toggleGear()) {
    plane.gear = !plane.gear;
    audio.click();
    setMessage(mission, plane.gear ? 'Gear down' : 'Gear up', 2);
  }
  if (input.toggleFlaps()) {
    plane.flaps = !plane.flaps;
    audio.click();
    setMessage(mission, plane.flaps ? 'Flaps down' : 'Flaps up', 2);
  }
  if (input.toggleCamera()) {
    game.cockpit = !game.cockpit;
    audio.click();
  }
  if (input.toggleMute()) audio.setMuted(!audio.isMuted());
  if (input.togglePause()) {
    game.screen = 'pause';
    return;
  }
  if (input.restart()) {
    startMission(mission.index);
    return;
  }

  if (event === 'takeoff') {
    setMessage(mission, 'Airborne. Fly the course.', 4);
  } else if (event === 'landed') {
    finishMissionLanding(plane, -sinkBefore);
  } else if (event === 'strike') {
    audio.crash();
    setMessage(mission, `Terrain strike. Damage ${Math.round(plane.damage)}%.`, 4);
  } else if (event === 'crash') {
    audio.crash();
    mission.result = 'crashed';
    endGame('CRASHED', missionSummary(mission));
    return;
  } else if (event === 'ditch') {
    audio.crash();
    mission.result = 'ditched';
    endGame('DITCHED IN THE STRAIT', missionSummary(mission));
    return;
  }

  // Rings and gates.
  const hit = checkRings(mission, plane);
  if (hit) {
    if (mission.def.id === 'canyon') audio.gate();
    else audio.ring();
    setMessage(
      mission,
      hit.clean
        ? `Ring ${mission.ringsHit}/${mission.ringsTotal}: clean line, +${hit.earned}`
        : `Ring ${mission.ringsHit}/${mission.ringsTotal}: +${hit.earned}`,
      3,
    );
    if (mission.ringsHit >= mission.ringsTotal) {
      if (mission.def.id === 'canyon') {
        mission.done = true;
        mission.result = 'complete';
        const timeBonus = Math.max(0, Math.round((mission.def.timeLimit - mission.time) * 2));
        mission.score += timeBonus;
        endGame('TIME TRIAL DONE', [...missionSummary(mission), `Time bonus +${timeBonus}`]);
        return;
      }
      setMessage(mission, 'All rings flown. Land on runway 09 to finish.', 6);
    }
  }

  const missionEvent = stepMission(mission, dt, plane);
  if (missionEvent === 'outoffuel') {
    mission.result = 'outoffuel';
    endGame('OUT OF FUEL', missionSummary(mission));
    return;
  }
  if (mission.timeLeft === 0 && mission.def.timeLimit > 0 && !mission.done) {
    setMessage(mission, 'Clock run out. The score stands as flown.', 4);
  }

  // Stall warning, at most once a second.
  if (plane.stalled) {
    game.stallBeep -= dt;
    if (game.stallBeep <= 0) {
      audio.stallWarn();
      game.stallBeep = 1;
    }
  }
  audio.update(plane, dt);
}

function renderFrame() {
  const plane = game.plane;
  const mission = game.mission;
  const ground = groundUnder(plane);
  const rings = mission.rings.map((r) => ({
    x: r.x,
    z: r.z,
    y: r.y,
    r: r.r,
    state: r.state,
  }));
  renderWorld(worldCtx, VIEW_W, VIEW_H, {
    plane,
    mesh,
    town,
    trees,
    rings,
    time: game.time,
    cockpit: game.cockpit,
  });
  if (game.cockpit && game.screen !== 'title') {
    drawCockpit(worldCtx, VIEW_W, VIEW_H, plane, ground, game.time);
  }
  const hudState = {
    plane,
    ground,
    cockpit: game.cockpit,
    mission: mission.def,
    missionDone: mission.done,
    ringsHit: mission.ringsHit,
    ringsTotal: mission.ringsTotal,
    score: mission.score,
    best: game.best,
    timeLeft: mission.timeLeft,
    time: game.time,
    screen: game.screen,
    nextRing: nextRing(mission),
    message: mission.messageTime > 0 ? mission.message : '',
  };
  if (game.screen === 'title') {
    drawTitle(hudCtx, VIEW_W, VIEW_H, game.best);
  } else if (game.screen === 'end') {
    drawHud(hudCtx, VIEW_W, VIEW_H, hudState);
    drawEnd(hudCtx, VIEW_W, VIEW_H, game.endTitle, game.endLines);
  } else if (game.screen === 'pause') {
    drawHud(hudCtx, VIEW_W, VIEW_H, hudState);
    drawEnd(hudCtx, VIEW_W, VIEW_H, 'PAUSED', ['Press P to keep flying']);
  } else {
    drawHud(hudCtx, VIEW_W, VIEW_H, hudState);
  }
  const alt = altitudeAglFt(plane, ground);
  statusEl.textContent =
    `Ember Strait. Speed ${Math.round(plane.speed)} knots, altitude ${alt} feet, ` +
    `heading ${Math.round(plane.heading)}, score ${mission.score}.`;
}

// Screenshot staging: one fixed frame, then signal readiness.
if (shotName) {
  const staged = stageShot(shotName, seed);
  game.plane = staged.plane;
  game.mission = staged.mission;
  game.screen = staged.screen;
  game.cockpit = staged.cockpit;
  game.time = 1.2;
  if (staged.mission.ringsHit >= 0) {
    const next = nextRing(staged.mission);
    if (next) next.state = 'next';
  }
  renderFrame();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.time += dt;
    if (game.screen === 'title') {
      const choice = input.missionKey();
      if (choice >= 0) startMission(choice);
      else if (input.confirm()) startMission(0);
      // Gentle backdrop: the parked plane on the runway, camera drifting.
      game.plane.heading = 90 + Math.sin(game.time * 0.05) * 4;
    } else if (game.screen === 'play') {
      acc += dt;
      while (acc >= STEP) {
        stepGame(STEP);
        acc -= STEP;
        if (game.screen !== 'play') break;
      }
    } else if (game.screen === 'pause') {
      if (input.togglePause()) game.screen = 'play';
    } else if (game.screen === 'end') {
      const choice = input.missionKey();
      if (choice >= 0) startMission(choice);
      else if (input.restart()) startMission(game.mission.index);
    }
    renderFrame();
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
