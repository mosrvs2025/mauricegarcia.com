# Decisions
- **It plays itself, and you can take over.** Every chapter has an autopilot that waits for a pause in input.
- **Only claims the app's repository makes.** Captions were checked against its README and changelog. Apps fly between phones only, because that is what the changelog describes.
- **Alfie speaks his own lines**, copied from `PlayTalk.kt` in the app.
- **Trade resolution, never motion.** Render scale adapts from measured frame time.

## Verification status
- WORKING (headless Chrome, software rendering): autoplay through all chapters, touch throw, swipe to close, clock drag, fling, keyboard, replay; wide, 344 px, 690x829 and short landscape layouts.
- NOT MEASURED: frame rate on a physical GPU, tilt and shake on a real phone, speaker balance.
