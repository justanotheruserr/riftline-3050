# Riftline 3050 · Architecture

The client is a set of ordered browser scripts. [Play.html](Play.html) loads the match. [index.html](index.html) runs a separate model viewer. Solo play needs no build process, relay or external asset service. Python hosts optional LAN rooms. Node runs the development fixtures.

## Ownership and data flow

| Boundary | Files in RTS unless noted | Responsibility |
|---|---|---|
| Entry and presentation | [game.js](RTS/game.js), [command-ui.js](RTS/command-ui.js), [first-person.js](RTS/first-person.js), game.css, command-ui.css, first-person.css | Boot Three.js and Web Audio, manage lobby, cameras and HUD, translate input into map orders or pilot controls, save local state |
| Pilot interiors | [pilot-cockpits.js](RTS/pilot-cockpits.js), [pilot-infantry.js](RTS/pilot-infantry.js) | Build the camera-mounted model by faction and class. The Pilot controller updates live displays, renders the interior after clearing world depth and keeps the five most recently used models. |
| Content | [roster.js](roster.js), [catalog.js](RTS/catalog.js), [campaign.js](RTS/campaign.js), [strategy.js](RTS/strategy.js) | Model keys and names, mission records, faction and AI descriptions, doctrine stages and prices, weather descriptions |
| World | [maps.js](RTS/maps.js), [routes.js](RTS/routes.js), [atlas.js](RTS/atlas.js) | Classic obstacle circles or validated Atlas surfaces, weighted clearance paths, start pads, site positions and signatures |
| Map Studio | [Atlas.html](Atlas.html), [atlas-ui.js](RTS/atlas-ui.js), [atlas-ui.css](RTS/atlas-ui.css) | Field comparison, map authoring, import, export, playtesting and tactical layers |
| Environmental simulation | [world-sim.js](RTS/world-sim.js), [campaign-links.js](RTS/campaign-links.js) | Mobile profiles, forecast, light cycle, timed events, site economy, discovery, salvage, terrain damage and optional carryover between missions |
| Map art | [atlas-world.js](RTS/atlas-world.js), [relay-art.js](RTS/relay-art.js) | Terrain patches, instanced vegetation, infrastructure, site models and local visual updates |
| Gameplay | [sim.js](RTS/sim.js) | Definitions, entity IDs, economy, technology, AI, sight, movement, combat, campaign progress, victory and restore |
| Shared commands | [operations.js](RTS/operations.js) | Formation slots, stance updates, route validation and execution, blueprint previews and commits |
| Transport | [net.js](RTS/net.js), [LAN.py](LAN.py) | Room setup, ordered commands, readiness, comparison checkpoints and local team mapping |
| Analysis | [history.js](RTS/history.js), [review.js](RTS/review.js), review.css | Facility counters, spatial samples and events, postgame playback and charts |
| Rendering | optics.js, surfaces.js, finish.js, architecture-detail.js, unit-detail.js, foliage.js, construction.js, tracers.js, vapor.js, plumes.js, orbit.js, citadel.js, warp.js, vitals.js | Shading, model details, effects, construction stages, health and progress overlays |
| Audio | audio.js, soundbank.js, foley.js | Browser audio graph, bundled score, ambience and effects |

