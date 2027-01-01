# Navigation playground

Run Halo's example server and open [the playground](http://127.0.0.1:8080/examples/navigation/).
Select an environment. Use Reset view or Home whenever you lose your bearings.
Pause stops the exercise. Grid gives you a fixed reference and Instruments hides
or shows the camera display. Switch environments to compare the same gesture.

## Where will W take me?

For ground or action movement, opt in with `navigationProfile("ground", {jump:true})`
and pass a `jump` callback to `bindProfileInput`. Space (remap with `keys.jump`)
and the standard gamepad south button fire once per press. The right trigger
still selects. Without this option the south button selects as before.
Use the same callback for touch. The game decides when grounded and applies gravity.

| Environment | W/S and A/D | Left drag | Right drag | Wheel | Z/C |
| --- | --- | --- | --- | --- | --- |
| Document | Zoom and pan sideways | Look on empty space | Pan | Zoom | Off |
| Strategy board | Zoom and pan sideways | Orbit the target | Pan | Zoom | Off |
| Grounded | Walk and sidestep | Look | Off | Off | Off |
| First-person action | Walk and sidestep | Fire or interact | Look | Game action | Off |
| Upright spatial | Travel along the view and strafe | Look | Pan | Move along view | Off |
| Unrestricted spatial | Travel along the view and strafe | Look through vertical | Pan | Opt in | Roll |
| True flight | Travel and strafe along local axes | Turn around local axes | Pan | Opt in | Roll |
| Vehicle | Drive and steer | Look independently | Off | Off | Off |
| Follow | Change distance and pan sideways | Orbit the subject | Offset the target | Distance | Off |
| Side View | Climb or descend and walk sideways | Double-click nearby target | Off | Off | Act left/right |

### Side View

Open the playground with `#side`. Use E to lift, D twice to walk to the
switch and E to drop. Press W to step onto the crate, D twice to reach the ladder and W to climb. Space acts
in the facing direction. Try Q over the red brick to the left after reset.
Follow toggles horizontal tracking. Touch buttons and standard gamepad
D-pad, shoulders and A provide the same actions.

The standalone 2D example exports `sideViewProfile` and `bindSideView`
from `examples/navigation/side-view.js`. Pass a surface, enabled predicate,
command handler, pointer picker and highlight handler. Call read each frame
for gamepad edges and dispose on exit. The host decides whether an action
means dig, lift or drop. The 3D camera profiles are unchanged.


- **Document and Strategy board** use W to zoom in and S to zoom out.
  Keys zoom around the center. The wheel can zoom around the pointer.
  Pan sideways with A/D. T/G move up and down the page in Document.
  On a strategy board T/G strafe along camera up and down. Look at a
  shallow angle to lift or lower the camera and its target together.
  When looking straight down, the same keys move across the terrain.
  Press X for continuous zoom in. X again, S, the wheel or the near limit
  ends auto-zoom. Hold Shift to zoom or pan faster.
- **Shift** speeds up travel. In True flight hold W or toggle X, then hold
  Shift to accelerate continuously from 8 to 32 m/s in the playground.
  Release Shift to ease back to cruise. Stop directional input to stop.
  In Vehicle, Shift gets you to the same top speed sooner. Release W to coast.
- **X** toggles continuous forward travel in Grounded and the three flying
  views. You can still steer. Press X again, S or Escape to stop. Leaving the
  window cancels travel. In Vehicle, X holds forward throttle while you steer.
  X again releases it to coast. S cancels and brakes. A vehicle with
  separate brakes can cancel with its brake control. X is off in Follow.
  For a driver, choose movement and camera separately. On rails W and S
  control power and braking. Release and press again at rest for reverse.
  Free driving adds A/D steering. Gravity riders tuck and brake without
  reversing. Use wheel or +/- for distance on external views.
  In Follow, turning, panning and zooming keep the subject attached until
  an explicit view change. Chase alone waits 750 ms after a glance then
  returns smoothly over 1–1.5 seconds. Cab looks from the vehicle, orbit
  inspects around it, and free navigation detaches. Physical head tracking
  always owns the headset view.
