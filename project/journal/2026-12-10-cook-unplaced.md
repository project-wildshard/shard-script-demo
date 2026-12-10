# 0.0.4 r4 on prod, and the cook wait that never ended

HOST-AUDIT, lane ha-sdk. Publish run 48482086063 uploaded script-demo 0.0.4 to prod (upload 4258913a), and the API
had it live as r4 within minutes. The cook job still waited. It looks for the slug's row in
`catalogue.json?channel=staging`, and script-demo has no grid cell, so no row ever comes. 0.0.3 went the same way:
100 minutes of waiting, then a hand-off that died on the sparse-checkout bug. No `published.json` row, no tag.

repo-kit 773e5c6 makes cook fall back to the shard's own entry (`/api/catalogue/shards/<slug>`: staging's raw hash
and the live or preview revision naming it). The kit stamp put it here as 33c8e3c. I cancelled the stuck run and sent
`publish-cook.yml` hop 1 by hand with the same upload. It found r4 in 14 s, and its record job wrote `published.json`
(c5bcfbf). Engine's shard-sweep, sent by hand, tagged r4. It started no pin: engine pins no script-demo yet, and a
first pin is a choice (shard-pin.yml `first=true`), so that's Jake's.
