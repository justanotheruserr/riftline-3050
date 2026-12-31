# Atlas map balance

These tournament and travel measurements predate the update that lets aircraft capture relays and gives mobile units XP. They record the earlier rules.

All 450 generated maps passed validation. The two starts had the same opening income and available construction space. The biggest measured difference in route cost was **4.03%**, below the lab's 7% review threshold. The largest difference in arrival time on the 36 standard maps was **0.32 seconds**.

In the extended control tournament, the west won 19 games and the east won 17. **36 of 72 games were still in progress at twelve minutes.** On compact Kestrel Keys, the east won both games on seed 3050. Neither side won both games on any of the 12 additional seeds tested.

## Opening access

These measurements use seed 3050, native conditions, five sites and scale 7. Both players use the Expeditionary Fleet. One side moves per trial while the other stays at home. The infantry unit heads to its cheapest outer site, a repair station in all 12 cases. The light vehicle heads to the exchange. The table gives the western start's actual distance in world units and simulated seconds to enter each capture circle. These times include cruise acceleration. The cost column gives the terrain cost along the full planned vehicle route to the exchange center. Lower costs favor faster approaches.

| Layout | Blocked land and water | Wet cells per side | Highland cells per side | Outer site, units / s | Exchange, units / s | Exchange cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Vesper Commons | 9.8% | 548 | 449 | 258.8 / 22.08 | 414.1 / 18.56 | 322.5 |
| Split Crown | 11.3% | 514 | 856 | 342.7 / 25.20 | 420.1 / 18.64 | 324.8 |
| Braided Reach | 8.8% | 968 | 368 | 280.7 / 22.48 | 438.4 / 19.44 | 344.3 |
| Kestrel Keys | 34.5% | 812 | 0 | 315.8 / 23.52 | 433.9 / 19.44 | 345.5 |
| Glass Quarter | 25.6% | 0 | 0 | 318.8 / 24.08 | 444.0 / 19.76 | 349.3 |
| Copper Exchange | 7.1% | 302 | 276 | 249.5 / 21.60 | 454.0 / 19.92 | 352.4 |
| Mirror Sound | 6.9% | 1,345 | 510 | 284.0 / 22.64 | 416.0 / 19.12 | 331.7 |
| Ember Ring | 15.0% | 0 | 243 | 281.8 / 22.32 | 439.2 / 19.36 | 342.3 |
| Saffron Wells | 9.3% | 296 | 327 | 282.2 / 23.36 | 418.9 / 18.96 | 331.9 |
| Orchid Maze | 9.1% | 1,087 | 0 | 284.8 / 22.00 | 442.2 / 19.92 | 351.5 |
| Tideglass Ports | 29.4% | 265 | 450 | 280.5 / 22.88 | 424.1 / 18.88 | 329.3 |
| The Long Meridian | 15.9% | 392 | 276 | 303.1 / 23.04 | 433.4 / 19.20 | 337.2 |

Elevation and exposure vary significantly. Split Crown has 856 highland cells per half, where sight gets a 1.2 multiplier before elevation adjustments. Mirror Sound has the greatest exposure to weather on this seed. Its 1,345 wet cells per half include ice, fords and marsh. A front adds 36% to crossing cost on those cells. In Braided Reach, winter shrank the blocked share from 8.77% to 2.72%, while the wet season increased wet cells from 968 to 3,337 per half.

Each map passed both tests for a crossing away from the center. The tests allow a northern and a southern crossing separately. Routes can still share segments. All terrain cells matched their rotated partners, including heights within 0.0001. The generator reported zero imbalance in its mirrored grid estimates and needed no retries on this sample.

All 9,648 live route probes reached their intended endpoint or the edge of a headquarters. No sample overlapped an impassable tile or a structure. Of 450 cases, 360 used storm and damage weights. The 95th percentile of each map's worst paired cost gap was 2.49%. The largest gap was on The Long Meridian at scale 4, seed 1310003. The vehicle route to the center cost 192.32 from the west and 184.57 from the east. Keep this recipe in regression tests when changing path smoothing. The measured gap reflects the pathfinder's chosen route with real starts and obstacles.

All 152 timed trips reached their destination. On Vesper Commons, scale 7, all five factions took 22.08 seconds to reach the near repair station on foot. Frontier Guard's light vehicle needed 19.52 seconds to reach the exchange. The other four took 18.56 seconds. This comparison exercises the Guard's ground speed penalty. It does not test the Skybridge bonus for jeeps or drone aircraft.

## Economy and expansion

Each opening base had 2,500 credits. With no faction modifiers it earns 9 credits per second from headquarters and 6 from a depot. Atlas Network earns 7 per depot and Fifth Voice earns 5. The validator found 341 candidate placements on its two-unit grid near every start. The lab also checked the actual depot placement rule with starting units present, finding 1,281 valid centers per side at one-unit spacing within 28 units of headquarters. That approximates the eligible area in square world units. Adjacent candidate locations overlap.

