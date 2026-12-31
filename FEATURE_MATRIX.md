# Riftline 3050 · Feature matrix

**Existing** marks inherited functionality. **Updated** and **New** describe this release. **Experimental** identifies optional rules or development workloads with limited play evidence. **Verified** applies only to the named observation. **Implemented** identifies behavior present in the code without a separate result claimed here. The acceptance column defines what to check on future changes.

See the [test report](TEST_REPORT.md) for execution details, the [performance report](PERFORMANCE_REPORT.md) for measurements, the [balance lab](BALANCE_REPORT.md) for fixtures and the [roadmap](DEVELOPMENT_ROADMAP.md) for priorities.

## Playable features

| Area | Change | Acceptance check | Evidence and limits |
|---|---|---|---|
| Offline game | Existing | Launch Play.html from a local folder, select a map and enter a match | Verified in Chrome. Desktop WebGL 2 is required. |
| Gallery and assets | Existing | Resolve 75 faction vehicle IDs, 30 infantry and 13 shared structures against the catalog | Verified embedded model bytes, matching asset IDs, aircraft attachment points and reference dimensions. The runtime articulates wheels or treads on 16 ground models. |
| Field and navigation | Updated | Check three distinct five-site patterns, three-site campaigns and saved layout compatibility. | Opposing outer sites share corresponding distances from each HQ. Terrain and player actions can alter travel times. |
| Combat roles | Updated | Compare 27 expected counters over three gaps, two insertion orders and three step sizes | Verified for 486 of 486 combinations. These are isolated interactions. |
| Aircraft and support | Updated | Run sustained flights without an airstrip. Confirm capture, contest, production beyond two aircraft, rally and save continuity. | Verified in the ship and progression fixtures. The ordinary roster and production queues still apply. |
| Promotions | New | Award combat, support and capture XP. Restore rank from XP, including the 500 XP ceiling. | Verified in the progression fixture. Promotions belong to a single match. |
| Research | Updated | Unlock all 15 projects in three columns. Preserve both players’ completed projects and timelines on load. | The progression fixture covers all 30 completions, including Warp Drive, Deep Scan and Citadel Lattice. |
| Unit cards | New | Show live health, shields, strengths and weaknesses for all 21 mobile classes and 13 buildings. Hide enemy tech and live stats in fog. | The unit-info fixture checks five rosters, promotion bonuses, shared upgrades and sight limits. |
| War assets | New | Aim on the field or minimap. Check dome deployment and damage, orbital evacuation and a group jump near the map edge. | Citadel, durability and timing fixtures cover combat, save continuity, and guest commands through a simulated relay. |
| Simultaneous results | Updated | Reverse entity order in the mutual HQ loss scenario. Both outcomes must be draws. | Verified by the tie fixture for both orders. |
| Economy and queues | Updated | Reconcile initial funds plus earned minus net spent with the balance, including cancellation refunds | Verified in the ledger scenarios. Starting campaign grants belong to opening funds. |
| Faction traits | New | Apply all five sets of advantages and penalties in skirmish and LAN. Keep campaign statistics on classic rules. | Implemented. The feature fixture samples each faction. Faction win rates remain unmeasured. |
| AI profiles | New | Expose nine strategies independently of difficulty. Compare initial wave timers, training and spending under equal starting funds. | Implemented. Distinct priorities and timing do not establish equal difficulty. |
| Intelligence | Updated | Keep HQ locations public. Expire mobile markers after 12 seconds and retain the last observed building state until the site is scouted again. | Deep Scan extends powered radar sight by 30%. The unit-info fixture checks that even an enemy HQ needs direct sight for live health. |
| Doctrine | New | Require a lab, 380 credits and one stage one choice. Require completed research for the 680-credit second choice. Reject competing selections. | Implemented. Two permanent choices per match, disabled during campaign. |
| Control victory | New | Award victory at 90 continuous seconds with at least three of five sites uncontested. Reset the clock when the majority breaks. | Implemented. HQ loss remains decisive. Check the countdown independently of postgame total time. |
| Campaign | Updated | Reach each of 15 mission victories and compare resumed play with uninterrupted simulation on all 15 | Verified in simulation. The campaign restore fixture checks continuity over a bounded interval. These checks do not rate mission difficulty. |
| Selection and controls | Updated | Assign groups with Shift or Ctrl plus 1–9, tap to recall, double-tap to center and filter by class or condition. | Implemented. Chrome verified control group persistence on resume. |
| First-person control | New | Select one mobile unit, press V to pilot, move, aim, fire, repair or heal, then press Esc to return to the map. | Simulation checks cover all 21 classes, steering, visibility, cooldowns, support and co-op ownership. The guest test covers a quick trigger tap in both multiplayer modes. |
| Formation and stance | Updated | Keep mixed groups together through turns. Check pace on short and long routes. Return fire during movement and respect direct orders. | The targeting tests cover a short approach by idle units, lost sight, retreats, hold orders and passive stance. |
| Operations planner | New | Start two groups only after delay and ownership conditions. Override one member, replace a route and cancel a plan. Limit each team to eight plans. | Verified for pending plan persistence in Chrome. The orders fixture covers trigger and override behavior. |
| Blueprints | New | Copy a cluster of 1 to 12 buildings, rotate it, save it and deploy it. Reject overlap or insufficient total funds without charging. | Verified for browser library persistence. The orders fixture covers a valid placement and rejected layouts. |
| Save and resume | Updated | Restore current map, camera, surviving groups, production, issued plans and history. Reject unsupported state versions. | Verified in Chrome for launch, save and reload with groups and pending plans. A single local slot is available. |
| Presentation | Updated | Switch between three graphics levels, three interface sizes, reduced motion, alternate palette and separate audio levels | Implemented. The performance report gives the measured graphics configurations. No blanket frame rate guarantee. |
| Two-player co-op | New | Pick different factions, train independently and control either army. | Both seats remained synchronized through tick 300. Solo takeover retained the final rally order. |
| 1 vs 1 | Updated | Hold both clients at tick zero until ready. Verify common state after movement, production, formation and stance changes. | Protocol 10 requires the same preview build on both clients and the host. Published v1.0.5 clients cannot join. Tests cover relay validation and guest command mapping. Physical network latency and cross-browser sessions need separate coverage. |
| Match review | New | Seek and play the sampled map, change metric and open Key moments, Economy, Production, Effectiveness and Technology | Verified in Chrome for playback and all five tabs. Samples thin out after 241 frames and may omit markers above 288. |
| Development checks | Updated | Run the simulation scripts through `node Tools/check.cjs`. Run the relay and browser checks separately. | Verified. The test report records scope and outcomes. |

