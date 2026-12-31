# Riftline 3050 · Architecture

The client is a set of ordered browser scripts. [Play.html](Play.html) loads the match. [index.html](index.html) runs a separate model viewer. Solo play needs no build process, relay or external asset service. Python hosts optional LAN rooms. Node runs the development fixtures.

## Ownership and data flow

| Boundary | Files in RTS unless noted | Responsibility |
|---|---|---|
| Entry and presentation | [game.js](RTS/game.js), [command-ui.js](RTS/command-ui.js), game.css, command-ui.css | Boot Three.js and Web Audio, translate input, manage lobby and HUD, convert screen positions to world XZ, save local state |
| Content | [roster.js](roster.js), [catalog.js](RTS/catalog.js), [campaign.js](RTS/campaign.js), [strategy.js](RTS/strategy.js) | Model keys and names, mission records, faction and AI descriptions, doctrine stages and prices, weather descriptions |
| World | [maps.js](RTS/maps.js), [routes.js](RTS/routes.js), [atlas.js](RTS/atlas.js) | Classic obstacle circles or validated Atlas surfaces, weighted clearance paths, start pads, site positions and signatures |
| Map Studio | [Atlas.html](Atlas.html), [atlas-ui.js](RTS/atlas-ui.js), [atlas-ui.css](RTS/atlas-ui.css) | Field comparison, map authoring, import, export, playtesting and tactical layers |
| Environmental simulation | [world-sim.js](RTS/world-sim.js), [campaign-links.js](RTS/campaign-links.js) | Mobile profiles, forecast, light cycle, timed events, site economy, discovery, salvage, terrain damage and optional carryover between missions |
| Map art | [atlas-world.js](RTS/atlas-world.js), [relay-art.js](RTS/relay-art.js) | Terrain patches, instanced vegetation, infrastructure, site models and local visual updates |
| Gameplay | [sim.js](RTS/sim.js) | Definitions, entity IDs, economy, technology, AI, sight, movement, combat, campaign progress, victory and restore |
| Shared commands | [operations.js](RTS/operations.js) | Formation slots, stance updates, route validation and execution, blueprint previews and commits |
| Transport | [net.js](RTS/net.js), [LAN.py](LAN.py) | Room setup, ordered commands, readiness, comparison checkpoints and local team mapping |
| Analysis | [history.js](RTS/history.js), [review.js](RTS/review.js), review.css | Facility counters, spatial samples and events, postgame playback and charts |
| Rendering | optics.js, surfaces.js, finish.js, foliage.js, construction.js, tracers.js, vapor.js, plumes.js, orbit.js, vitals.js | Shading, effects, construction stages, health and progress overlays |
| Audio | audio.js, soundbank.js, foley.js | Browser audio graph, bundled score, ambience and effects |

