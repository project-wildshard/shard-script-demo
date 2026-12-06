// WASM-HOST H8 and H14: a training dummy's combo and its mover, one binding per dummy, called at 10 Hz on the sim lane.
// The combo: each attack press from the nearest seat, aimed at this dummy (its aim's world direction within about 45
// degrees) and swung from within reach, adds one; three in a row and the dummy bolts away from that player for a moment;
// a pause longer than the window drops it. The mover: the dummy strolls a wandering heading round its home and turns back
// past the leash; the steer move (demo.ts) drives the body from the yaw, speed and turn written here. `combo` (0 to 3,
// 3 while bolting) is the field the ring's view program lights the dummy from (ringView.as).
// ring-a.as and ring-b.as are the same source but for the generated bindings each imports (one per decision row).
// A call writes a field only when it changes (the heading each call, the gait and combo when they change), so 40 dummies
// calling together stay inside the platform's 128 commands a tick.
import { Clock, Move, Field, State, Params, Do, Read, Input } from './generated/scriptDemoRingADecision'

const TAU: f64 = 6.283185307179586
const AIMED: f64 = 0.7

function wrap(angle: f64): f64 {
  let a = angle
  while (a > Math.PI) a -= TAU
  while (a < -Math.PI) a += TAU
  return a
}

function drive(self: i32, speed: f64, turn: f64): void {
  Do.field(self, Field.yaw, State.heading)
  if (speed == State.gait) return
  State.gait = speed
  Do.field(self, Field.speed, speed)
  Do.field(self, Field.turn, turn)
}

function show(self: i32, combo: i32): void {
  if (combo == State.shown) return
  State.shown = combo
  Do.field(self, Field.combo, f64(combo))
}

/** Attack presses this call from the nearest seat, swung within reach and aimed at the dummy at (x, z). */
function aimedPresses(x: f64, z: f64): i32 {
  if (Input.seats() == 0) return 0
  const player = Input.seat(0), dx = x - Input.seatX(0), dz = z - Input.seatZ(0), far = Math.sqrt(dx * dx + dz * dz)
  if (far > Params.reach || far < 0.001) return 0
  let presses: i32 = 0
  for (let index: i32 = 0; index < Input.edges(); index++) {
    if (Input.edgeSeat(index) != player || Input.edgeAction(index) != Input.attack || Input.edgePhase(index) != 1) continue
    if ((Input.edgeX(index) * dx + Input.edgeY(index) * dz) / far >= AIMED) presses++
  }
  return presses
}

export function onStart(): void {
  State.heading = Read.random() * TAU - Math.PI
  State.combo = 0
  State.idle = 0
  State.flee = 0
  // the speed, turn and combo fields start at the stroll and 0 (demo.ts STROLL): a start sends only the move
  State.gait = Params.stroll
  State.shown = 0
  Do.move(Clock.self, Move.steer)
}

export function onTick(dt: f64): void {
  const self = Clock.self, x = Read.x(self), z = Read.z(self)
  const presses = aimedPresses(x, z)
  if (presses > 0) {
    State.combo = i32(Math.min(3, f64(State.combo + presses)))
    State.idle = 0
  } else {
    State.idle = Math.min(600, State.idle + dt)
    if (State.idle > Params.window) State.combo = 0
  }
  if (State.combo >= 3) {
    // the combo lands: bolt straight away from the player who made it
    State.combo = 0
    State.flee = Params.fleeFor
    State.heading = Math.atan2(x - Input.seatX(0), z - Input.seatZ(0))
  }
  if (State.flee > 0) {
    State.flee = Math.max(0, State.flee - dt)
    show(self, 3)
    drive(self, Params.flee, 6)
    return
  }
  const hx = Params.homeX - x, hz = Params.homeZ - z
  if (hx * hx + hz * hz > Params.leash * Params.leash) State.heading = Math.atan2(hx, hz)
  else State.heading = wrap(State.heading + (Read.random() - 0.5) * 0.6)
  show(self, State.combo)
  drive(self, Params.stroll * (1 + 0.25 * f64(State.combo)), 1.5)
}

export function onStop(): void { Do.stop(Clock.self) }
