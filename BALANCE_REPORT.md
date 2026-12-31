# Foundry balance lab

All 20 mobile units gained 16.3% to 26.4% base HP. All 13 structures gained 21.0% to 31.0%. The command center rose from 2,900 to 3,800 HP, rocket defense from 570 to 745, and laser defense from 509 to 665. A basic fighter survives two launcher volleys and falls on the third.

An orbital strike now destroys every opposing mobile unit whose footprint intersects the 10-unit blast radius, even a fully shielded Ace dreadnought. The six-second warning allows time to move. In the escape test a rocketeer starts at the center, waits 2.5 seconds, then clears the blast on open ground. Buildings take 480 base damage, or 384 with Fortification. Friendly forces are unaffected.

A Citadel costs 1,200 credits. It blocks regular fire for up to 45 seconds after a two-second descent. Its 6,000 HP increases to 9,000 for deployments ordered after Citadel Lattice. It blocks the entire final hit and passes subsequent hits through. Orbital strikes bypass the dome. Warp Drive gives a dreadnought an escape option, but the ship cannot fire during the 1.6-second charge or 0.9-second recovery. A ship under fire can be destroyed before it jumps.

Older saves retain their health percentages, shield levels and construction progress. Loading a save from version 2 or earlier applies the new health limits once, including faction bonuses for both allied commanders. Classic matches use the base values.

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

Node v24.22.3 ran the default 90 trials before and after this pass. Every matchup kept its outcome. In the 84 trials that finished within 36 seconds, mean duration rose from 7.58 to 9.20 seconds (+21.5%). The six dreadnought versus tank trials reached the time limit on both builds.

At distance 22, the launcher took 4.70 seconds to defeat a fighter, up from 2.40. Some matchups got faster. Three rocketeers defeated a heavy tank in 7.20 seconds, down from 9.15. At equal cost, two riflemen and two rocketeers lost to the jeep and light tank at distance 10 and won at 22 and 40.

All 45 pairs agreed across both insertion orders on outcome, duration, damage and remaining value. Damage calculations now use the protection each unit had at the start of the volley. A promotion earned during that volley affects subsequent attacks.

These rows show distance 22 with the left side inserted first. The outcome column covers all six runs for that matchup.

| Left | Right | Credits | Damage dealt | Remaining value | Seconds | Left result |
|---|---|---:|---:|---:|---:|---|
| `I4` | `I3` | 245 / 215 | 68 / 37.57 | 68.43% / 0% | 1.80 | 6 wins |
| `I1*3` | `I4` | 285 / 245 | 119 / 138.36 | 48.76% / 0% | 3.75 | 6 wins |
| `I2*3` | `01` | 540 / 580 | 650 / 124.64 | 51.69% / 0% | 7.20 | 6 wins |
| `01` | `I1*6` | 580 / 570 | 540 / 407.62 | 37.29% / 0% | 32.00 | 6 wins |
| `06` | `I1*4` | 355 / 380 | 360 / 114.61 | 74.81% / 0% | 12.30 | 6 wins |
| `04` | `09` | 690 / 575 | 301 / 31.98 | 89.85% / 0% | 4.70 | 6 wins |
| `09` | `08` | 575 / 490 | 369 / 112.05 | 62.77% / 0% | 4.35 | 6 wins |
| `03` | `I1*7` | 660 / 665 | 630 / 115.3 | 53.88% / 0% | 7.10 | 6 wins |
| `11` | `01*3` | 1950 / 1740 | 1300 / 0 | 100% / 33.33% | 36.00 | 6 timeouts |
| `11` | `09` | 1950 / 575 | 301 / 510.86 | 84.47% / 0% | 5.60 | 6 wins |
| `11` | `09*2` | 1950 / 1150 | 457.98 / 1440 | 0% / 23.92% | 10.20 | 6 losses |
| `11` | `09*3` | 1950 / 1725 | 238.14 / 1440 | 0% / 73.63% | 5.15 | 6 losses |
| `11` | `04*3` | 1950 / 2070 | 945 / 1120.39 | 29.06% / 0% | 9.30 | 6 wins |
| `01,I5` | `02*2` | 740 / 650 | 658 / 428.51 | 37.68% / 0% | 13.55 | 6 wins |
| `I1*2,I2*2` | `05A,02` | 550 / 550 | 524 / 180 | 65.45% / 0% | 8.65 | 4 wins, 2 losses |

The lab seeds mobile units through the public snapshot API on a flat, empty classic field. Both groups advance toward opposite goals in 50 ms steps. Aircraft start in flight with no airstrips. Current runs include automatic promotions. The lab excludes research, faction bonuses, base costs, production delays and player interventions. The dreadnought versus three tanks timed out even though the dreadnought took zero damage. Use these results to compare specific interactions. They cannot establish faction win rates.

## Repeat the checks

| Command | Coverage |
|---|---|
| `node Tools/check.cjs` | Run the simulation scripts in fresh processes, stopping on the first failure. |
| `node Tools/counter-check.cjs` | Check 27 expected results at gaps 10, 22 and 40, two orders and three step sizes. All 486 passed. Also checks mirror duels, two towers and movement states. |
| `node Tools/ship-test.cjs` | Air production, refunds, rally points, shields, save recovery and continued flight after airstrip loss. |
| `node Tools/pilot-check.cjs` | Pilot all 20 mobile classes and check movement, aim, visibility, repairs, cooldowns, stance, co-op ownership and handoff to map orders. |
| `node Tools/durability.cjs` | Check orbital evacuation and damage, three launcher volleys, dreadnought matchups, tower repairs, power loss, defense range and health migration. |
| `node Tools/citadel.cjs` | Check shield accounting, overlap, projected barriers, splash, orbital bypass, powered radar sight, group jumps, recovery, saves and multiplayer seat mapping. |
| `node Tools/unit-info.cjs` | Compare card values with actual recruits, faction bonuses, promotions, live health, shield capacity and enemy visibility. |
| `node Tools/targeting.cjs` | Check unit priorities, support for allies, approaches to distant attackers, return fire during retreat, shield accounting and repair orders. |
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