Play.html sets `window.FIELD` before loading game code. The scripts install factories, then `boot()` imports bundled Three.js r180 and GLTFLoader from module blobs. A local file launch uses embedded GLBs in vendor/offline.js. HTTP launches load individual GLBs. The [asset workflow](README.md#models-and-source) describes regeneration and credits.

## Match contract

`createMatch(map, difficulty, mission, rules)` returns the local simulation. A minimal test map supplies `obstacles` and `relays`. Each point uses finite world coordinates `x` and `z`. Classic new fields span ±560 and ±378 respectively. Atlas scales the 160 by 108 grid by 4, 7 or 10. Use the generated bounds and [generation contract](MAP_GENERATION_SPECIFICATION.md) for those fields. Distances, speeds and time use game units and seconds. The UI configures scale, seed and site count before creating a map. Recreate the same map before restoring a match.

- `rules` carries `factions` in team order, `theme`, `personality`, `weather`, `logistics` and `victory` (`hq` or `control`). A mission forces classic traits and scripted objectives. Saves missing rules fall back to classic. Difficulty `pvp` disables AI and missions.
- `units` contains mobile units and buildings. IDs are positive integers local to a match. The shared class code indexes `defs`. A mobile model key combines faction and class, such as `JP-02`. Building keys `B1` through `B13` are shared. Keep leading zeros. Mobile units store `xp` and a derived `rank` into `UNIT_RANKS`. Thresholds are 0, 100, 250 and 500 XP. The simulation credits resolved damage, captures and support actions, then emits `promotion` when a threshold is crossed. A temporary barrier records its source ID for XP attribution.
- `players[team]` holds funds, production modifiers, power, tech, doctrine IDs and cooldowns. `statsByTeam` records outcomes, including by-class losses, kills and damage. For a new match the ledger identity is starting funds plus earned minus net spent equals current credits. Count campaign opening grants in starting funds and converted reinforcements in earned. `airUsed` counts live aircraft. The 65-unit roster includes queued recruits. Aircraft production uses the shortest eligible B8 queue. The research list is ordered by tier in three columns. A prerequisite is three entries earlier in the list.
- Relay state uses `owner` values −1 for neutral, 0 or 1 for a team, signed `capture` progress and a `contested` flag. `claimant` identifies the sole team present, or −1 if empty or contested. Both ground units and aircraft count. `winner` is null during play, 0 or 1 on victory, and −1 on a draw. Network interruptions also use the local view's `ended` message.
- `visible`, `sight` and `contacts` supply the live information layer. Both HQs remain visible. Contact memory refreshes about every quarter second and expires after 12 seconds. AI maintains a separate short memory in `brain`.

Solo calls `step(dt)` with frame time capped at 0.16 seconds. Simulation slices are at most 0.08 seconds. LAN uses exactly 0.05 seconds per tick. Comparing runs requires the same ordered inputs, initial field and step sequence.

1. Advance the clock, refresh weather and spatial indexes, recompute economy and process pending orbital events.
2. Run AI when due, then operations. Evaluate production, support, engagement and movement intentions for live entities.
3. Resolve queued attacks and apply impacts. Resolve simultaneous HQ losses together before territory victory.
4. Move, remove casualties, separate ground units, refresh spatial indexes and intelligence, then update relay capture and mission or victory progress.
5. Record history. The client consumes presentation events separately. Keep camera, rendering quality and audio out of rule decisions.

The simulation partitions live entities by team into 12-unit cells for nearby queries. Larger observers also have a sensor list. Ground routes test expanded blocker circles and use a finer grid when a coarse search falls short. A frozen blocker list allows cached route preparation per unit radius. Building changes invalidate routes by revision. Changes to obstacle geometry need equivalent invalidation. Aircraft use direct paths.

## Orders and validation

Commands return an empty string on success and an explanatory string on rejection. The client checks affordability and placement before submission. Match state can change before a LAN command executes, so the simulation checks again. Previews and editor drafts carry no authority over spending.

| Payload | Semantics |
|---|---|
| `order`, `rally`, `stop` | Select owned entities by ID on the wire. Movement uses world coordinates, an optional target ID and an advance flag. |
| `buy`, `cancel`, `build`, `strike`, `doctrine` | Class or doctrine code and site where applicable. Queue cancellation refunds the unfinished share rounded down. |
| `orders` with `set` or `append` | Update formation or stance, or append a point to a selected group. Direct unit orders detach affected members from plans. |
| `orders` with `plan`, `launch` or `cancel` | Up to eight operations per team. Supply an existing plan ID to replace it. Delay and zero-based relay index apply at launch. −1 means no relay required. |
| `orders` with `layout` | One anchor and 1 to 12 relative building offsets, excluding HQ. Preview checks each site, pairwise overlap and total credits and power before building. |

For example, submit this object to `sim.orders(command, team)` using IDs of living friendly units. The transport adds `op: "orders"` for LAN.

```json
{
  "action": "plan",
  "delay": 10,
  "relay": 0,
  "groups": [
    {
      "ids": [7, 8],
      "formation": "line",
      "stance": "auto",
      "points": [
        {"x": -90, "z": 25, "advance": false},
        {"x": 0, "z": 0, "advance": true}
      ]
    }
  ]
}
```

The simulation converts delay into an absolute launch time. Plans contain 1 to 4 disjoint groups, up to 128 IDs in total and 1 to 16 points per group. The group cursor `next` can be −1 while waiting on a previous order. Save issued plans by ID, including cursor and active state. Rotate layout offsets in the client before transmission. Library names, labels and local selection stay on the client.

## Persistence

| Browser key | Contents |
|---|---|
| `riftline.match.1` | Single solo envelope with side, enemy, theme, difficulty, scale, seed, classic relay layout version or Atlas recipe, camera, felled tree indices, group ID lists and `state` |
| `riftline.victories` | Completed campaign mission IDs |
| `riftline.client.1` | Graphics, interface, motion, palette, sound and six rebindable actions |
| `riftline.rules.1` | Lobby preferences for new matches |
| `riftline.layouts.1` | Up to ten custom layouts, each with a name and building offsets |

`snapshot()` emits state version 3. Restoring older versions scales health to the revised maximum without changing the damage fraction. Active shield fields retain their timers and each ally's remaining allocation. Serialize it immediately for an independent copy because some fields reference live arrays. The state includes players, troops and queues, relay state in map order, rules, contact memory, timers, AI, objective progress, operations, history and results. Unit targets become IDs. Restore derives each rank from stored XP, defaults older units to zero XP, clears former airstrip reservations and resumes interrupted flight orders in the air. The outer envelope uses `relayVersion` 2 for new classic fields. A missing value preserves the previous layout. The timer tuple is next AI decision, wave, patrol, trained counter, wave index, unit serial and world revision.

The UI validates the envelope, map and roster. Simulation restore validates the version, entities, queues and players, rebuilds references and spatial indexes, and restores operations and history. Older saves may start a new recording on resume. A rejected save leaves the player able to start a fresh match. Browser storage is location-specific and may be unavailable.

## Multiplayer protocol 5

The host serves the client and accepts JSON at `POST /lan`. The four actions are `create`, `join`, `sync` and `leave`. The relay keeps rooms in memory. Classic fields use the room code as their base 36 seed. For a generated region, the host supplies the normalized version 1 recipe in `rules.atlas`. The relay validates its region, theme, seed, scale, season and simulation parameters. It rejects sandbox maps, edits, custom economy settings and triggers. Only loading clients receive the recipe. Each browser generates its own terrain.

Both pages report readiness before the clock starts. Generated regions also require matching `atlas.signature` values from the two loaded maps. Each sync supplies a seat token, room code, last applied tick, sequence number, command batch and comparison samples. The relay checks command shapes, map bounds and relay indices, then schedules accepted commands for the next tick. Sequence numbers suppress duplicate batches on retry. Both clients apply the same ordered commands before each step. The relay prunes commands after both cursors pass them.

In 1 vs 1 the guest sees their own faction as the local side. In co-op, both seats issue orders for team 0. Each commander has their own faction and production buildings. Shared resources, research, visibility and victory apply to the whole team. The second team uses the enemy AI selected by the host. If one commander leaves, the server delivers one final tick of accepted orders to the other player before switching to local simulation.

The pages compare state summaries at tick 1 and every 100 ticks. The summary covers the map signature, rules, environment, forecast, relays, troops, players, plans, statistics, timers and winner with numeric values rounded to thousandths. A disagreement stops play at the reported checkpoint. The server orders inputs, while each browser computes outcomes. Recovery retries in the same page with loading and live grace periods of 120 and 24 seconds. A new page cannot resume the seat. See [multiplayer setup](Multiplayer.md) and the [two-browser region test](Tools/map-lan.cjs).

## History and presentation limits

History version 1 stores up to 241 map frames, initially three seconds apart. At capacity it keeps alternating frames and doubles the interval. Each sample encodes up to 288 markers with nine bits per axis, favoring mobile units and HQs. There are up to 64 engagement records, 48 recent captures and 28 technology entries across both players. Facility time and majority time accumulate separately. Review exposes both sides after a result. The sample stream lacks the inputs required for deterministic replay.

Performance and Balanced can reuse a stationary overview's terrain render for 0.125 seconds while refreshing live markers. High keeps the detailed scene. The graphics setting controls pixel ratio and shadows. See [performance results](PERFORMANCE_REPORT.md) for measured workloads.

## Extending the game

| Change | Keep together | Check |
|---|---|---|
| Unit or building | Class definition, producer and prerequisites, role interactions, catalog and model keys, production cards, render hooks and AI choices. Review building code limits in layouts and LAN. | Compare equal-cost fixtures, test queues and restores, load local and HTTP models. |
| Faction, AI or doctrine | Strategy descriptions, simulation modifiers and AI priorities. Update UI faction lists, roster IDs and relay validation if adding a side. | Compare openings, economy and prerequisites. Check classic missions remain isolated. |
| Campaign act | Add a stable mission ID and ordered chapter in campaign.js. Supply briefing, objective, dispatch and victory text. Implement any new objective type in missionTick and save its progress. | Verify success, interruption, timeout and restore. |
| Shared command or rule | Update local validation and execution, UI, guest adapter, LAN validators, snapshot migration and comparison coverage. Change the protocol version for incompatible wire changes. | Exercise both seats, duplicate batches and save continuity. |
| Review metric | Record counters at their gameplay source, bound the sample size, update history validation, chart description and guest mapping. | Compare totals with the simulation and check long recordings and missing history. |

See [test coverage](TEST_REPORT.md) and [balance tools](BALANCE_REPORT.md) for repeatable checks.
