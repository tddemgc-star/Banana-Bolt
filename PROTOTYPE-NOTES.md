# Banana Bolt prototype update

## What changed
- Added the missing `src/components/RunnerGame.tsx` interface imported by `src/routes/index.tsx`.
- Connected the existing canvas game engine to a React lifecycle (start, HUD updates, cleanup).
- Added start, pause, resume, game-over and restart overlays.
- Added score, banana, combo and personal-best HUD elements.
- Added visible jump and slide touch controls for phones/tablets while retaining keyboard and canvas swipe controls.
- Added a sound toggle.

## Controls
- Desktop: Space / Up Arrow to jump; Down Arrow to slide; P / Escape to pause; M to mute.
- Mobile: use the JUMP and SLIDE buttons; tapping the playfield jumps and swiping down slides.

## Build verification
The TSX file was syntax-transpiled successfully. A full TypeScript/build check could not be completed in this environment because project dependencies were not installed and `npm ci` timed out. Run `npm ci`, then `npm run typecheck` and `npm run build` in an environment with package registry access.