- **Q/E** turn horizontally (yaw). **R/F** look up or down (pitch).
  Both pairs control orbit in board and follow views. In Document, look
  left/right with Q/E and up/down with R/F or left drag on empty space.
  Both angles stop at 65° from straight ahead to keep the graph in front.
  Drag a card to edit its position. Shift-drag selects an area in editors.
  **Z/C** bank around the forward axis (roll) only in unrestricted space and flight.
  **T/G** move along local up/down in the three flying views.
- Click to select a target. An interactive item gets the drag before the
  background. Right click can open context actions. Right drag pans where
  available. The wheel scrolls a panel when over it. Middle drag can zoom
  in flat editors. Typing and shortcuts such as Ctrl+Z retain their usual meaning.
- On a standard gamepad, the left stick moves and the right stick looks or
  orbits. In the playground the left stick button speeds up movement, shoulder
  buttons roll, A or right trigger selects, B cancels, X resets the exercise
  and Y focuses the selector. The letter X on a gamepad is an action button,
  distinct from keyboard X.

## First-person action

Choose the mouse bindings for the current activity. If the primary button
fires, attacks or interacts, reserve it for that action, including held fire.
Use right drag to look or turn. Keep the player's position fixed during the
drag. WASD can still move a walking player independently. In a fixed shooting
gallery, keep the player at the station and allow aiming.

Choose First-person action in the playground. Use `navigationProfile("action")`
with `bindProfileInput` for a full input loop. Read `firing` for held primary
input and supply `select`, `release`, `aim` and `secondary` callbacks as needed.
Games with existing movement and touch handlers can call `createActionPointer`
from the profile input module with the same profile and callbacks named
`primary`, `release`, `aim`, `rotate` and `secondary`. Forward mouse events to
`down`, `move`, `up` and `cancel`. Cancel on capture loss and pause.
The playground's Grounded example uses left drag for exploration.
The standalone HUD includes the profile definitions for its controls help.
When those definitions change, check both the HUD and Controls archives
and version each changed package before tagging the host.
When implementing a right-click action as well, distinguish a tap from a
drag and test turning while firing. Releasing a drag must never trigger the tap.

## Try these comparisons

1. Look toward Review in Document, then press W. The card under the center
   stays there as you approach. Reset to face the page squarely again.
2. Orbit the village to see behind a house. The ground stays below you.
3. Look up 30 degrees and press W on the road, then at the console. You walk
   along the ground in the first case and climb in the second.
4. Trace a rectangle around the console and return to center. Perspective
   changes as you look away. The top edge should be level when you face it again.
   Upright pitch stops just short of straight up or down to avoid flipping over.
5. Fly past vertical in the network. Screen-facing labels stay readable even
   when the graph turns upside down. Use the grid to check your orientation.
6. Bank, then yaw in flight. Turns follow your tilted local up. Combining pitch
   and yaw can introduce roll. Spatial exploration uses world up for yaw.
7. Look sideways while driving. The road direction and your view separate.
   In Follow the car drives itself. Orbit or change distance without steering it.

## Read the HUD

The attitude indicator has fixed gold wings. Blue is sky, brown is ground.
The horizon tilts with bank and moves down as you look up. Pitch and roll
are in degrees. The compass uses world −Z as north. The document and board
show relative zoom, Follow shows range, and space uses a reference yaw.
Speed is camera translation in scene units per second (one unit represents
one meter in the exercises). AUTO indicates continuous movement.

The inset is a top view. Gold is the rig direction. Green is the camera
direction. A **rig** is the moving frame carrying your head and controllers.
The **camera** is the viewpoint. Your headset adds a tracked pose inside
the rig. Tracked controllers have positions and pointing rays of their own.
The optional L/R marks show supplied tracked hand positions relative to the
rig. A standard gamepad has no tracked position.

