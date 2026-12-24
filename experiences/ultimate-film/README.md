# Ultimate+, the playable film

Source for the page served at `/ultimate`. Plain JavaScript modules and GLSL, no runtime dependencies. The renderer, sky, water and synth come from `experiences/single-sun/src`.

- Build: `cd experiences/ultimate-film && npm i --no-save esbuild @fontsource/outfit && node build.mjs`, then copy `dist/index.html` to `public/ultimate/index.html`.
- `src/main.js` flow, physics and input. `src/shaders.js` phone, goo, burn, shatter, lamp, cube, lightning. `src/octo.js` the octopus. `src/audio.js` the beat and sound effects.
- `img/` is resized from `docs/screenshots` in the public `ultimate-android` repository: the app's own screens on a simulated phone with sample data.
- What has and has not been verified: `docs/DECISIONS.md`.
