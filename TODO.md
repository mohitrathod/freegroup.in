# TODO

## Pocket Rally: drivable Hot Wheels-style vertical loop

Add a vertical "looper" track to the Pocket Rally 3D game that the car can actually drive around, placed a little away from the existing roads. A previous attempt was removed because the physics felt wrong. Re-implement carefully.

### Relevant files
- `games/pocket-rally/drive.js` — game logic, track height sampling, car physics, animation loop, camera.
- `games/pocket-rally/index.html` — HUD/canvas markup and mobile controls.

### Current architecture (important constraints)
- The car is driven in the XZ plane with yaw only (`car.rotation.y`). Forward is local `-Z`.
- Ground/track height is a heightfield via `trackHeight(x,z)` (ramps + `stuntHeight` triangles). This cannot represent a vertical loop, because a loop overlaps the same X/Z at different heights.
- A drivable loop therefore needs a dedicated path/state branch, not the heightfield.
- Speed max is ~15 (units/sec). `car.position` is the wheel-contact point.
- Keep the existing ramp/stunt-lane behavior untouched.

### Suggested placement
- Build the loop on the grass, clear of the road grid. Road avenues are at `x = -28, -4, 24`; streets at `z = -36, -12, 10, 34` (7 wide). A spot like `(12, 24)` is clear.
- Previous geometry: vertical torus (plane = XY, normal = Z) with radius 5 and tube 0.5, orange `0xff680c`, rails `0xffad24`, supports `0x345c73`. Build in a group so the whole thing can be moved.

### Physics requirements
1. Smooth entry: the inside/bottom of the loop must meet the grass at ground height (~0.06) so the car does not teleport up. For a torus of radius `R` and tube `t`, set the loop center Y so the inner bottom surface is at ground: `centerY = R - t + 0.06`; car contact radius is `inner = R - t`.
2. Path: let `a` be the loop angle from the bottom. Car position:
   `x = cx + inner*sin(a)`, `y = centerY - inner*cos(a)`, `z = cz`.
   Tangent is `(cos(a), sin(a), 0)`.
3. Orientation: set car rotation order `ZYX` and use `car.rotation.set(0, -PI/2, a, 'ZYX')` so local `-Z` follows the tangent and local up points toward the loop center (car is upside-down at the top, as it should be). Reset `coupe` local tilt to 0 while in the loop.
4. Speed: advance `a += speed / inner * dt`. Apply gravity along the tangent and throttle:
   `speed += (throttle*drive - g*sin(a)) * dt`.
   Pick `g` and `drive` so an entry around 10-12 can complete with no throttle, and ~8 can complete while holding throttle. (A prior tune used `g=4`, `drive=4`, `inner=4.5`.)
5. Too slow in the upper half: the car must leave the track, not be force-clamped through. Inward normal force is `N = m*(v^2/r + g*cos(a))`; require `v^2 >= -g*inner*cos(a)` when `cos(a) < 0`. On failure, detach tangentially: convert tangent velocity to `speed = |v*cos(a)|`, `verticalSpeed = v*sin(a)`, clear the loop state, then let normal physics drop the car.
6. Exit at the bottom (`a >= 2*PI`): clear the loop state, keep the car moving forward horizontally, give a small upward hop.
7. Re-entry: enter only near the bottom, heading roughly +X (`forwardX > 0.5`), close to the loop footprint, above a speed threshold (e.g. > 8), and only when not on cooldown. Add a cooldown after exit/detach so it does not instantly re-trigger.
8. Camera: while looping, keep the camera upright (yaw-only orientation) so it does not go underground; the car itself should tumble. Clamp nothing else unexpectedly.

### Acceptance checks
- `cp games/pocket-rally/drive.js /tmp/drive.mjs && node --check /tmp/drive.mjs`
- Load `http://localhost:8000/games/pocket-rally/` with the headless Chromium used previously; HUD should show `000 km/h  ·  Fuel ...`; no console errors.
- Manual: drive to the loop from the left heading +X. Car should ride up the inside smoothly, be upside-down at the top, and exit at the bottom without teleporting. Entering too slow should make it fall off rather than cheat.

### Note
The mobile footer buttons were already raised 14px on touch devices in `index.html`; do not revert that.
