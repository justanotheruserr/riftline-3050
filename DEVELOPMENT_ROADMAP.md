# Operations release decisions

Goal: reward preparing an operation and choosing when to commit. Leave immediate commands available. Scope is limited by local desktop memory, two-peer lockstep and the need to preserve saves. Discovery results are in PROJECT_AUDIT.

## Ranking before implementation

Scores are design judgments, not measurements. Each dimension runs from 1 to 5. G gameplay, S depth, A accessibility, O originality and M multiplayer fit are benefits. C implementation cost, R technical risk, P runtime cost, K maintenance and D dependency complexity are penalties. Rank within each priority by 2G + 2S + A + O + M minus C + R + P + K + D, with all five costs subtracted. Safety of existing games and prerequisite order override ties.

| Priority and candidate | G | S | A | O | M | C | R | P | K | D | Net |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P0 Fair results, load and save recovery |5|3|5|1|5|2|2|1|1|1|20|
| P0 Neighbor index |5|2|4|1|5|3|3|1|2|2|13|
| P0 LAN startup and parity |5|2|5|1|5|3|3|1|3|2|13|
| P1 Formation, stance and group persistence |5|4|5|3|5|3|2|1|2|2|21|
| P1 AI, intel and faction economies |5|5|3|4|5|4|3|2|3|3|17|
| P1 Scalable rendering |5|1|5|1|5|2|2|1|2|1|15|
| P2 Reusable base blueprints |4|3|5|3|5|3|2|1|2|2|17|
| P2 Doctrine and territory |5|5|3|4|5|3|3|1|3|3|19|
| P2 Synchronized operations |5|5|4|5|5|4|4|2|3|4|17|
| P2 Match review and combat lab |4|4|5|4|4|4|2|2|3|2|16|
| P3 Forecast and optional logistics |4|4|3|4|4|3|3|2|3|3|13|
| P3 Branching campaign and persistent pilots |3|4|2|4|1|5|4|2|5|4|1|
| P4 Public ranking and spectators |3|2|3|2|2|5|5|4|5|5|-7|
| P4 Terrain deformation and bridge routing |3|4|2|4|2|5|5|5|5|5|-3|

## Delivery gates

1. Reproduce defects, record base and overview frames and stress costs. Preserve the previous downloadable build.
2. Stabilize results, command ordering, loading and local persistence. Keep normal roster limits until renderer and network headroom are proven.
3. Use the existing simulation boundary. Add information and economy choices first, then make them actionable through shared commands and an optional rules panel. Keep campaigns on their scripted victory conditions.
4. Integrate the planner, layouts, doctrine choices, cheaper graphics modes and telemetry. Check saved and network games. Run the same benchmark fixtures. Require an independent review and repeat checks affected by fixes before packaging.
5. Next investigate campaign continuity with isolated profile data and full command replay with versioned map inputs. Public competitive services need a separate authoritative architecture. Terrain deformation needs path invalidation and save migration. Neither is a dependency of the offline game.

See FEATURE_MATRIX for actual delivery and TEST_REPORT for observed coverage. No target FPS claim follows from these priorities.

