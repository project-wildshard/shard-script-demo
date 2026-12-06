# script-demo

A Wildshard **shard source**, started by `wildshard new` from a bare scene (`--empty`): blue sky, flat green ground, a sun.
`wildshard check .` builds it into one **shard file**, and `wildshard upload`
sends that file to a channel.

Start with `GUIDE.md`, the author's manual: section 1 is the loop (new, dev,
check, hero, upload), section 2 this layout. The `wildshard` skill in
`.claude/skills/` gives an agent the same loop; its siblings there make a
model from a picture (`wildshard-mockup-to-model`), refresh the hero and
proof tape (`wildshard-goldens`) and move to a newer sdk
(`wildshard-upgrade`).

```sh
pnpm install
pnpm exec wildshard dev .
pnpm exec wildshard check .
```

- `src/` is the shard source: `shard.config.ts` (the build entry), `identity.json` (the slug and name) and
  `generators/` (`shard.ts` defines the shard, `world.ts` builds its scene;
  `wildshard watch .` shows each save).
- `package.json` pins `@wildshard/cli` (the `wildshard` command), the
  `@wildshard/sdk` library, shard-format and `three` exactly; its `version`
  is the version `wildshard upload` sends.
- `out/` is build output. Never edit or commit it.
