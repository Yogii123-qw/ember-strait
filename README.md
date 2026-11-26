# Ember Strait

A volcanic island flight game. You fly a small prop plane across a turquoise
strait between two volcanoes, thread rings over the water, run a low canyon
time trial, and land on a short island strip. The world is drawn by hand on
Canvas 2D: no library, no downloaded assets, no network request. Sound is
synthesised with WebAudio.

## How to play

Open `game/index.html` in a desktop browser, or serve the game folder:

```sh
node serve.ts
# then open http://localhost:8080
```

Press 1, 2 or 3 on the title screen to pick a mission.

| Key | Action |
| --- | --- |
| Arrow keys | Pitch and roll |
| W / S | Throttle up / down |
| G | Landing gear |
| F | Flaps |
| C | Chase view / cockpit view |
| B | Brake |
| P or Esc | Pause |
| M | Mute |
| R | Restart the mission |

## Missions

1. **Ring Run.** Fly 8 rings over the strait, then land on runway 09. A clean
   line through the middle of a ring, wings near level, scores double.
2. **Canyon Time Trial.** Fly 10 low gates through the canyon between the
   volcanoes against a 240 second clock. Unused time adds to the score.
3. **Island Landing.** Take off, fly a three gate circuit, and land soft on
   the centreline. The landing is scored on touchdown softness and
   centreline accuracy.

Fuel burns as you fly, and hard terrain strikes damage the airframe. Watch
the fuel bar and the damage bar, and mind the stall warning: nose down, full
throttle.

## Cockpit

Press C for the cockpit view: a lit six pack (artificial horizon, airspeed,
altimeter, heading, vertical speed, turn coordinator), a yoke that follows
your bank, and a throttle quadrant. The prop disc spins ahead of the
windscreen.

## Structure

```
game/
  index.html        page, two stacked canvases (world below, HUD above)
  src/
    config.js       tuning, world layout, missions, palette, helpers
    input.js        keyboard state, held axes and one shot actions
    physics.js      flight model: stall, fuel, gear, flaps, landings
    world.js        terrain heightmap, volcanoes, town, pines, courses
    aircraft.js     the plane, drawn as shaded polygons
    render.js       chase and cockpit cameras, world painter
    cockpit.js      six pack panel, yoke, throttle quadrant
    hud.js          overlay HUD: heading tape, speed, altitude, fuel, mission
    audio.js        WebAudio engine, wind, rings, touchdown, stall
    missions.js     mission state, ring checks, landing judgement
    shots.js        staged screenshot scenes behind ?shot=
    main.js         loop, screens, wiring
main.ts             hand in program: copies game/ and screenshots/, writes dossier.json
serve.ts            tiny static server for local play
```

The best score is kept in the browser local storage.

## License

MIT. See LICENSE.
