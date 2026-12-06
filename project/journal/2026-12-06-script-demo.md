# The script demo (WASM-HOST H14)

- Two rings of 20 dummies. Each ring is a spawn group with one abi 2.0
  decision row (`behaviour/ring-a.as`, `ring-b.as`): the combo counts
  aimed attack presses from its seats' input edges (H8), three make the
  dummy bolt, and a steer move drives the stroll from the yaw, speed and
  turn fields the script writes. The two sources differ only in the
  generated bindings they import.
- One view module (`behaviour/ringView.as`) runs as two view programs,
  one per ring's species pool, so the page meter can count ring A
  alone (the W12 bar, 20 bindings) or both (the 40 stress case).
- Scene shards have no view-module option yet, so `shard.ts` compiles
  the view module and builds the platform sections itself, and raises
  the library and sim budgets by the pages the modules hold.
- Waits on format 0.85 (abi 2.0 rows with `inputs`) and an SDK that
  compiles abi 2.0 rows; with the rows left out the shard builds.

## A local build on format 0.85 (2026-12-06)

- Built on a local sharddev (format 0.85, the H8 Input namespace, and
  abi '2.0' rows wired into the build) linked to this tree, sharing its
  one copy of three (two copies fail the scene's TSL graph). Two
  refusals: a standalone shard declares `buildOptions.asLineCeiling`
  (256 here), and a decision's field aliases name public numeric
  shared-state rows, so `shard.ts` adds yaw, speed, turn and combo
  (7101 to 7104). Then the build is green: two v2 sim rows with inputs
  and the ring view module, a 2.6 MB shardfile.

## The cook's command quota (WASM-HOST H14, later on 12-06)

- The first staging upload was refused: "Headless decision call
  failed". A local cook run (engine runCookJob on the built folder)
  showed binding 26 refused with "Decision command quota" at tick 6:
  all 40 dummies are called on the same 10 Hz tick, and each wrote
  yaw, speed, turn and combo, 160 commands past the 128 a tick.
- A call now writes its heading, and its gait and combo only when they
  change; the speed and turn fields start at the stroll (STROLL), so
  a start sends only the move and a first call one field.
- The hero is captured from the served build (`wildshard hero`).

- The demo moves to sdk 0.9.17 and format 0.86.0 (`wildshard upgrade`),
  the release with v2 decisions: its own pins now build what staging
  holds, and the upgrade re-stamped the hero (the world it shows is
  unchanged).
