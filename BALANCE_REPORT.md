# Foundry balance lab

The measured outcomes below predate unit XP and persistent flight. Run the current simulation for comparisons involving promotion or long air engagements.

At equal cost, two I1 plus two I2 beat the 05A and 02 pair in all six trials. The winning group kept 10.62% of its starting value at distance 10, 65.45% at distance 22 and 53.19% at distance 40. Both insertion orders gave the same results.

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

Node v24.22.3 ran 90 trials with the default examples. All 45 pairs agreed on outcome, duration, damage and remaining value. The previous build had 10 pairs with different remaining values. At distance 10 the equal-cost example previously kept 36.61% with the left side inserted first and 10.62% with the right side first.

The simulation now chooses targets before applying reactions to the current volley and calculates movement speeds before moving any unit. All 90 outcomes stayed the same after these changes. Keep both orders when checking other matchups, distances or step sizes.

These rows show distance 22 with the left side inserted first. The outcome column covers all six runs for that matchup.

| Left | Right | Credits | Damage dealt | Remaining value | Seconds | Left result |
|---|---|---:|---:|---:|---:|---|
| `I1*2,I2*2` | `05A,02` | 550 / 550 | 446 / 150 | 65.45% / 0% | 6.70 | 6 wins |
| `I2*3` | `01` | 540 / 580 | 550 / 180.64 | 15.19% / 0% | 9.05 | 6 wins |
| `01` | `I1*6` | 580 / 570 | 450 / 255.20 | 53.60% / 0% | 20.95 | 6 wins |
| `01,I5` | `02*2` | 740 / 650 | 566 / 415 | 32.49% / 0% | 13.45 | 6 wins |
| `11` | `09` | 1950 / 575 | 249 / 510.86 | 81.43% / 0% | 5.60 | 6 wins |
| `11` | `09*2` | 1950 / 1150 | 317.52 / 1260 | 0% / 36.24% | 6.85 | 6 losses |
| `11` | `01*3` | 1950 / 1740 | 1246.88 / 0 | 100% / 24.43% | 36.00 | 6 timeouts |

The lab seeds mobile units through the public snapshot API on a flat, empty classic field. Both groups advance toward opposite goals in 50 ms steps. Aircraft start in flight with no airstrips. Current runs include automatic promotions. The lab excludes research, faction bonuses, base costs, production delays and player interventions. For example, the last row timed out even though the left side took zero damage. Use these results to compare specific interactions. They cannot establish faction win rates.

## Repeat the checks

| Command | Coverage |
|---|---|
| `node Tools/check.cjs` | Run the simulation scripts in fresh processes, stopping on the first failure. |
| `node Tools/counter-check.cjs` | Check 27 expected results at gaps 10, 22 and 40, two orders and three step sizes. All 486 passed. Also checks mirror duels, two towers and movement states. |
| `node Tools/ship-test.cjs` | Air production, refunds, rally points, shields, save recovery and continued flight after airstrip loss. |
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
