# Atlas generation specification

The lobby, editor, [field atlas](Atlas.html) and [balance lab](MAP_BALANCE_REPORT.md) all use [RTS/atlas.js](RTS/atlas.js). It has no rendering dependency. Load it as a classic script and call `Atlas.generate({layout:'delta', seed:3050, scale:7})`. The return value includes the normalized recipe, geometry queries, navigation data, signature and validation report. Check `validation.ok` before starting any match.

## Recipe version 1

The generator supplies defaults for omitted fields. Studio exports the full normalized recipe and a separate match weather toggle. The example below can be imported as a JSON file.

```json
{
  "spec": {
    "version": 1, "layout": "delta", "seed": 3050, "scale": 7, "sites": 5,
    "roughness": 1, "density": 1, "water": 1, "resources": 1,
    "day": "day", "season": "native", "intensity": 1, "volatility": "fixed",
    "sandbox": false, "edits": [], "triggers": []
  },
  "weather": false
}
```

| Field | Range or values | Default |
|---|---|---|
| layout | One of the [12 layout keys](BIOME_CATALOGUE.md) | heartland |
| seed | Integer 1–2,147,483,647 | 1 |
| scale | Cell width 4, 7 or 10 | 7 |
| sites | 3 or 5 | 5 |
| roughness, density, water, resources | Each 0.5–1.5. Relief, vegetation, water or lava extent, relay payout. | 1 each |
| day | day, dusk, cycle | day |
| season | native, wet or winter. Only heartland, delta and canopy allow alternatives. | native |
| intensity, volatility | Strength 0.5, 1 or 1.5. Timing fixed or seeded. | 1, fixed |
| sandbox | Boolean. True applies individual stamps and relaxes the imbalance threshold. | false |
| edits, triggers | Ordered arrays limited to 256 and 8 entries respectively | Empty |
| custom | Optional solo economy object | Omitted |

**Solo economy** records all four keys when any value changes. For example, `"custom":{"funds":1500,"reserve":90,"deposits":4,"damage":false}` inside `spec`. Funds per team allow 1500, 2500 or 4000. Exchange reserve allows 90, 180 or 360. Deposits allow 0, 2 or 4. The boolean damage switch controls ground marks and wreck salvage. Omit `custom` for defaults of 2500, 180, 0 and true. This preserves existing signatures. Studio rejects partial and redundant default objects on import.

**Stamps** use world coordinates. For example, `{"kind":"forest","x":-130,"z":41,"r":18}`. Center coordinates stay within the field and radius ranges from 4 to 80. Accepted kinds are plain, road, forest, mud, sand, snow, ice, shallow, water, cliff, ruins, highland, lava, bridge, raise, lower, smooth, flatten and site. A site move also requires a zero-based integer index. The exchange has index 0. Mirrored edits keep it at the origin and pair indices 1/2 and 3/4.

**Triggers** use `{"at":60,"action":"storm","text":""}`. Use whole seconds 5–1800, actions message, storm or grant, and a text string up to 90 characters. The simulation sorts triggers by time, consumes each once and stores the next event index. Storm adds a 25-second window to the enabled weather schedule. Grant awards 200 credits to each team. Message displays plain text. The editor imports complete normalized records up to 131,072 bytes. A bare full recipe imports with weather off.

## Geometry and order

