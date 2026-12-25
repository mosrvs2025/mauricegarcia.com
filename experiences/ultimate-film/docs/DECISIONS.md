# Decisions
- **It plays itself, and you can take over.** Every chapter has an autopilot that waits for a pause in input.
- **Only claims the app's repository makes.** Captions were checked against its README, changelog and source. Apps fly between phones only, because that is what the changelog describes.
- **The dash cam's live view is redrawn, and the page says so.** The wording ("Too close to the car ahead", "Braking hard ahead?", "Keep this"), the one-second gap and what it looks for come from `drive/RoadWatch.kt` and the changelog.
- **Echo, sensors, Room scan and mesh cameras** follow the changelog: Echo repeats a chirp too high to hear and times its echo "like a bat"; tile wording (Held, Tilted, Facing north-east, µT) is Blueprint's; Room scan gives length, width, height and floor area. The sonar room, readings and measurements in the film are illustrations, not data from a phone. The camera feed is a real second render from that phone's position.
- **412 MB to 9.4 MB is sample data** from the app's own "Smaller video ready" screen, not a measured result.
- **Alfie speaks his own lines**, copied from `PlayTalk.kt` in the app.
- **Trade resolution, never motion.** Render scale adapts from measured frame time.

## Verification status
- WORKING (headless Chrome, software rendering): autoplay through all fourteen chapters, touch throw, swipe to close, steering, Keep this, press to squeeze, chirps and distance, turning the phone and the room, switching cameras, tapping trackers, piano keys, clock drag, fling, picking a tool, keyboard, replay; wide, 344 px, 360x640, 690x829 and short landscape layouts.
- NOT MEASURED: frame rate on a physical GPU, tilt and shake on a real phone, speaker balance.
