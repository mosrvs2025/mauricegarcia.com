# Children of a Single Sun

Source for the page served at `/single-sun`. Plain JavaScript modules and GLSL, no runtime dependencies.

- Build: `cd experiences/single-sun && npx esbuild --version && npm i --no-save esbuild && node build.mjs`, then copy `dist/index.html` to `public/single-sun/index.html`.
- `src/engine.js` renderer, sky, wave floor, post. `src/audio.js` music engine. `src/world1.js` to `world5.js` the worlds. `src/main.js` flow and input.
- Design notes and what has and has not been verified: `docs/DECISIONS.md`.