1. Normalize the input. Use integer arithmetic for the seeded random stream. Initialize with the seed combined by XOR with `Math.imul(retry + 1, 0x9e3779b1)`. Advance with `Math.imul(state, 1664525) + 1013904223` modulo 2³². Populate a 64 × 64 noise lattice.
2. Generate 160 columns × 108 rows, with X increasing east and Z south. Cell centers are `((column - 79.5) × scale, (row - 53.5) × scale)`. Origin is the center. Base A is at `(-58, 21) × scale` and B at the opposite point. Access cells using `index(x,z)`, `pos(i)`, `kind(x,z)` and `at(x,z)`. The height function interpolates between cell centers.
3. Place the exchange and jitter the paired sites. Create rotated pairs of roads from the layout waypoints. Standard and Continental sizes include the side link to the center, as do both urban layouts at Compact. Continental adds an outer route. The three-site option preserves the side road.
4. Combine smooth noise at three frequencies with region-specific geography. Map one half of the surface onto the other by a 180° rotation. Apply the seasonal conversion before painting roads. Use causeway tiles across water, ice, fords and lava. Level the start and relay pads.
5. Replay the stamps in order. Apply four grade-limiting sweeps to passable cells using 0.26 times the cell width as the allowed step. Build an eight-neighbor graph. A diagonal requires both adjacent cardinal cells to be open.
6. Validate the field, then place any requested deposits in rotated pairs. Failed fields with no stamps retry at most twice, changing the stream and widening roads. Edited maps retain the author's work for correction. Generate an A1 signature from the normalized recipe, terrain IDs, heights rounded to thousandths and site and deposit coordinates rounded to hundredths.

## Validation

| Check | Acceptance rule |
|---|---|
| Starts | Clear a 25-unit radius and fit all five opening structure footprints. At least 120 radius 3.5 foundation samples must fit on a two-unit grid within 28 units, excluding space around those structures. |
| Foundations | All intersected cells permit construction. Maximum difference in their heights is 0.64 + 0.11 × radius. The live placement rule separately checks units, structures and construction range. |
| Sites | Clear radius 6.5, at least 18 units between sites and 42 from each start. |
| Rare deposits | Each needs a clear radius of 5 and a cardinal path of at most 48 units from a relay cell. Keep more than 60 units from starts, at least 12 from relays and 18 from other deposits. Failure to fit all requested pairs blocks launch. |
| Access | Run Dijkstra searches for infantry and vehicles from each start to all sites. Each step costs length times the average inverse speed multiplier at its two ends. Record cost and distance separately. |
| Crossings | Require a cardinal path between bases through the north and another through the south, each crossing the central columns at least eight cells off center. Their approaches can overlap. |
| Fairness | Compare build counts and corresponding site costs for both movement profiles. Use the maximum absolute gap as a percentage of the larger value, with a denominator floor of 1. Above 7% fails competitive generation and warns in sandbox. |

The static check uses mirrored sample cells on grid boundaries. Its costs exclude buildings and live conditions. A zero gap can coexist with different arrival times. The lab separately measures real routes, trip times and opening depot positions. Decorative overlap, human preferences and performance need additional checks.

## Runtime and sharing

[Routing](RTS/routes.js) uses a weighted A* search, per-radius building clearance and swept path checks. Invalid goals move toward accessible ground. Shortcuts allow a sampled 4% cost margin. The search reuses typed arrays and clears only touched damage costs. Storms raise costs on wet cells. [World simulation](RTS/world-sim.js) increments a revision on storm transitions or ground damage changes. Distant orders beyond 24 units reconsider routes on staggered simulation steps. Closer units still receive the speed changes immediately.

Fixed fronts occupy seconds 90–120 of each two-minute period. Seeded starts range from 74 to 96 seconds and ends from 111 to 120 seconds. The forecast joins touching intervals. Light cycles repeat every 240 seconds independently of rendering. Solo saves include the recipe and simulation state. Restoring regenerates the field and checks its signature.

Multiplayer protocol 10 transmits a normalized recipe. Both players and the host must use the same preview build. Published v1.0.5 uses an incompatible protocol. Both peers generate and compare signatures before starting. The host and relay reject the `custom` key, stamps, timed events and sandbox settings. Match weather is a separate shared rule.

From the Foundry folder, run the following with Node.js. The second example uses an exported Studio file named `my-map.json`.

```sh
node Tools/atlas-lab.cjs --layout delta --scale 7 --seed 3050
node Tools/atlas-lab.cjs --recipe my-map.json --play
node Tools/atlas-mechanics.cjs
node Tools/atlas-economy.cjs
```
