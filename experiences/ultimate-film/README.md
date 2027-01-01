# Ultimate+, the playable film

Source for the page served at `/ultimate`. Plain JavaScript modules and GLSL, no runtime dependencies. The renderer, sky, water and synth come from `experiences/single-sun/src`.

- Build: `cd experiences/ultimate-film && npm i --no-save esbuild @fontsource/outfit && node build.mjs`, then copy both `dist/index.html` and `dist/privacy.html` to `public/ultimate/`. The policy uses the site’s `marked` dependency and lives in `src/privacy.md`.
- `src/main.js` flow, physics and input. `src/shaders.js` phone, goo, burn, shatter, lamp, cube, lightning. `src/scenes.js` the night drive, the jelly video, piano keys, the globe. `src/sense.js` the sonar room, light lines, scanned room and the camera feed. `src/octo.js` the octopus. `src/audio.js` the beat and sound effects.
- `src/tools.json` is every tool Ultimate+ registers in `UltimateApp.kt` (54 on Dec 24, 2026), with the app's own names and taglines. Icons are Material icons (Apache-2.0), the ones the app uses.
- `img/` is resized from `docs/screenshots` in the public `ultimate-android` repository: the app's own screens on a simulated phone with sample data. `film.webp` is frames from Children of a Single Sun.
- What has and has not been verified: `docs/DECISIONS.md`.
