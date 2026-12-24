# Launcher demo

One phone, two modes, in the Ultimate section of the home page and on `/projects/ultimate`.

- **Watch it.** The 32-second recording. Plays muted once it is mostly on screen, pauses off screen, stops at the end and offers the switch to "Try it". Play, pause, sound, captions, a scrubber and chapters. It does not start by itself under reduced motion or Data Saver, or after the visitor has used the controls.
- **Try it yourself.** A small launcher whose apps are this site's own projects. It is a separate chunk, downloaded only on interest.
  - **Alfie** can be thrown. Gently he bounces and knocks the tiles; past `SPLAT_SPEED` he sticks to a side wall or the ceiling, drips, and lets go after about 4 seconds. Keyboard: arrows throw, Shift throws harder, Enter pops him up or off.
  - **The A to Z edge** is a slider over every listed project.
  - **Search or ask** finds a project, or offers a one-tap handoff to Claude, ChatGPT, Gemini or Grok. The site never answers, stores, tracks or sends the question; it builds a link that points the assistant at `/llms.txt`. Gemini has no documented way to fill in its box, so the question is copied instead.
  - **Torch** lights the page behind the phone.

Under reduced motion Alfie goes where he is dragged and nothing is animated. The frame loop stops when he is at rest, off screen or the tab is hidden.

## Files

`components/launcher/` (`LauncherStage`, `DemoPlayer`, `Sandbox`, `useBot`), `lib/launcher/` (`physics` is pure and tested, `draw`, `apps`, `find`, `ask`, `demo`), `app/launcher.css`, and the `--lp-*` device colours in `app/tokens.css`. Tests: `tests/launcher.test.ts`.

## Replacing the video

The file is the phone screen cropped out of the 1080x1920 short, so it fills the frame. The full Short stays linked.

```bash
ffmpeg -i short.mp4 -vf "crop=756:1680:162:216,scale=576:1280:flags=lanczos" -c:v libx264 -profile:v high -preset veryslow -crf 26 \
  -pix_fmt yuv420p -c:a aac -b:a 80k -movflags +faststart -map_metadata -1 public/projects/ultimate-demo.mp4
```

Then update the poster, `ultimate-demo.vtt`, and the chapters and link in `lib/launcher/demo.ts`.