Both sides could reach every expansion. Each uncontested site supplies 7 credits per second at normal abundance before faction or doctrine bonuses. A fresh exchange pays 2 extra per second from a reserve of 180. That lasts 90 seconds of continuous control and recovers at 1 per second while neutral and uncontested. Three sites yield 23 credits per second in total initially, falling to 21. Five yield 37 initially, falling to 35. Abundance scales these payouts by 0.5 to 1.5. Power stations also supply 6 power each. A repair station restores 6 HP per second to each allied ground vehicle within 24 units.

## Paired control matches

The tournament uses all 12 layouts at all three sizes, with seed 3050. Each of the 36 pairings runs twice. The opponents take their faction and behavior with them when they swap starts. Each time limit covers 24 clear daytime games, 24 at dusk with fixed fronts and 24 with a day cycle and stronger seeded fronts. Each of the three abundance levels appears in 24 games. Eighteen games use three sites and 54 use five. A player must hold a strict majority continuously for 90 seconds, or defeat the other headquarters. The controllers prioritize sites. The game supports two players, so these tests cover 1v1.

The six-minute limit left 55 of 72 games unresolved. Two pairs produced a winner in both games, and in both pairs the same opponent won after swapping sides. Twenty-one pairs reached the time limit twice. The other thirteen finished once. Median time to victory among the 17 finishes was 255.84 seconds. All 14,057 direct ground orders produced routes into the selected objective's capture radius. Combat, replanning and losses can still prevent a unit from arriving.

The following means cover all 72 games per start at six minutes, including earlier finishes. Income counts collected credits, including salvage, and excludes the starting balance. Site control is the time average of uncontested sites held. Participants count distinct friendly ground units observed in a capture circle. Captures include retakes.

| Start | Wins | Income | Spent | Sites held | Seconds with majority | Captures | Distinct sites held | Participants | New depots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| West | 10 | 12,437 | 11,194 | 1.86 | 119.74 | 16.42 | 4.42 | 37.76 | 1.33 |
| East | 7 | 12,318 | 11,281 | 1.83 | 119.46 | 16.31 | 4.46 | 37.72 | 1.33 |

The [twelve-minute replay](Tools/atlas-lab-720.json) reproduced the winners, durations and side statistics of all 17 early finishes. The longer limit produced another 19 wins. The two runs cover the same 72 matchups. With the longer limit the median time to victory was 368.24 seconds among the 36 finished games. Thirteen pairs finished twice, ten finished once and thirteen finished neither game. Twelve of the thirteen fully decided pairs went to the same opponent after it changed sides.

| Controller | Games | Wins | Losses | Unresolved | Mean sites held | Opening priority |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Center | 48 | 19 | 1 | 28 | 2.17 | Send four of the first six units to the exchange |
| Mobile | 48 | 16 | 12 | 20 | 2.13 | Divide the first six between three sites and reinforce with vehicles |
| Network | 48 | 1 | 23 | 24 | 1.42 | Spread across near sites and build two extra depots |

Every faction won at least four games. Fifth Voice won 12 of 28 appearances, Skybridge and Atlas Network each won 7 of 30, Expeditionary Fleet won 6 of 28 and Frontier Guard won 4 of 28. Controllers, weather and map settings vary together, so these results cannot isolate a faction effect. The lab uses scripted opponents built for repeatability. It does not measure the strength of the game's skirmish AI or substitute for human play.

## Compact Kestrel Keys

The [island replay](Tools/atlas-lab-isles.json) reproduced both eastern wins on seed 3050, including the original finish times of 408.72 and 305.84 seconds. Twelve more seeds, 3051 through 3062, used identical settings with the same side swaps. Skybridge used the Center opening and Expeditionary Fleet used Network. Each pairing used scale 4, clear daylight, standard abundance, five sites and the twelve-minute limit.

| Sample | West wins | East wins | Unresolved | Pairs won twice from one start |
| --- | ---: | ---: | ---: | ---: |
| Original seed | 0 | 2 | 0 | 1 |
| Twelve new seeds | 7 | 10 | 7 | 0 |
| All thirteen seeds | 7 | 12 | 7 | 1 |

Skybridge with the Center opening won all 17 decided games on the new seeds. The first ground unit entered the exchange circle after an average of 19.72 seconds from the west and 19.77 from the east. The lab sampled positions every 0.4 seconds for the first two minutes. Of 11,675 western and 11,623 eastern unit observations on causeways, 11.58% and 10.79% respectively had an allied ground unit within three units. Only two western and zero eastern observations showed movement below 0.25 units between consecutive causeway samples with an active route. There were no such slow samples on seed 3050. All 7,275 direct orders across the 26 games found a route into the chosen objective.

These observations give little evidence of recurring bridge congestion. They cannot rule out delays at bridge entrances, combat interruptions or a seed-specific advantage. The fixed faction and controller pairing also leaves the effect of each uncertain.

