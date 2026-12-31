# Operations | Ownership and integration

The director grouped disciplines into three concurrent tracks. Each track audited first and used separate scratch fixtures. Only the integration lead changes a file after its owner hands it back. No separate engine or asset pipeline is needed.

| Track | Owned surfaces during implementation | Input and deliverable | Acceptance gate |
|---|---|---|---|
| Director and technical architect | Release contracts, integration, docs and local package | Discovery evidence, feature ranking, dependency order and decision record | A playable release with a clear distinction between measured results, experiments and remaining work |
| Systems | RTS/sim.js, strategy.js, routes.js | Gameplay, combat, spatial queries, faction design, economy, AI and world effects. Uses existing map coordinates and exposes rule state to both clients | Equal core rules in skirmish, order-independent double loss, distinct strategy choices, repeatable benchmarks, serializable state |
| Network and orders | LAN.py, Multiplayer.md, RTS/net.js, net.css, operations.js | Shared command interpreter, formation and stance handling, queued group plans and layout validation, transport, game input checks and sync diagnostics | Both peers start on one world. Identical commands have identical results. One instruction can override a planned group member. Invalid layouts do not charge |
| Interface and presentation | Play.html, RTS/game.js, game.css, command-ui.js, command-ui.css, optics.js, audio.js | Local and remote simulation interfaces, HUD, rules, planning, previews, save continuity, tiered rendering and original audio feedback | Existing shortcuts and immediate control work. New choices visible at desktop size. Browser launch, input and frame timing compared to baseline |
| Analytics and balance | RTS/history.js, review.js, review.css and Tools | Sample the simulation through a read-only interface, compare combat scenarios and expose a retrospective without leaking live information | Recorded state survives save, history reaches the result screen, reproducible cost and outcome comparisons |
| Field guide and performance report | README, design, feature matrix, architecture and performance notes, Tools/frames.cjs and measurement archive | Compare shipped behavior with player-facing instructions and preserve test methodology | Reproducible browser sample, matching evidence files and working links |
| Independent critical review | Read-only integrated build, scratch diagnostics | Look for gameplay errors, regressions, render costs, ordering problems, incomplete contracts and missing evidence | Report concrete findings to director for correction and targeted retest |

## Review and release ownership

The initial owners handed their files back before the refinement pass. The independent reviewer supplied failing scenarios. Refinement handled the Orders panel, manual overrides, casualty saves, LAN visibility and intra-tick fairness. Release QA took ownership of the portable regression fixtures, repeated LAN and scripted campaign checks and reported the results to the director. The director expanded coverage to include supply recovery, interrupted majority timers and the three climates, documented the release and checked the package.

## Handoff agreements

- Simulation owns seconds, positive IDs, world XZ coordinates, costs and legal player actions. Its fourth argument carries faction IDs in server order, environment, personality, logistics, weather and victory settings. A draw uses winner -1. Null means play continues.
- The planner works on unit IDs and explicit points. No local selection object enters shared state. Operations advances before unit actions. A plan edits by ID. A blueprint stores relative coordinates and deploys from one anchor. Both client views use the same simulation checks.
- Rendering and audio must not drive simulation outcomes. History samples completed ticks and only becomes a two-sided visualization after a result. The guest sees the correct local perspective. State relevant to future gameplay belongs in snapshots.
- Game integration uses classic scripts so the installed folder can run via a local file. Shared scripts load before the client initializes a match. Iteration and tests use local developer tools, without introducing runtime dependencies.

