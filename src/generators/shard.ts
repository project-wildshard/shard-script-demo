import { SCRIPT_V2_REVISIONS } from '@wildshard/format/scriptAdmissionV2'
import { emitNamedBlobs, nameBlob } from '@wildshard/sdk/blobs'
import { emitPlatformSections } from '@wildshard/sdk/platformSections'
import { defineShard, type SceneShard } from '@wildshard/sdk/scene/shard'

import identity from '../identity.json' with { type: 'json' }
import { MOVES, RINGS, STROLL, VIEW, ringDecision, ringView } from './demo'
import { buildWorld } from './world'

import type { DecisionScripts } from '@wildshard/format/decisionScripts'
import type { ProjectGenerationContext } from '@wildshard/sdk/projectGeneration'

const DECISIONS = RINGS.map(ringDecision) as unknown as DecisionScripts
/** The pages the demo's modules hold beyond the scene's own budget: the view module's live and last-good pages on the
 *  page, and each decision row's on the sim (format `assetAdmission`). */
const VIEW_MEMORY = VIEW.pages * 65536 * 2
const DECISION_MEMORY = RINGS.length * 65536 * 2
/** The per-dummy fields the decision rows write (`demo.ts` `fields`): the steer move reads yaw, speed and turn, the ring
 *  views read combo. Public numeric shared-state rows name an actor's fields (format `buildDecisionRegistries`). */
const FIELDS = [
  {
    id: 7101,
    name: 'yaw',
    type: 'f64',
    privacy: 'public',
    min: -4,
    max: 4,
    default: 0,
  },
  {
    id: 7102,
    name: 'speed',
    type: 'f64',
    privacy: 'public',
    min: 0,
    max: 10,
    default: STROLL.speed,
  },
  {
    id: 7103,
    name: 'turn',
    type: 'f64',
    privacy: 'public',
    min: -10,
    max: 10,
    default: STROLL.turn,
  },
  {
    id: 7104,
    name: 'combo',
    type: 'i32',
    privacy: 'public',
    min: 0,
    max: 3,
    default: 0,
  },
] as const
const scene = defineShard(identity, buildWorld, {
  extend: shard => ({
    ...shard,
    state: { ...shard.state, shared: [...shard.state.shared, ...FIELDS] },
    budgets: {
      ...shard.budgets,
      library: {
        ...shard.budgets.library,
        resident: shard.budgets.library.resident + VIEW_MEMORY,
      },
      sim: {
        ...shard.budgets.sim,
        resident: shard.budgets.sim.resident + DECISION_MEMORY,
      },
    },
  }),
})

/**
 * The view module, compiled from its source in the build (as Nalati's views are), named by its content address in
 * `view/modules`, and run by one `view.program` feature per ring in the page plan. A scene shard's options carry no view
 * modules yet, so the scene's own platform is built here: the decision rows, their move and the views.
 */
async function demoPlatform(
  ctx: Pick<ProjectGenerationContext, 'cached' | 'compileScriptV2'>,
): Promise<{
  platform: ReturnType<typeof emitPlatformSections>
  namedFiles: ReturnType<typeof emitNamedBlobs>['files']
  assets: ReturnType<typeof emitNamedBlobs>['assets']
}> {
  const files = await ctx.cached(
    { id: 'view-ring', inputs: [VIEW.source] },
    async inputs => {
      const source = inputs.get(VIEW.source)
      if (source === undefined)
        throw new Error(`Missing view source ${VIEW.source}`)
      const text = new TextDecoder('utf-8', { fatal: true }).decode(source)
      return new Map([
        [
          'view.wasm',
          await ctx.compileScriptV2(text, {
            lane: 'view',
            ioBytes: VIEW.ioBytes,
          }),
        ],
      ])
    },
  )
  const bytes = files.get('view.wasm')
  if (bytes === undefined || bytes.byteLength === 0)
    throw new Error('The ring view did not compile')
  const blob = nameBlob(VIEW.name, 'wasm', bytes, {
    critical: true,
    script: {
      abi: 2,
      lane: 'view',
      pages: VIEW.pages,
      ioBytes: VIEW.ioBytes,
      compilerRevision: SCRIPT_V2_REVISIONS.compiler,
      admissionRevision: SCRIPT_V2_REVISIONS.admission,
    },
  })
  const module = {
    id: 'script-demo.ring-view',
    module: `blobs/wasm/${blob.file.hash}.wasm`,
    side: 'view',
    abi: 2,
    lane: 'view',
    pages: VIEW.pages,
    ioBytes: VIEW.ioBytes,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
  }
  const features = RINGS.map(ring => ({
    kind: 'view.program',
    id: `ring-${ring.ring}-view`,
    rows: ringView(ring),
    module: VIEW.name,
  }))
  const named = emitNamedBlobs([blob])
  return {
    platform: emitPlatformSections(
      new Map<
        Parameters<typeof emitPlatformSections>[0] extends ReadonlyMap<
          infer K,
          unknown
        >
          ? K
          : never,
        unknown
      >([
        ['sim/scripts', DECISIONS],
        ['actors/moves', MOVES],
        ['client/plan', { version: 1, features }],
        ['view/modules', [module]],
      ]),
    ),
    namedFiles: named.files,
    assets: named.assets,
  }
}

/** This shard: the scene `world.ts` builds, under this project's identity (`identity.json`), with the demo's decision
 *  rows, their mover and the ring views (`demo.ts`). */
export const shard: SceneShard = Object.assign(
  async (ctx: ProjectGenerationContext) => {
    const built = await scene(ctx)
    if (built.output.platform !== undefined)
      throw new Error('The demo scene declares its own platform sections')
    return {
      ...built,
      output: { ...built.output, ...(await demoPlatform(ctx)) },
    }
  },
  {
    describe: scene.describe,
    identity: scene.identity,
    gameplay: scene.gameplay,
  },
)
