# Decisions
- **Raw WebGL2, no engine.** One self-contained HTML file, no external requests. Every world is custom shaders, so a scene graph added weight and no value.
- **One wave equation for everything.** `wave` in `engine.js` is a damped 2-D wave simulation plus a colour field. Water, mycelium, city windows, bike wake and the lantern crowd all read the same texture.
- **The melody is the save file.** `audio.js` quantises what the visitor plays into a 32-step motif, plus a small Markov table of note-to-note moves. Every world performs it. Kept in localStorage.
- **Trade resolution, never motion.** Render scale adapts per world from measured frame time (floor 0.4).
- **Sky is a dome rendered a few bands per frame.** Real single scattering and volumetric clouds, shared by reflection, refraction and the eye.

## Verification status
- WORKING (checked in headless Chrome with software rendering): full loop through all worlds and back, taps, navigation, mute, wide / narrow / near-square layouts, simulated half-fold.
- NOT MEASURED: frame rate on a physical GPU, real Galaxy Z Fold 6 hinge posture, tilt sensors, loudspeaker balance.
