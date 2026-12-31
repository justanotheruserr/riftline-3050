# Atlas release verification

All twelve Studio layouts launched from the same offline game session in Chrome 158 on Windows. Each produced a unique field signature, started its simulation with 24 entities, loaded all opening models and exposed the five expected site types. The browser reported no script or rendering errors in that run. See the [recorded launches](Tools/atlas-launch.json). These checks cover opening play, not all possible game states.

## Screenshots

The browser checks captured [Map Studio](Studio/Atlas/Map-Studio.jpg), a [winter start](Studio/Atlas/Winter.jpg), the [movement layer](Studio/Atlas/Movement.jpg) and a [Continental overview](Studio/Atlas/Long-Meridian.jpg). The graphics harness hid the interface and moved the camera for the [Braided Reach crossing](Studio/Atlas/Braided-Reach.jpg) and [Orchid Maze shoreline](Studio/Atlas/Orchid-Maze.jpg).

## Measured coverage

| Check | Result |
|---|---|
| Original game | The [simulation suite](Tools/check.cjs) passed, including 15 campaign fixtures, combat rules, orders, production, fog, replay history and save migration. |
| Campaign links | All ten act transitions passed the [continuity fixture](Tools/atlas-continuity.cjs). A browser run advanced from Open Channel to Dust Run. It verified Start fresh, reopening a neutral center at 35%, restart and restoration at a separately saved 19%. |
| Selection | The [field atlas](Atlas.html) rendered all twelve previews. A downloaded Braided Reach recipe regenerated the same field. Its Continental launch link selected the correct region, size and seed in the lobby and Studio. |
| Map generation | All 450 sampled recipes passed. All 54 repeated signatures matched. 9,648 clearance probes returned usable paths, and all 152 timed arrivals succeeded. The largest paired terrain cost difference was 4.03%. See [lab results](Tools/atlas-lab.json). |
| Editor safeguards | Painting deep water over a base blocked launch. Undo restored access and redo blocked it again. The lab also rejected submerged and stacked objectives. A deliberately uneven sandbox produced an imbalance warning. |
| Authoring | Chrome at 1280 × 720 verified a forest stroke, two events, named save, JSON download, import and a switch from Wet to Winter. Both the weather toggle and the selected seed carried through. |
| Live match | The [browser fixture](Tools/atlas-qa.cjs) exercised dusk lighting, a severe whiteout, movement, all twelve overlays, minimap recentering, save, restart, restore and return through Campaign to a classic lobby. Restoring preserved the field signature and did not replay consumed events. |
| Mechanics | [Terrain and service checks](Tools/atlas-mechanics.cjs) passed for movement, sight, cover, building restrictions, weather, day cycle, event overlap, site contest, exchange depletion, restoration, salvage, AI capture and rejection of malformed state. |
| Solo economy | [144 custom combinations](Tools/atlas-economy.cjs) passed across all layouts, sizes and site counts. All 864 vehicle paths reached deposits from their respective starts. The browser verified a 4,000-credit opening, a 360-credit reserve, four deposits and damage disabled, then reloaded that match. |
| LAN | Classic and generated two-browser games reached a verified tick 200. The final Atlas run used winter Braided Reach, seed 212064, scale 10 and three sites. Both views reported A1-9a49a64a. The host rejected ten ineligible recipes, including custom economy, and stopped a deliberately mismatched pair before tick one. |
| Rendering | Scenery order matched across all twelve layouts after foliage changes. Visible, falling, hidden and restored prop states were exercised. [Performance measurements](MAP_PERFORMANCE_REPORT.md) include four rendered openings, 96 damage updates, the classic geometry comparison and measured LAN payloads. |

## Match interpretation

The 72 scripted games at six minutes had 17 decisions. Extending the same matchups to twelve minutes produced 19 west wins, 17 east wins and 36 games still in play. The [balance report](MAP_BALANCE_REPORT.md) separates these outcomes and the [additional island trials](Tools/atlas-lab-isles.json). Neither start swept a side swap on the twelve additional compact island seeds. One faction and opening combination won all 17 new decisions. This limited sample does not establish competitive parity.

The LAN tests used two browser sessions on a single machine. Sustained battle frame rates, long-distance network behavior, human balance and arbitrary user edits remain unverified. The [feature matrix](MAP_FEATURE_MATRIX.md) lists supported scope.

## Reproduction

Run from the extracted game folder. The headless logic tests use Node.js, tested with 24.22.3. Browser checks need a local Chrome installation and playwright-core resolvable from Node. The LAN check starts its own loopback host and needs Python. The game itself plays offline without those test dependencies.

```sh
node Tools/check.cjs
node Tools/atlas-continuity.cjs
node Tools/atlas-mechanics.cjs
node Tools/atlas-economy.cjs
node Tools/atlas-launch.cjs launch-results.json
node Tools/atlas-qa.cjs screenshots
node Tools/map-lan.cjs
```

The [balance study](MAP_BALANCE_REPORT.md) gives the suite, tournament and custom recipe commands. See [performance reproduction](MAP_PERFORMANCE_REPORT.md) for the frame and memory harnesses. Run timings separately from other heavy jobs.

