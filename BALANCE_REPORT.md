# Foundry balance lab

All 20 mobile units gained 16.3% to 26.4% base HP. All 13 structures gained 21.0% to 31.0%. The command center rose from 2,900 to 3,800 HP, rocket defense from 570 to 745, and laser defense from 509 to 665. A basic fighter survives two launcher volleys and falls on the third.

An orbital strike gives both teams six seconds to react. At impact, human defenders lose every mobile unit whose footprint intersects the 10-unit blast radius. This applies in solo, co-op and versus. Only AI defenders get a single 50% chance for all exposed mobile units to escape together. Otherwise the strike destroys half of them at random, rounding up. For example, a human defender loses all five exposed units while an AI defender loses either zero or three. Shields and cover do not change the outcome. Enemy buildings take 480 base damage, or 384 with Fortification. The attacking team is unaffected.

The first orbital strike requires 20 powered seconds. Further strikes require 120 powered seconds each. The Citadel cooldown starts on purchase and lasts 90 seconds. A Rookie shield jeep has a 16-second interval between activations, shortened by promotions. A dreadnought begins regenerating 18 shield points per second after 12 seconds without damage, provided it is free of jamming.

A Citadel costs 1,200 credits. It blocks regular fire for up to 45 seconds after a two-second descent. Its 6,000 HP increases to 9,000 for deployments ordered after Citadel Lattice. It blocks the entire final hit and passes subsequent hits through. Orbital strikes bypass the dome. Warp Drive gives a dreadnought an escape option, but the ship cannot fire during the 1.6-second charge or 0.9-second recovery. A ship under fire can be destroyed before it jumps.

Older saves retain their health percentages, shield levels and construction progress. Loading a save from version 2 or earlier applies the new health limits once, including faction bonuses for both allied commanders. Classic matches use the base values.

## Engagement ranges

Range runs from the firing unit's center to the edge of the target. A rocketeer can engage a main battle tank at a center distance of 17.6. The tank can hit back at 17.5. The light tank has a shorter reach but moves faster. A launcher covers aircraft farther out than a fighter or a Sky dreadnought. Artillery reaches farthest among mobile units and requires an escort against aircraft.

Advanced optics adds 15% and a working radar adds 8%. Their combined multiplier is 1.242. A second radar adds coverage without stacking the bonus. A powered, unupgraded laser tower reaches artillery at 40.53 center distance. Fully upgraded artillery needs to close to 38.018 to hit that tower. The rocket tower covers another two units of distance and can also target aircraft.

| Code | Role | Base | Optics and radar | Fixed support radius |
|---|---|---:|---:|---:|
| I1 | Rifleman | 10 | 12.42 | |
| I2 | Rocketeer | 16 | 19.87 | |
| I3 | Sniper | 21 | 26.08 | |
| I4 | Assassin | 3 | 3.73 | |
| I5 | Engineer | — | — | 8 repair |
| I6 | Medic | — | — | 8 healing |
| 01 | Main battle tank | 17 | 21.11 | |
| 02 | Light tank | 14 | 17.39 | |
| 03 | Artillery | 29 | 36.02 | |
| 04 | Rocket launcher | 25 | 31.05 | |
| 05A | Gun jeep | 13 | 16.15 | |
| 05B | Interceptor jeep | 11.5 | 14.28 | 8 intercept |
| 05C | Jammer jeep | 9.5 | 11.80 | 12 disruption |
| 05D | Shield jeep | 11 | 13.66 | 8 shield |
| 05F | Repair jeep | 10.5 | 13.04 | 12 repair |
| 06 | APC | 12 | 14.90 | |
| 07 | Recon drone | 12.5 | 15.53 | |
| 08 | Helicopter | 15.5 | 19.25 | |
| 09 | Fighter | 22 | 27.32 | |
| 10 | Strike jet | 18 | 22.36 | |
| 11 | Sky dreadnought | 23.5 | 29.19 | |
| B4 | Rocket defense | 41 | 50.92 | |
| B5 | Laser defense | 39 | 48.44 | |
| B13 | Workshop | — | — | 12 repair |

