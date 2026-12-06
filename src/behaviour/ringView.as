// WASM-HOST H14: a ring's view effect as a SCRIPT-ABI v2 view module (lane 3), one source for both rings' programs
// (generators/demo.ts ringView). Its binding's sample columns: the slot count, then the ring's pool block, per slot:
// present, x, y, z, yaw, alive, the ground under it, then its fields combo (0 to 3, 3 while bolting) and seed. The
// channel bank, per slot: the dummy's colour gain (it warms and pulses as its combo climbs) and its height offset (a hop
// on every new hit, a bounce while it bolts). Each slot keeps its last combo and its hop clock here.

const IO: i32 = 1024
const HEADER: i32 = 128
const ENTRY: i32 = 24
const SAMPLE_DIRECTORY: i32 = 15
const CHANNELS: i32 = 18
const SLOTS: i32 = 64
const SLOT: i32 = 9
const HOP: f64 = 0.35

// per slot, two f64: the combo it last showed and the seconds since its last hop
const SEEN: usize = memory.data(SLOTS * 16)
let clock: f64 = 0

export function ws_abi(): i32 { return 2 }
export function ws_io(): i32 { return IO }
export function ws_init(lo: i32, hi: i32, fuel: i32): i32 {
  clock = 0
  for (let i: i32 = 0; i < SLOTS * 2; i++) store<f64>(SEEN + <usize>(i * 8), i % 2 == 0 ? 0 : 10)
  return fuel
}

function entry(kind: i32): i32 { return IO + HEADER + (kind - 1) * ENTRY }
function region(kind: i32): i32 { return IO + load<i32>(entry(kind) + 4) }

export function ws_view(dt: f64, alpha: f64, fuel: i32): i32 {
  const stamp = region(SAMPLE_DIRECTORY), out = region(CHANNELS)
  clock += dt
  let written: i32 = 0
  if (load<i32>(stamp + 4) != 0) {
    let c = IO + load<i32>(stamp + 20)
    const slots = <i32>Math.min(f64(SLOTS), load<f64>(c))
    c += 8
    for (let slot: i32 = 0; slot < slots; slot++) {
      const at = SEEN + <usize>(slot * 16)
      let gain: f64 = 1, lift: f64 = 0
      if (load<f64>(c) > 0.5 && load<f64>(c + 40) > 0.5) {
        const combo = load<f64>(c + 56), seed = load<f64>(c + 64)
        if (combo > load<f64>(at)) store<f64>(at + 8, 0)
        store<f64>(at, combo)
        const since = load<f64>(at + 8) + dt
        store<f64>(at + 8, since)
        const hop: f64 = since < HOP ? Math.sin(since / HOP * Math.PI) * 0.3 : 0
        const bolting: f64 = combo >= 3 ? Math.abs(Math.sin(clock * 14 + seed)) * 0.25 : 0
        gain = 1 + 0.45 * combo + 0.2 * combo * Math.sin(clock * (4 + 2 * combo) + seed)
        lift = hop + bolting
      }
      store<f64>(out + written * 8, gain)
      store<f64>(out + written * 8 + 8, lift)
      written += 2
      c += SLOT * 8
    }
  }
  store<i32>(entry(CHANNELS) + 16, written)
  store<i32>(IO + 76, written)
  return fuel
}
