# UNKNOWN SIGNAL
### A SAME SAME STUDIO game prototype

A top-down investigation and facility-restoration prototype set inside the underground NEXUS-09 research complex.

## Current playable build
- Responsive main menu and game HUD.
- Top-down facility map with six named sectors.
- Keyboard movement (WASD / arrow keys).
- Touch joystick and interaction button for mobile browsers.
- Three interactive system objectives: Power Routing, Signal Calibration, and Record Verification.
- Signal interference events and an investigation log.
- Pause, replay, map panel, and completion state.

## Run
Open `index.html` in a modern browser, or serve this folder with any static web server. The game uses native HTML, CSS, and JavaScript modules; no build step is required. An internet connection is used only for the optional Google Fonts typography. System fonts remain available as fallbacks.

## Important multiplayer status
This commit is a **single-player prototype**. It does not contain WebRTC matchmaking, signaling, a room directory, or a game server. The UI labels the network as offline and does not display fake player counts. Public automatic matchmaking requires a separately deployed signaling/matchmaking service; it cannot be provided by static files alone.

## Next development milestone
Build and test the real signaling and matchmaking service, then add host-authoritative synchronization, role privacy, evidence review, and the complete 4–10 player match loop. Do not treat this prototype as an online multiplayer release.

## Controls
- PC: WASD / arrow keys to move, E to interact, M to show the sector map, Esc to pause.
- Mobile: left virtual joystick to move, INTERACT button to use a nearby terminal.

## Project
UNKNOWN SIGNAL — Same Same Studio
