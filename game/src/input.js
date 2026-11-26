// Ember Strait: keyboard input. Holds the live key set, fires one-shot
// actions (gear, flaps, camera, pause) exactly once per press, and keeps the
// game keys from scrolling the page.
import { KEYS } from './config.js';

const GAME_KEYS = new Set([
  ...KEYS.pitchUp,
  ...KEYS.pitchDown,
  ...KEYS.rollLeft,
  ...KEYS.rollRight,
  ...KEYS.throttleUp,
  ...KEYS.throttleDown,
  ...KEYS.gear,
  ...KEYS.flaps,
  ...KEYS.camera,
  ...KEYS.brake,
  ...KEYS.pause,
  ...KEYS.confirm,
  ...KEYS.mute,
  ...KEYS.mission1,
  ...KEYS.mission2,
  ...KEYS.mission3,
  ...KEYS.restart,
]);

export function createInput() {
  const down = new Set();
  const pressed = new Set();

  function onKeyDown(event) {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function held(codes) {
    for (const code of codes) if (down.has(code)) return true;
    return false;
  }
  function wasPressed(codes) {
    for (const code of codes) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
    }
    return false;
  }

  return {
    // Continuous axes, -1..1.
    pitch() {
      return (held(KEYS.pitchDown) ? 1 : 0) - (held(KEYS.pitchUp) ? 1 : 0);
    },
    roll() {
      return (held(KEYS.rollRight) ? 1 : 0) - (held(KEYS.rollLeft) ? 1 : 0);
    },
    throttleUp: () => held(KEYS.throttleUp),
    throttleDown: () => held(KEYS.throttleDown),
    brake: () => held(KEYS.brake),
    // One-shot actions, true only on the frame the key went down.
    toggleGear: () => wasPressed(KEYS.gear),
    toggleFlaps: () => wasPressed(KEYS.flaps),
    toggleCamera: () => wasPressed(KEYS.camera),
    togglePause: () => wasPressed(KEYS.pause),
    toggleMute: () => wasPressed(KEYS.mute),
    confirm: () => wasPressed(KEYS.confirm),
    restart: () => wasPressed(KEYS.restart),
    missionKey() {
      if (wasPressed(KEYS.mission1)) return 0;
      if (wasPressed(KEYS.mission2)) return 1;
      if (wasPressed(KEYS.mission3)) return 2;
      return -1;
    },
    // Clear the one-shot queue at the end of a frame.
    endFrame() {
      pressed.clear();
    },
  };
}