## Experimental options and workloads

| Scope | Acceptance check | Current boundary |
|---|---|---|
| Optional weather fronts | Enter a front at 90 seconds, return to clear conditions at 120 and resume consistently from mid-front | Available in skirmish and LAN. The feature fixture verified reduced sight and a mid-front restore through clear weather on all three maps. Comparative balance across all three climates remains open. |
| Optional supply links | Break a completed chain and observe 55% queue speed. Restore the connection and check normal throughput. | Available in skirmish and LAN. Verified queue slowdown and full speed after rebuilding. No individual deliveries are simulated. |
| Large army benchmark | Record simulation and order timings at 100, 500, 1,000 and 2,000 units with the same fixture | Synthetic simulation workload. Interactive play keeps its 65-unit training limit per side. Rendering and networking require separate measurements. |
| Combat comparisons | Repeat matchups at varied gaps and reverse insertion order. Report remaining value, timeouts and losses. | Developer tool. Flat terrain, no economy and classic class rules limit conclusions about full matches. |

## Future work

**Deferred** items are outside this release. **Blocked** items require a capability the current architecture lacks. The proposed checks below are entry criteria for future work.

| Feature | State | Requirement before release |
|---|---|---|
| Dynamic campaign | Deferred | Persist a campaign world across missions and reproduce the next mission from a saved strategic state. |
| Branching story and veteran legacy | Deferred | Carry an explicit decision or surviving unit across two branches and restore each independently of standalone mission saves. |
| Full command replay and export | Deferred | Record versioned seed, rules, ticks and ordered inputs. Resimulate to the same checkpoints and final result. |
| Terrain deformation and bridge routing | Blocked on mutable navigation and persistence | Invalidate affected paths on both peers, restore changed terrain and reproduce the same traversability after reload. Felled trees currently preserve a visual change. |
| Larger playable armies | Deferred | Demonstrate acceptable end-to-end simulation, rendering and LAN costs at the proposed cap before raising it. |
| Public ranked play | Blocked on authoritative match hosting | Validate outcomes independently of both players and define identity, ranking and dispute handling. The trusted LAN relay has no public ladder. |
| Live spectators and late joins | Blocked on state transfer and information policy | Rebuild the current tick for a third client, enforce its view and establish parity without delaying the players. |
| Teams, cooperative play and larger rooms | Deferred | Generalize two-seat ownership, objectives, economy and review. Verify results and local perspectives for additional seats. |
| Map editor and user content packs | Deferred | Version and validate imported terrain, spawn points, relay reachability and compatible asset identifiers. |