## Recommended playtests

- **Keep the island starts in place for now.** Have two players use the same faction and opening, then swap starts on seed 3050 and seed 3052. Compare time to the exchange, traffic at each bridge entrance and interruptions to the first majority hold. On seed 3052 the Center opening won from both starts.
- **Compare hold times with human players.** At twelve minutes, 14 of 18 three-site games and 22 of 54 five-site games remained unresolved. Test a shorter hold against the current 90 seconds on three-site maps. Vesper Commons, Glass Quarter and Tideglass Ports each produced five unfinished games out of six across sizes.
- **Test a different expansion opening.** Network sent only one of its first six units to the center and lost 23 of 24 decisive games. Give that opening a second center unit or delay the second depot, changing one decision at a time. Keep the same faction and map when comparing. The data supports testing this script before changing map income.

## Validation and performance

All 54 repeated recipes reproduced their signatures. The paired edit passed. The validator rejected an obstructed spawn, submerged exchange and stacked objectives. Moving a power station toward one start generated a 91.02% warning on the intentionally uneven sandbox. Keep such edits out of competitive presets.

The headless run used Node 24.22.3 on Windows with an AMD Ryzen 9 5900HX. Generation including validation took 16.25 ms at the median and 29.84 ms at the 95th percentile. Route queries took 0.281 and 0.870 ms respectively, excluding the lab's clearance checks. Peak resident memory was 264.7 MiB for the entire lab process, including stored results.

The six-minute games used 301,863 simulation steps in 64.09 seconds of measured play, including scripted decisions and instrumentation. The median of the 72 per-game mean step times was 0.211 ms and the 95th percentile was 0.274 ms. Scale 10 games measured 0.214 and 0.282 ms. Peak entity counts ranged from 35 to 39. The games made 48,960 ground route calls including replanning, taking 8.85 seconds. None returned an empty route. These numbers measure modest armies in a headless simulation. Rendering, network load and larger armies require separate measurements.

The extended replay used 502,026 steps in 98.49 seconds. Its 22,954 direct ground orders all found routes into the selected capture radius. None of 81,842 live route calls returned an empty path. The extended run included 6,683.84 simulated seconds under active fronts.

## How to reproduce the measurements

Run from the Foundry directory with Node.js. The lab uses the same geography, movement, collision, visibility, economy, victory and history code as a match. It runs without a renderer, network connection or additional packages.

```sh
node Tools/atlas-lab.cjs --layout delta --scale 7 --seed 3050
node Tools/atlas-lab.cjs --recipe my-map.json --play
node Tools/atlas-lab.cjs --suite --play --out results.json
node Tools/atlas-lab.cjs --tournament --seconds 720 --out extended.json
node Tools/atlas-lab-isles.cjs --out islands.json
```

The [recorded data](Tools/atlas-lab.json) includes individual maps, arrival trials, games and edit checks. The first command prints a map with both starts. The second accepts a Map Studio export or a raw recipe. It uses the generator's normal parameter limits. Invalid maps return a failing exit status and skip games. The third repeats the full run, including the side swaps. The fourth repeats only the games with a longer time limit. The fifth checks the original island games against the archived twelve-minute results and runs the extra seeds. Timing and peak memory depend on the host.

Each row lists positions in objective order, beginning with the exchange, followed by two power stations and, on five-site maps, two repair stations. Each path array follows that order and adds the opposing headquarters last. Its four values are distance, terrain cost, distance on ice, mud or fords, and estimated seconds at base speed. The estimate divides terrain cost by the unit's standard speed. It excludes cruise acceleration, combat, weather and damage penalties. Use the arrival trials for measured travel time.

The suite runs each of 12 layouts at scales 4, 7 and 10 with 12 native seeds. It varies water, roughness, density, site count and resources. Eighteen more cases compare wet and winter variants with their native counterparts. The lab regenerates all seed 3050 cases to check their signatures. It also tests a paired road and grade edit, a submerged exchange, a blocked spawn, overlapping objectives and a deliberately uneven sandbox.

The production validator compares mirrored paths at the level of grid cells. The lab separately routes the starting infantry unit and light vehicle from their actual positions around all opening structures. It samples clearance at most 0.6 world units apart. On odd seeds except 3050 the routing test adds a storm and a level 3 damage mark at the center. This tests path choice under stress. The cost comparison uses base terrain weights for both starts. The lab flags a gap above 7% of the larger value in mirrored objective costs or available depot area.

The bots use the two player slots in the PvP simulation. They issue ordinary build, production and movement orders every four simulated seconds. They use public ownership and their own side's visible contacts. They share the same unit cap of 12 ground units per side, and may use their starting aircraft. Engineers can work on damaged terrain when stationary. No controller has a dedicated recovery order. The simulation advances in steps of 0.08 seconds, and the lab samples participation every 0.4 seconds. The history module integrates control every step. Only a game result from the simulator counts as a win.
