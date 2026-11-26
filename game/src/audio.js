// Ember Strait: synthesised sound. No audio files, no network: every sound
// is built with WebAudio. Engine hum follows throttle, wind follows speed,
// rings chime, touchdowns thud, and the stall warning warbles.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    } catch {
      return false;
    }
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 93;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped noise through a bandpass, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSource.start();
    return true;
  }

  function tone(freq, dur, type, vol, when) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.18, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    // Call on the first user gesture; browsers need one before sound starts.
    unlock() {
      ensure();
    },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    // Per-frame: engine pitch and volume follow throttle, wind follows speed.
    update(plane, dt) {
      if (!ctx || muted) return;
      const targetEngine = plane.onGround && plane.throttle < 0.05 ? 0 : 0.05 + plane.throttle * 0.10;
      const targetFreq = 55 + plane.throttle * 75 + plane.speed * 0.12;
      engineGain.gain.setTargetAtTime(targetEngine, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.1);
      engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 900, ctx.currentTime, 0.1);
      const windTarget = plane.onGround ? 0 : Math.min(0.16, (plane.speed / 205) * 0.16);
      windGain.gain.setTargetAtTime(windTarget, ctx.currentTime, 0.15);
      windFilter.frequency.setTargetAtTime(500 + plane.speed * 4, ctx.currentTime, 0.15);
    },
    ring() {
      tone(880, 0.35, 'sine', 0.22);
      tone(1318, 0.4, 'sine', 0.18, 0.07);
    },
    gate() {
      tone(659, 0.3, 'sine', 0.2);
      tone(988, 0.35, 'sine', 0.16, 0.06);
    },
    touchdown(soft) {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, t0);
      osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.25);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(soft ? 0.3 : 0.5, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    },
    crash() {
      tone(70, 0.6, 'sawtooth', 0.3);
      tone(45, 0.8, 'sine', 0.35, 0.05);
    },
    stallWarn() {
      tone(1180, 0.12, 'square', 0.06);
    },
    click() {
      tone(520, 0.07, 'sine', 0.12);
    },
  };
}
