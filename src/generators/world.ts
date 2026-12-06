import { skyRay, type ShardWorld } from '@wildshard/sdk/scene/author'
// A blue sky over flat green ground, lit by a sky and a sun, and two rings of training dummies (demo.ts) that the decision
// scripts move and the view programs light. `defineShard` (shard.ts) runs it at build time.
import {
  AnimationClip,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  QuaternionKeyframeTrack,
} from 'three'
import { max, mix, smoothstep, vec3 } from 'three/tsl'

import {
  RING_RADIUS,
  RING_SIZE,
  RINGS,
  groupId,
  spawnId,
  type Ring,
} from './demo'

import type { GraphValue } from '@wildshard/sdk/materials'

/** Sky colours, linear RGB: pale at the horizon, deep blue overhead. */
const HORIZON = new Color('#bfe0ff')
const ZENITH = new Color('#2f74d0')
/** The grass colour every point of the ground takes. */
const GRASS: [number, number, number] = [0.32, 0.62, 0.24]

/** A plain blue gradient along the view ray. */
function blueSky(): GraphValue {
  const up = max(skyRay.y, 0)
  return mix(
    vec3(HORIZON.r, HORIZON.g, HORIZON.b),
    vec3(ZENITH.r, ZENITH.g, ZENITH.b),
    smoothstep(0, 0.6, up),
  )
}

/** The kit's passive temperament and senses (`@wildshard/kit` temperament.passive()), written out: a dummy never hunts. */
const PASSIVE = {
  temperament: {
    brain: 'hunt',
    reaction: 'passive',
    leash: 50,
    assist: 8,
    home: { speed: 3.2, stop: 1.5 },
    tuning: {
      hp: 60,
      sightRange: 30,
      sightRangeGraze: 14,
      sightCone: 0.96,
      hearStill: 3,
      hearCrouch: 6,
      hearWalk: 12,
      hearSprint: 24,
      noticeRate: 0.3,
      forgetRate: 0.3,
      alertAt: 0.45,
      boltAt: 1,
      freezeMin: 4,
      freezeMax: 7,
      relaxAfter: 3.5,
      panicDist: 6,
      runSpeed: 6,
      trotSpeed: 3.2,
      fleeMinTime: 1.5,
      fleeUntil: 35,
      fleeUntilMax: 50,
      fleeMaxTime: 8,
      lookBack: 2.5,
      waryTime: 10,
      waryBoost: 1.2,
      herdAlertRadius: 8,
      herdBoltDelayMin: 0.4,
      herdBoltDelayMax: 1.2,
      impactSpook: 4,
      impactAlert: 10,
    },
  },
  senses: {
    notice: 30,
    sight: { range: 30, cone: 0.96, graze: 14 },
    hearing: { still: 3, crouch: 6, walk: 12, sprint: 24 },
  },
} as const

/** A dummy: a `body` bone carrying a `head` bone, a box on each (each mesh rides its bone). */
function dummyBody(colour: string): Group {
  const paint = new MeshStandardMaterial({ color: colour })
  const root = new Group(),
    body = new Group(),
    head = new Group()
  body.name = 'body'
  head.name = 'head'
  body.position.set(0, 0.6, 0)
  head.position.set(0, 0.55, 0.1)
  body.add(new Mesh(new BoxGeometry(0.5, 0.9, 0.4), paint), head)
  head.add(new Mesh(new BoxGeometry(0.34, 0.3, 0.34), paint))
  root.add(body)
  return root
}

/** A one-second clip that tips the head by `angle` radians and back: idle and walk. */
function nod(name: string, angle: number): AnimationClip {
  const dip = [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)]
  return new AnimationClip(name, 1, [
    new QuaternionKeyframeTrack(
      'head.quaternion',
      [0, 0.5, 1],
      [0, 0, 0, 1, ...dip, 0, 0, 0, 1],
    ),
  ])
}

/** One ring: its species and its 20 dummies round its home, each in the ring's spawn group with no brain. */
function buildRing(world: ShardWorld, ring: Ring, colour: string): void {
  world.creature(ring.kind, dummyBody(colour), {
    species: {
      kind: ring.kind,
      label: `Training dummy ${ring.ring.toUpperCase()}`,
      type: 'beast',
      aggressive: false,
      lockable: true,
      dims: {
        bodyY: 0.6,
        bodyHalfLen: 0.25,
        bodyRadius: 0.25,
        headRadius: 0.17,
        legLen: 0.15,
        feet: [],
        halfWidth: 0.25,
      },
      variants: [
        {
          id: 'plain',
          label: 'Training dummy',
          rarity: 'common',
          weight: 1,
          scale: [1, 1],
          hp: 60,
          mods: {
            speed: 1,
            chargeDist: 1,
            damageTaken: 1,
            chargeDamage: 0,
            relentless: false,
          },
        },
      ],
      temperament: PASSIVE.temperament,
      senses: PASSIVE.senses,
      abilities: [],
    },
    size: 'small',
    clips: [nod('idle', 0.08), nod('walk', 0.25)],
    loops: ['idle', 'walk'],
    material: { family: 'pbr', vertexColours: false },
  })
  for (let index = 0; index < RING_SIZE; index++) {
    const angle = (index / RING_SIZE) * Math.PI * 2,
      reach =
        RING_RADIUS * (0.4 + (0.6 * ((index * 7) % RING_SIZE)) / RING_SIZE)
    const mark = new Object3D()
    mark.position.set(
      ring.home[0] + Math.sin(angle) * reach,
      0,
      ring.home[1] + Math.cos(angle) * reach,
    )
    mark.rotation.y = angle
    world.scene.add(mark)
    world.spawnAt(spawnId(ring, index), mark, {
      species: ring.kind,
      variant: 'plain',
      brain: null,
      strike: null,
      seed: index + 1,
      scale: 1,
      group: groupId(ring),
    })
  }
}

/** Sky, light, flat ground, the spawn point and the two rings. */
export function buildWorld(world: ShardWorld): void {
  world.sky(blueSky(), { environment: { intensity: 0.5, ground: GRASS } })
  world.part('light', part => {
    part.add(
      new HemisphereLight(new Color('#cfe6ff'), new Color('#4a6a2c'), 0.9),
    )
    const sun = new DirectionalLight(new Color('#fff4e0'), 2.4)
    sun.position.set(-30, 40, 20)
    sun.castShadow = true
    part.add(sun, sun.target)
  })
  world.ground(() => 0, { colourAt: () => GRASS })
  world.spawn(0, 0, 0, 0)
  buildRing(world, RINGS[0], '#d9a441')
  buildRing(world, RINGS[1], '#4aa3d9')
}
