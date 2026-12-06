// meta WASM-HOST H14: the demo's rows. Two rings of 20 dummies; each ring is one spawn group that one decision row
// drives (`behaviour/ring-a.as`, `ring-b.as`: the combo and the mover, H8's sim lane at 10 Hz with input edges), and
// one view program colours and lifts its dummies from their `combo` field (`behaviour/ringView.as`). The 20-binding
// reading counts ring A's modules; the 40-binding stress reading counts both. Everything here is rows: the behaviour is
// the AssemblyScript.
import type { AuthorViewProgramRows } from '@wildshard/sdk/arenaView'

/** Dummies in each ring: the W12 bar is 20 bindings, the stress case both rings. */
export const RING_SIZE = 20
/** The two rings: their spawn group, species kind and home (x, z). */
export const RINGS = [
  { ring: 'a', kind: 'dummya', home: [-14, -16] },
  { ring: 'b', kind: 'dummyb', home: [14, -16] },
] as const
export type Ring = (typeof RINGS)[number]
/** How far round its home a dummy spawns and wanders, metres. */
export const RING_RADIUS = 7

const range = (count: number): number[] =>
  Array.from({ length: count }, (_, index) => index)
/** A dummy's spawn id. */
export const spawnId = (ring: Ring, index: number): string =>
  `script-demo.${ring.ring}.${index}`
/** A ring's spawn group. */
export const groupId = (ring: Ring): string => `script-demo.ring-${ring.ring}`

/** A dummy's stroll: its speed and turn fields start here (`shard.ts`), so a first call writes only its heading. */
export const STROLL = { speed: 1.6, turn: 1.5 } as const

/** The mover: the decision writes yaw each call, speed and turn when they change; the steer move drives the body from them. */
export const MOVES = [
  {
    id: 'script-demo.steer',
    kind: 'steer',
    speed: 7,
    turn: 6,
    ground: true,
    fields: { yaw: 'yaw', speed: 'speed', turn: 'turn' },
  },
] as const

/** One ring's decision row: a spawn group's actors, one binding each, called at 10 Hz with their seats' input edges. */
export function ringDecision(ring: Ring): Record<string, unknown> {
  return {
    id: `script-demo.ring-${ring.ring}.decision`,
    abi: '2.0',
    side: 'sim',
    module: `blobs/wasm/${'0'.repeat(64)}.wasm`,
    source: `behaviour/ring-${ring.ring}.as`,
    binding: { spawnGroup: groupId(ring) },
    pages: 1,
    onFail: 'hold',
    on: ['start', 'tick', 'stop'],
    tick: 10,
    inputs: true,
    actors: Object.fromEntries(
      range(RING_SIZE).map(index => [`body${index}`, spawnId(ring, index)]),
    ),
    reads: ['x', 'z', 'random'],
    commands: ['move', 'field', 'stop'],
    moves: { steer: MOVES[0].id },
    fields: { yaw: 'yaw', speed: 'speed', turn: 'turn', combo: 'combo' },
    strikes: {},
    params: {
      homeX: ring.home[0],
      homeZ: ring.home[1],
      leash: RING_RADIUS,
      stroll: STROLL.speed,
      flee: 6.5,
      fleeFor: 1.2,
      reach: 4,
      window: 1.5,
    },
    stateVersion: 1,
    state: [
      {
        name: 'heading',
        type: 'f64',
        default: 0,
        min: -4,
        max: 4,
        scope: 'actor',
      },
      {
        name: 'combo',
        type: 'i32',
        default: 0,
        min: 0,
        max: 3,
        scope: 'actor',
      },
      {
        name: 'idle',
        type: 'f64',
        default: 0,
        min: 0,
        max: 600,
        scope: 'actor',
      },
      {
        name: 'flee',
        type: 'f64',
        default: 0,
        min: 0,
        max: 10,
        scope: 'actor',
      },
      // the speed and combo last written (the fields' own defaults at the start), so a call writes only what changed
      {
        name: 'gait',
        type: 'f64',
        default: STROLL.speed,
        min: 0,
        max: 10,
        scope: 'actor',
      },
      {
        name: 'shown',
        type: 'i32',
        default: 0,
        min: 0,
        max: 3,
        scope: 'actor',
      },
    ],
  }
}

/** The view module every ring's program runs: one source, compiled once (`ringView.as`). */
export const VIEW = {
  source: 'behaviour/ringView.as',
  name: 'views/script-demo.ring-view.wasm',
  pages: 1,
  ioBytes: 4096,
} as const

/** One ring's view program: its dummies' pool (with their `combo` and `seed` fields); per slot a colour gain and a lift. */
export function ringView(ring: Ring): AuthorViewProgramRows {
  const pool = `ring-${ring.ring}`
  return {
    system: `shard.script-demo.ring-${ring.ring}-view`,
    before: [],
    budget: {
      pages: VIEW.pages,
      ioBytes: VIEW.ioBytes,
      fuel: 200_000,
      targetMs: 0.5,
    },
    pools: [
      {
        id: pool,
        group: `species:${ring.kind}`,
        count: RING_SIZE,
        fields: ['combo', 'seed'],
      },
    ],
    samples: [
      { kind: 'constant', value: RING_SIZE },
      { kind: 'pool', pool },
    ],
    channels: range(RING_SIZE).flatMap(slot => [
      {
        kind: 'color' as const,
        object: { pool, slot },
        color: [1, 1, 1] as [number, number, number],
      },
      { kind: 'field' as const, pool, slot, field: 'yOffset' },
    ]),
    transforms: [],
    bounds: { translation: 0, scale: [1, 1], shear: 0 },
  }
}