Play.html sets `window.FIELD` before loading game code. The scripts install factories, then `boot()` imports bundled Three.js r180 and GLTFLoader from module blobs. A local file launch uses embedded GLBs in vendor/offline.js. HTTP launches load individual GLBs. The [asset workflow](README.md#models-and-source) describes regeneration and credits.

## Match contract

`createMatch(map, difficulty, mission, rules)` returns the local simulation. A minimal test map supplies `obstacles` and `relays`. Each point uses finite world coordinates `x` and `z`. Classic new fields span ±560 and ±378 respectively. Atlas scales the 160 by 108 grid by 4, 7 or 10. Use the generated bounds and [generation contract](MAP_GENERATION_SPECIFICATION.md) for those fields. Distances, speeds and time use game units and seconds. The UI configures scale, seed and site count before creating a map. Recreate the same map before restoring a match.

- `rules` carries `factions` in team order, `theme`, `personality`, `weather`, `logistics` and `victory` (`hq` or `control`). A mission forces classic traits and scripted objectives. Saves missing rules fall back to classic. Difficulty `pvp` disables AI and missions.
- `units` contains mobile units and buildings. IDs are positive integers local to a match. The shared class code indexes `defs`. A mobile model key combines faction and class, such as `JP-02`. Building keys `B1` through `B13` are shared. Keep leading zeros. Mobile units store `xp` and a derived `rank` into `UNIT_RANKS`. Thresholds are 0, 100, 250 and 500 XP. The simulation credits resolved damage, captures and support actions, then emits `promotion` when a threshold is crossed. A temporary barrier records its source ID for XP attribution.
- `players[team]` holds funds, production modifiers, power, tech, doctrine IDs and cooldowns. `statsByTeam` records outcomes, including by-class losses, kills and damage. For a new match the ledger identity is starting funds plus earned minus net spent equals current credits. Count campaign opening grants in starting funds and converted reinforcements in earned. `airUsed` counts live aircraft. The 65-unit roster includes queued recruits. Aircraft production uses the shortest eligible B8 queue. The research list is ordered by tier in three columns. A prerequisite is three entries earlier in the list.
- Relay state uses `owner` values −1 for neutral, 0 or 1 for a team, signed `capture` progress and a `contested` flag. `claimant` identifies the sole team present, or −1 if empty or contested. Both ground units and aircraft count. `winner` is null during play, 0 or 1 on victory, and −1 on a draw. Network interruptions also use the local view's `ended` message.
- `visible`, `sight` and `contacts` supply live intelligence. Both HQ locations remain public. Pass `false` as the third argument to `visible` to require actual sight, including for an HQ. Mobile sightings refresh every quarter second and expire after 12 seconds. Buildings retain their last observed position and construction progress until the site is scouted again. AI maintains a separate short memory in `brain`.
- `unitInfo(code, faction, unit, viewerTeam)` returns a production preview or a live card. Friendly data uses the team's research, the producing faction and the unit's rank. A visible enemy supplies only current health and shields alongside standard faction stats. A hidden enemy returns `null`. The network view maps a displayed unit back to the simulated entity before checking sight.
- The 15 research projects span five tiers. `warp` follows `reactors`, `deepScan` follows `academy` and `lattice` follows `resilience`. Deep Scan multiplies online B6 radar sight by 1.3. Citadel Lattice sets the maximum HP of new domes to 9,000.

Solo calls `step(dt)` with frame time capped at 0.16 seconds. Simulation slices are at most 0.08 seconds. LAN uses exactly 0.05 seconds per tick. Comparing runs requires the same ordered inputs, initial field and step sequence.

1. Advance the clock and resolve jumps before rebuilding the spatial index. Refresh weather, recompute the economy and process Citadel timers and orbital arrivals.
2. Run AI when due, then operations. Evaluate production, support, engagement and movement intentions for live entities.
3. Resolve queued attacks and apply impacts. An active Citadel absorbs direct hits before mobile interception or projected shields. A blocked shot produces one hit at the dome and no splash. Resolve simultaneous HQ losses together before territory victory.
4. Move, remove casualties, separate ground units, refresh spatial indexes and intelligence, then update relay capture and mission or victory progress.
5. Record history. The client consumes presentation events separately. Keep camera, rendering quality and audio out of rule decisions.

The simulation partitions live entities by team into 12-unit cells for nearby queries. Larger observers also have a sensor list. Ground routes test expanded blocker circles and use a finer grid when a coarse search falls short. A frozen blocker list allows cached route preparation per unit radius. Building changes invalidate routes by revision. Changes to obstacle geometry need equivalent invalidation. Aircraft use direct paths.

Formations limit their pace to the slowest member's local speed and adjust the leaders by remaining travel distance. Route length and map scale grant no speed bonus. Recent fire can trigger a short approach from idle units. A shooter outside sight leaves a firing position. Movement orders, explicit targets, hold position, passive stance and relay duty constrain this response.

## Orders and validation

Commands return an empty string on success and an explanatory string on rejection. The client checks affordability and placement before submission. Match state can change before a LAN command executes, so the simulation checks again. Previews and editor drafts carry no authority over spending.

| Payload | Semantics |
|---|---|
| `order`, `rally`, `stop` | Select owned entities by ID on the wire. Movement uses world coordinates, an optional target ID and an advance flag. |
| `direct` | Send one mobile ID in `ids` and an `input` object with world movement `x,z`, camera angles `heading,pitch` in radians, a target ID or null and a boolean `fire`. Set `input` to null to release control. |
| `buy`, `cancel`, `build`, `strike`, `doctrine` | Class or doctrine code and site where applicable. Queue cancellation refunds the unfinished share rounded down. |
| `citadel` | Send `x,z`. Spend 1,200 credits once on acceptance. The team shares deployment and a 90-second cooldown. |
| `warp` | Send `ids,x,z`. Resolve ready friendly dreadnoughts and use the same slots as `warpPoints`. Detach jumping ships from plans with `sim.stop`. |
| `orders` with `set` or `append` | Update formation or stance, or append a point to a selected group. Direct unit orders detach affected members from plans. |
| `orders` with `plan`, `launch` or `cancel` | Up to eight operations per team. Supply an existing plan ID to replace it. Delay and zero-based relay index apply at launch. −1 means no relay required. |
| `orders` with `layout` | One anchor and 1 to 12 relative building offsets, excluding HQ. Preview checks each site, pairwise overlap and total credits and power before building. |

Each commander can pilot one unit from their army. Entering first person detaches that unit from its plan. The pilot's own movement orders, Stop and Warp end direct control, as does a gap of 0.45 simulation seconds without input. The client selects a candidate under the reticle. The simulation checks ownership, sight, horizontal aim, range, target class and cooldown. The network queue combines steering updates while preserving an aimed trigger tap that ends before the next tick.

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
| `riftline.match.1` | Single solo envelope with side, enemy, theme, difficulty, scale, seed, classic relay layout version or Atlas recipe, camera, felled tree indices, cleared undergrowth in optional `paths`, group ID lists and `state` |
| `riftline.victories` | Completed campaign mission IDs |
| `riftline.client.1` | Graphics, interface, motion, palette, sound and seven rebindable actions |
| `riftline.rules.1` | Lobby preferences for new matches |
| `riftline.layouts.1` | Up to ten custom layouts, each with a name and building offsets |

`snapshot()` emits state version 3. Restoring older versions scales health to the revised maximum without changing the damage fraction. Active shield fields retain their timers and each ally's remaining allocation. Serialize it immediately for an independent copy because some fields reference live arrays. The state includes players, troops and queues, relay state in map order, rules, contact memory, timers, AI, objective progress, operations, history and results. Unit targets become IDs. Restore derives each rank from stored XP, defaults older units to zero XP, clears former airstrip reservations and resumes interrupted flight orders in the air. The outer envelope uses `relayVersion` 2 for new classic fields. A missing value preserves the previous layout. The timer tuple is next AI decision, wave, patrol, trained counter, wave index, unit serial and world revision.

War asset timers use simulation seconds. `player.descent.arrives` preserves the absolute impact time across saves. After the six-second warning, the simulation checks which defending mobile units overlap the blast radius. Human defenders lose every exposed mobile unit, including both co-op armies and either side in versus. Only AI defenders receive a single 50% chance for all exposed mobile units to escape together. Otherwise the simulation destroys half of them at random without replacement, rounding up. Each surviving exposed AI unit emits an `evade` event. All strikes bypass Citadel, apply 480 base damage to enemy buildings and preserve the normal terrain effects. The attacking team's units and buildings are exempt.

Each team initializes `player.orbitalState` from the shared map seed and team index. Saves and multiplayer checksums include this state. Older saves initialize it from the map on load. Both co-op peers use the same sequence to resolve strikes against AI defenders and select casualties.

`player.citadel` stores the center, HP, maximum HP and absolute arrival and expiry times. `unit.warp` stores the destination, arrival and end of recovery. `unit.warpReadyAt` records the next legal jump. Older saves start without an active dome or jumps, with the three tier V projects locked.

The UI validates the envelope, map and roster. Simulation restore validates the version, entities, queues and players, rebuilds references and spatial indexes, and restores operations and history. Older saves may start a new recording on resume. A rejected save leaves the player able to start a fresh match. Browser storage is location-specific and may be unavailable.

## Multiplayer protocol 11

Both players and the host must run v1.0.7. Protocol 11 keeps orbital strike outcomes consistent across peers. The relay rejects v1.0.6 clients running protocol 10.

The renderer follows ground vehicles across each simulation step and records cleared vegetation locally. The underlying Atlas tiles and simulation rules stay the same.

The host serves the client and accepts JSON at `POST /lan`. The four actions are `create`, `join`, `sync` and `leave`. The relay keeps rooms in memory. Classic fields use the room code as their base 36 seed. For a generated region, the host supplies the normalized version 1 recipe in `rules.atlas`. The relay validates its region, theme, seed, scale, season and simulation parameters. It rejects sandbox maps, edits, custom economy settings and triggers. Only loading clients receive the recipe. Each browser generates its own terrain.

Both pages report readiness before the clock starts. Generated regions also require matching `atlas.signature` values from the two loaded maps. Each sync supplies a seat token, room code, last applied tick, sequence number, command batch and comparison samples. The relay checks command shapes, map bounds and relay indices, then schedules accepted commands for the next tick. Sequence numbers suppress duplicate batches on retry. Both clients apply the same ordered commands before each step. The relay prunes commands after both cursors pass them.

In 1 vs 1 the guest sees their own faction as the local side. In co-op, both seats issue orders for team 0. Each commander has their own faction and production buildings. Shared resources, research, visibility and victory apply to the whole team. The second team uses the enemy AI selected by the host. If one commander leaves, the server delivers one final tick of accepted orders to the other player before switching to local simulation.

The pages compare state summaries at tick 1 and every 100 ticks. The summary covers the map signature, rules, environment, forecast, relays, troops, players, plans, statistics, timers and winner with numeric values rounded to thousandths. A disagreement stops play at the reported checkpoint. The server orders inputs, while each browser computes outcomes. Recovery retries in the same page with loading and live grace periods of 120 and 24 seconds. A new page cannot resume the seat. See [multiplayer setup](Multiplayer.md) and the [two-browser region test](Tools/map-lan.cjs).

## History and presentation limits

History version 1 stores up to 241 map frames, initially three seconds apart. At capacity it keeps alternating frames and doubles the interval. Each sample encodes up to 288 markers with nine bits per axis, favoring mobile units and HQs. There are up to 64 engagement records, 48 recent captures and 34 technology entries across both players, including doctrine choices. Facility time and majority time accumulate separately. Review exposes both sides after a result. The sample stream lacks the inputs required for deterministic replay.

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