The table rounds upgraded values to two decimals. Healing, repair and disruption measure to the target's edge. Interception and shield projection use center distance. Engineers repair damaged allied vehicles, aircraft and completed buildings. They use the same reach under automatic control, direct orders and Pilot. Medics restore 12 HP to one allied infantry unit every 0.95 seconds at base rank. Field service raises this to 15.6 HP per pulse. Radar and optics leave all support radii unchanged.

## Run another comparison

Use Node.js 20 or later from the Foundry directory. The simulation tests use the bundled game files and need no npm install.

```sh
node Tools/balance.cjs --list
node Tools/balance.cjs "I1*2,I2*2" "05A,02" --gap 10,22,40
node Tools/balance.cjs "11" "09*2" --seconds 60 --json
node Tools/balance.cjs
```

Use a comma to combine unit codes and an asterisk to repeat one. Keep leading zeros and quote each group. Choose up to 64 units per group, 1 to 20 distances from 10 to 200 map units, and 1 to 300 seconds. Omit both groups for the 15 sample scenarios. Each distance runs twice, changing which group enters the simulation first. Read every pair as left / right. The result is from the left group's perspective.

Damage includes shield absorption and excludes overkill. The efficiency column divides damage dealt by the group's initial cost in hundreds of credits. Remaining value weights each unit's fraction of health by price, excluding shields. JSON also gives actual HP, remaining shields, casualties and damage by unit code. A draw means both groups were eliminated. A timeout means both still had survivors.

## Observed results

Node v24.22.3 ran the default 90 trials. In the 84 trials that finished within 36 seconds, mean duration was 9.19 seconds. The six dreadnought versus tank trials reached the time limit.

At distance 22, the launcher took 4.70 seconds to defeat a fighter. Three rocketeers defeated a heavy tank in 7 seconds. At equal cost, two riflemen and two rocketeers lost to the jeep and light tank at distance 10 and won at 22 and 40.

All 45 pairs agreed across both insertion orders on outcome, duration, damage and remaining value. Damage calculations now use the protection each unit had at the start of the volley. A promotion earned during that volley affects subsequent attacks.

These rows show distance 22 with the left side inserted first. The outcome column covers all six runs for that matchup.

| Left | Right | Credits | Damage dealt | Remaining value | Seconds | Left result |
|---|---|---:|---:|---:|---:|---|
| `I4` | `I3` | 245 / 215 | 68 / 57.8 | 51.43% / 0% | 1.85 | 6 wins |
| `I1*3` | `I4` | 285 / 245 | 119 / 138.36 | 48.76% / 0% | 3.65 | 6 wins |
| `I2*3` | `01` | 540 / 580 | 650 / 124.64 | 51.69% / 0% | 7.00 | 6 wins |
| `01` | `I1*6` | 580 / 570 | 540 / 398.92 | 38.63% / 0% | 31.80 | 6 wins |
| `06` | `I1*4` | 355 / 380 | 360 / 111.59 | 75.47% / 0% | 12.10 | 6 wins |
| `04` | `09` | 690 / 575 | 301 / 31.98 | 89.85% / 0% | 4.70 | 6 wins |
| `09` | `08` | 575 / 490 | 369 / 112.05 | 62.77% / 0% | 4.25 | 6 wins |
| `03` | `I1*7` | 660 / 665 | 630 / 121.22 | 51.51% / 0% | 7.10 | 6 wins |
| `11` | `01*3` | 1950 / 1740 | 1300 / 0 | 100% / 33.33% | 36.00 | 6 timeouts |
| `11` | `09` | 1950 / 575 | 301 / 510.86 | 84.47% / 0% | 5.60 | 6 wins |
| `11` | `09*2` | 1950 / 1150 | 457.98 / 1440 | 0% / 23.92% | 10.15 | 6 losses |
| `11` | `09*3` | 1950 / 1725 | 238.14 / 1440 | 0% / 73.63% | 5.10 | 6 losses |
| `11` | `04*3` | 1950 / 2070 | 945 / 1266.56 | 15.77% / 0% | 9.30 | 6 wins |
| `01,I5` | `02*2` | 740 / 650 | 658 / 428.51 | 37.68% / 0% | 13.40 | 6 wins |
| `I1*2,I2*2` | `05A,02` | 550 / 550 | 524 / 180 | 65.45% / 0% | 8.45 | 4 wins, 2 losses |

