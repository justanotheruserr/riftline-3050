# Atlas field guide

The [12 regions](BIOME_CATALOGUE.md) support two opposing bases in solo skirmishes and local multiplayer. The center offers an early income boost. The longer routes offer power and maintenance. A damaged crossing, a weather warning or an empty exchange can change which route is worth holding.

Try [Braided Reach](Atlas.html) on seed 3050. At standard size the lab's western light vehicle entered the exchange ring in 19.44 seconds. Infantry reached the nearest workshop in 22.48 seconds. Moving both groups at the start puts the two sites in play within about three seconds of one another. The [balance report](MAP_BALANCE_REPORT.md) lists the setup and results for every region.

## Control and expansion

Each side starts with 2,500 credits by default. Ground units and aircraft capture a neutral relay in six seconds alone or three seconds with four units at the base rate. Ownership persists when they leave. If both sides occupy the ring, capture and site benefits pause. Relay sync adds 25% capture speed. The rotating dish and lights on classic maps mark ownership. Both map types show a segmented progress ring and a minimap arc. Enable **Relay control or destroy HQ** to win by holding two of three or three of five sites uncontested for 90 consecutive seconds. Losing the majority resets the timer.

| Site | Benefit while secure | Reason to move |
|---|---|---|
| 1 · Exchange | Up to 2 extra credits per second from a reserve of 180 by default. Neutral, uncontested time restores 1 per second. | Check the remaining reserve before sending reinforcements. The default bonus lasts 90 seconds of secure control. |
| 2–3 · Power | 6 power per site | A contested site stops supplying power. Keep enough reserve to finish production. |
| 4–5 · Workshop | Each allied ground vehicle within 24 units recovers 6 HP per second. | A workshop on an outer road lets damaged vehicles stay near the next objective. |

Each secure site also pays 7 credits per second before faction and doctrine bonuses. The income slider multiplies the entire payout. A fresh exchange at 150% pays 13.5 per second before other bonuses. Its reserve drains at the same rate. Optional supply links connect completed buildings to HQ, with up to 23 units between edges. A disconnected queue runs at 55% speed. Roads affect travel and can carry foundations. The supply network uses distance between buildings.

Solo players can change [starting funds, reserve and ground damage](MAP_EDITOR_DOCUMENTATION.md#solo-economy). Reserves of 90, 180 and 360 last 45, 90 and 180 seconds respectively. Optional rare deposits appear in pairs near relays. Aircraft can reveal them. Only a ground unit within five units can claim the 150 credits, once the opposing side is out of that circle. The minimap and **Resources** show discovered deposits as **$** until claimed. A save retains discoveries and payouts.

## Terrain

Values show percentages of normal movement or sight. Cover reduces incoming damage to mobile ground units. Buildings require an eligible surface across the entire foundation and a level enough site.

| Surface | Foot | Vehicle | Sight | Cover | Build |
|---|---:|---:|---:|---:|---|
| Grassland | 100 | 100 | 100 | 0 | Yes |
| Road | 112 | 132 | 100 | 0 | Yes |
| Forest | 87 | 56 | 78 | 17 | No |
| Marsh | 75 | 53 | 95 | 0 | No |
| Dunes | 89 | 81 | 106 | 0 | Yes |
| Snowpack | 90 | 82 | 100 | 0 | Yes |
| Ice | 80 | 94 | 103 | 0 | No |
| Ford | 74 | 44 | 100 | 0 | No |
| Rubble | 91 | 64 | 90 | 12 | No |
| High ground | 94 | 86 | 120 | 0 | Yes |
| Causeway | 109 | 118 | 100 | 0 | No |
| Deep water, steep ground, lava | 0 | 0 | 100 | 0 | No |

Ground observers gain an additional 1% sight per positive height unit, capped at 8%. The surface beneath the observer affects its sight radius. A forest between two observers does not cast a visibility shadow. Active units retain sight out to their attack range even when terrain or weather would reduce it further. Aircraft ignore ground access and terrain factors. Tall city blocks share the Steep ground rule. A fallen tree changes the scene while the forest cell keeps its movement cost.

## Weather and light

| Front at normal strength | Sight loss | Movement loss |
|---|---:|---|
| Thunderstorm | 22% | Flight 25% |
| Dust | 38% | Ground 12% |
| Whiteout | 26% | Ground 20% |

Mild halves and Severe multiplies these losses by 1.5. During any front, fords, marsh and ice add 36% to crossing time on undamaged ground on top of regional effects. Causeways avoid that extra cost. Fixed fronts follow 90 seconds of clear weather with 30 seconds of adverse weather. Seeded timing varies by map seed. A countdown shows the next transition. Weather can be switched off.

Daylight keeps full sight. Dusk reduces sight by 9%. The four-minute cycle starts at daylight, reaches a maximum 18% reduction after two minutes and returns to daylight. Darkness and weather multiply together.

## Ground damage and recovery

Destroyed vehicles add one level of damage and 12 salvage credits. Lost buildings add two levels. An orbital impact adds three. Nearby marks combine up to level three and 60 credits. Levels one through three affect radii of 5, 7 and 9 units. Each level adds 17% to movement time, stacking additively with the wet crossing cost. The strongest overlapping mark applies. Ground stays passable.

Bring a mobile ground unit into the mark while the other side is absent to claim salvage. **Resources** shows visible salvage as pink squares. Inspect the damage in friendly sight for credits, damage level and engineer progress. Stop an unjammed engineer within five units of the center to clear one level every five seconds. Enemy ground units in the circle interrupt the work. The match retains up to 64 marks, retiring the oldest as new ones form. The solo save preserves the marks, repair work, reserve and event progress.

## Reading the map

Choose a layer above the minimap. Return to **Layers** to turn it off. Hover on the minimap or hold Alt and move over the field to inspect a point.

| Layers | What to look for |
|---|---|
| Terrain, Elevation, Movement, Buildable | Surface, relative grade, vehicle access and radius 3.5 foundation samples. |
| Resources, Objectives, Territory | Site income, purpose and nearest-site ownership. White means contested. Territory shading is a distance guide. Benefits come from the sites. |
| Recon, Supply | Friendly sight circles and connected buildings. Supply requires the matching rule. |
| Routes, Traffic | Friendly paths, rally lines and clusters of moving units. |
| Weather | Forecast, exposed crossings in amber and ground damage in red. |

The computer uses the same terrain costs as player orders. It weighs site income, available power, damaged vehicles, expected fronts, nearby damage and travel from its starting side. It can divert damaged units toward a secure workshop. Public sites remain known and mobile targets depend on sight.

See [Map Studio](MAP_EDITOR_DOCUMENTATION.md) for controls, [generation](MAP_GENERATION_SPECIFICATION.md) for the algorithms and [feature scope](MAP_FEATURE_MATRIX.md) for limits.