## Scene, desktop HUD and VR shell

Open the VR shell simulator. The console is a **scene** object at a fixed
location. The instrument strip is a **desktop HUD** at a fixed place on
your screen. The blue window represents a **VR HUD** on a shell centered
around your initial head position in the rig. Try this experiment.

1. Set Panel bearing to +90°. You have parked it to your right.
   Left drag to look right and find it. Look forward again and it stays
   to your right, out of sight. Q/E rotates your whole rig, including the
   shell. W moves the rig and shell past the console.
2. Reset and bring the panel near. Lean left and right. The camera moves
   inside the rig and the panel stays put. Its face points toward the
   shell center like a billboard. Turning your head never summons it.
3. Try **Face tracked eyes**. This simulator preview aims the face toward
   your current eye position instead. Only the angle changes. The panel
   keeps its bearing and depth. Compare while leaning at near and far depths.

The headset supplies a tracked pose relative to the rig. The camera combines
both transforms for the view, with a separate image for each eye. A panel's
location on the shell and the direction its surface faces are independent.

Move the depth slider. The panel changes distance without moving you,
resizing the window or zooming the world. The simulator uses 1.75–8 m for
comparison. Halo's default shell radius is 4.2 m and minimum is 1.75 m.
Apps can set different limits. The slider represents one panel, not a
global change to all windows.

In a headset, point a controller ray at a movable window title, hold the
trigger and move your hand to reposition it. While holding, push either
thumbstick forward to send it away or pull back to bring it closer.
Return the stick to neutral before switching hands. Watch the depth
readout and release the trigger to place the panel. Use the corner for
resizing. A panel hit takes priority over the world, even when nearer
scenery lies on the ray. A rig-relative window stays put when you turn
your head. Physical head tracking remains active in all modes.

For free spatial profiles, the left XR stick moves relative to the head
and right horizontal stick turns. Look up physically. Hold the right grip
and twist for roll only in roll-enabled profiles. Ground navigation projects
movement onto the ground and uses snap turn. Application actions and comfort
options can vary. The playground is a desktop and gamepad simulator.

## Integration

Right drag translates along camera right and up without turning. Upright
wheel and pinch travel along the viewing direction, including at or below
world height zero. In scene navigationOptions, use `zoomEnabled` and
`rightDragPan` to override these gestures and their help entries.

Choose one owner for input on each surface. Pass `profile: "upright"`,
`"spatial"` or `"flight"` to `createSceneHudBootstrap` (also accepted
in navigationOptions). This sets pitch, right drag, roll, XR and Help.
For flight, navigationOptions.boostLimit sets the maximum speed as a
multiple of cruise (default 4, minimum 1). It applies to desktop and gamepad.
Home restores the original rig pose or calls navigationOptions.reset.
Use `profile: "document"` on createFlatSceneViewportControls and forward
unclaimed travelKey events. Call turnBackground on an empty-space mouse press
and forward moves to its returned handler after the drag threshold. Fit resets
document look. Vehicle drivers with custom keys can call nextAutoDrive(active,event)
from surface-navigation.js on keydown and clear the result on brake or blur.
Use board: true for terrain, createGroundNavigation
for collision-constrained walking and createFollowNavigation for mounted views.

For custom simulations use navigationProfile(id), navigationHelp(profile)
and bindProfileInput from the navigation barrel. Supply element, profile,
enabled, home, select, cancel, action and menu. Call read(dt) in seconds,
check for null when blocked, and dispose on teardown. Apply movement and
collision in the simulation. Do not attach two adapters to the same surface.
createNavigationInstruments({THREE,camera}) returns a camera-local HUD.
Call update with profile, rig (the oriented node), optional view, speed,
scale, range, autoWalk, depth and tracked controller Object3Ds named left
and right. Use setVisible and dispose. For a headset use the application's
normal shell placement for panels. The example's head-fixed strip is for desktop.