The lab seeds mobile units through the public snapshot API on a flat, empty classic field. Both groups advance toward opposite goals in 50 ms steps. Aircraft start in flight with no airstrips. Current runs include automatic promotions. The lab excludes research, faction bonuses, base costs, production delays and player interventions. The dreadnought versus three tanks timed out even though the dreadnought took zero damage. Use these results to compare specific interactions. They cannot establish faction win rates.

## Repeat the checks

| Command | Coverage |
|---|---|
| `node Tools/check.cjs` | Run the simulation scripts in fresh processes, stopping on the first failure. |
| `node Tools/counter-check.cjs` | Check 27 expected results at gaps 10, 22 and 40, two orders and three step sizes. All 486 passed. Also checks mirror duels, two towers and movement states. |
| `node Tools/reach-check.cjs` | Test card range against automatic and Pilot attacks with four upgrade states. Check radar loss, support radii, long-range initiative and tower advantage over every compatible class with full research. |
| `node Tools/ship-test.cjs` | Air production, refunds, rally points, shields, save recovery and continued flight after airstrip loss. |
| `node Tools/pilot-check.cjs` | Pilot all 21 mobile classes and check movement, aim, visibility, repairs, cooldowns, stance, co-op ownership and handoff to map orders. |
| `node Tools/durability.cjs` | Check orbital evacuation and damage, three launcher volleys, dreadnought matchups, tower repairs, power loss, defense range and health migration. |
| `node Tools/citadel.cjs` | Check shield accounting, overlap, projected barriers, splash, orbital bypass, powered radar sight, group jumps, recovery, saves and multiplayer seat mapping. |
| `node Tools/unit-info.cjs` | Compare card values with actual recruits, faction bonuses, promotions, live health, shield capacity and enemy visibility. |
| `node Tools/targeting.cjs` | Check unit priorities, support for allies, approaches to distant attackers, return fire during retreat, shield accounting and repair orders. |
| `node Tools/escort-check.cjs` | Check repair priorities, repairs during movement, escort positions after turns and engineer behavior on group attacks. |
| `node Tools/medic-check.cjs` | Check infantry triage, target restrictions, safe approaches, mixed formations, co-op and restored matches. |
| `node Tools/progression.cjs` | Sustained flight for all aircraft classes, contested captures, combat and support XP, promotions, research requirements and both players’ technology history. |
| `node --expose-gc Tools/relay-check.cjs` | Check relay spacing and approach clearance in the three classic environments with three and five sites. |
| `node --expose-gc Tools/atlas-metrics-classic.cjs` | Compare four legacy field signatures for save compatibility. |
| `node Tools/atlas-continuity.cjs` | Check campaign links, progress recovery and separation from skirmish and multiplayer. |
| `node Tools/initiative.cjs`, `node Tools/timing.cjs`, `node Tools/tie.cjs` | Unit responses, delayed effects across save and simultaneous HQ loss in both orders. |
| `node Tools/features.cjs`, `node Tools/orders.cjs` | Nine AI profiles, factions, accounting, weather, doctrines, logistics, intel, control victory, groups, routes and layouts. |
| `node Tools/campaign.cjs` | For all 15 missions, compare the original and restored states after 23 seconds before saving and up to 92 more seconds. Uses bundled Three.js with a stub canvas. |
| `node Tools/review.cjs` | Test saves after a unit is lost, separate routes during formation changes, legacy flight recovery and cancellation of automatic pursuits. |
| `node Tools/history.cjs` | Check match history across saves, relay captures, research, combat and long matches with limits on stored frames. |
| `node Tools/bench.cjs` | Measure simulation and order times for 100, 500, 1000 and 2000 units. Append an output filename to write JSON. The workload exceeds ordinary unit caps and omits rendering and networking. |
| `python -B Tools/relay.py` | Check the relay with a simulated clock, including slow joining, retries and disagreement between players. Requires Python 3.9+. |
| `python -B Tools/browser.py` | Optional two-player test using a temporary loopback server and two browser contexts. Requires Python, Node, installed Chrome and the development package `playwright-core` resolvable from Tools. |

The browser test runs separately. On a development copy you can install its optional package with `npm install --prefix Tools --no-save --no-package-lock playwright-core`. Keep developer dependencies out of the game distribution.
