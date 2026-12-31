# Riftline 3050 · 1.0.5 test record

Local checks on December 31, 2026

- All 25 simulation scripts passed, including Medic behavior, group jumps and saves during Warp Drive.
- Chrome verified the portal crossings, the blueprint before the ship emerges, the return of the shield and hull, the sound sequence and reduced motion.
- The command panel checks covered all 12 buildable structures, placement, keyboard dismissal, camera stability, production, queue selection and research. Layouts were checked from 720 × 470 to 1920 × 1080.
- Staged Chrome checks covered treating a wounded soldier and using the Medic scanner in Pilot mode. The audio checks covered 93 cases.
- Forest checks covered 12 vehicle crossings.
- Local Chrome clients stayed in sync in co-op through tick 400 and in versus through tick 300. Generated map sessions, the relay and hosted game checks, five Windows host checks and four desktop routing checks passed. These checks did not include a live match between remote internet players.

# Riftline 3050 · 1.0.4 test record

Local checks on December 31, 2026

- All 24 simulation scripts passed. The relay and hosted game checks, five Windows host checks and four desktop routing checks passed.
- The Chrome forest check covered 12 vehicle crossings across Grassland, Canopy and a simulated US and Japan co-op match. It checked manual steering, movement orders, offscreen enemies, fall direction, debris, saving during a fall and restarting on the same terrain. Infantry, aircraft, stationary vehicles and teleports left the trees standing.
- All 100 units and 13 buildings retained their model bounds. Construction clipping was checked on three buildings.
- Sixteen WebGL views rendered on Grassland, Desert, Tundra and Canopy. The zoom check switched classic forests to simpler geometry at strategic scale and restored full detail on return.
- Multiplayer checks used local and simulated connections. These checks do not measure performance on a physical GPU.

# Riftline 3050 · 1.0.3 test record

Local checks on December 31, 2026

- All 24 simulation scripts passed.
- Chrome entered Pilot with all 20 mobile classes. Mouse capture, zoom and return to the RTS view passed. The tank HUD also passed layout checks at 1024 × 690 and 800 × 540.
- An isolated WebGL check rendered all 75 cockpit variants with distinct geometry and all 25 faction variants of the five infantry models.
- The packaged Windows app passed six consecutive mouse capture and return cycles.
- The Python relay and hosted game checks passed, along with all five host launcher checks.

# Riftline 3050 · 1.0.2 test record

Local checks on December 31, 2026

- All 23 simulation scripts passed. The range checks covered base stats, optics, radar, both upgrades, loss of radar power, support radii and first contact against both towers. The [balance report](BALANCE_REPORT.md) gives the matchups and trial conditions.
- Chrome entered all 20 unit classes. The Pilot regression suite covered native capture, denied capture, mouse look with buttons held, zoom and fire in both orders, re-entry, cursor styles, targeting overlap and return to the map. The card test checked the repair jeep's separate firing and support radii.
- The Windows executable and a locally hosted game in Electron each passed six consecutive capture and release cycles. The checks read pointer lock and computed cursor state. They did not record the physical Windows cursor.
- The 1 vs 1 map check verified both clients through tick 200. In co-op, the Japanese guest piloted a tank, both clients matched through tick 300, and the guest took over after the US host left. A separate paired-order test checked that a teammate's orders skip the piloted unit. These runs used a local relay.

# Riftline 3050 · 1.0.1 test record

Local checks on December 31, 2026

- All 22 scripts in `node Tools/check.cjs` passed. They include 29 formation and 8 traction checks, 27 Pilot checks, 11 Citadel and Warp checks, and 4 intelligence checks. They also exercise damage, retaliation, visibility, unit information, campaign, timing, persistence and shared control.
- `Tools/first-person-browser.cjs` entered all 20 classes in Chrome. Checks included the Pilot button, keyboard toggle, pointer lock and fallback, movement direction, mouse look, zoom, fire, engineer repairs, hidden enemies, shields, loss of the controlled unit, pause and restoring the previous map camera. These were staged gameplay checks. The view uses shared role models and fixed flight heights.
- Browser fixtures exercised scouted building memory, unit cards, strike groups, shield descent and expiry, and the jump animation. `Tools/warp-browser.cjs` checked active hull materials, both gate positions, audio event order, cleanup and reduced motion.
- `node Tools/audio-check.cjs --roster` decoded all 86 audio entries and checked 91 examples across movement, combat, repairs, abilities and commands. The 48 kHz stereo stress mix peaked at 0.729 on a scale of 1, reached its 32-voice limit and released all voices on stop. A distant explosion was quieter, later and less bright than the nearby one.
- Two Chrome clients on a local relay ran US and Japan against China. The guest used first-person control of a Japanese tank, moved on both clients and returned to RTS view. State agreed through tick 300. Both sides queued units and the guest continued with both armies after the host player left. The 1 vs 1 map check confirmed matching terrain and synchronized state through tick 200. These checks did not measure public internet latency, test a live tunnel or change firewall rules.

- The portable Windows build passed the ZIP integrity check and launched with all 113 models and the audio, Pilot and Warp modules. It opened the local multiplayer lobby in an isolated window, returned to the desktop menu and started an offline match. Local host, relay, origin handling and desktop routing checks passed.

# Riftline 3050 · 1.0.0 test record

Testing took place on December 31, 2026. All game and network checks were local. The original baseline is in [PROJECT_AUDIT.md](PROJECT_AUDIT.md). Results below describe the revised build, with targeted checks repeated after independent review.

## Simulation

Run `node Tools/check.cjs` from the extracted game directory. The suite uses the same game scripts as the browser and the bundled Three.js core for map generation.

### Windows, co-op and movement

- All 18 scripts in the main simulation suite passed. Eight driving cases checked turning, braking, drive direction, stop, fire while stationary and saved motion. Four allied cases checked starting positions on 15 maps, traits, paired production, order ownership and research.
- Two local Chrome clients in `node Tools/coop-check.cjs --handoff` controlled US and Japanese forces against the China AI, synchronized through tick 300, used independent queues and verified a pending rally order after the host player left. The relay process stayed online. In a separate test, 1 vs 1 remained synchronized through tick 200.
- The host manager passed local start, port conflict, health and shutdown checks. The connector used simulated tunnel output. The firewall helper was checked without adding a rule. These checks did not open a public tunnel, alter the Windows firewall or deploy to a cloud account.
- The deployment configuration passed Compose validation and the web service passed a loopback test with an HTTPS origin. The Docker engine was offline, so the container image was not started.
- A packaged Windows x64 Electron build opened the offline lobby, loaded the network lobby in a separate window, and returned to start a skirmish. All 113 embedded models matched their GLB files byte for byte.

### Air, relay and progression update

- All twelve simulation scripts passed in the progression run. The seven new cases cover each aircraft class over 45 seconds without an airstrip, contested relay income, promotion thresholds, XP attribution, support and recovery of both research histories.
- The current LAN protocol passed the controlled-clock relay test. Two local Chrome clients agreed through tick 200 in the Delta map exercise. This compared launch, map data and movement orders. The separate simulation fixture checks research and promotions.

### Terrain and formation update

- All 15 cases in `Tools/formation-check.cjs` passed. They cover group pace, role ordering, movement around Delta terrain, save continuity, detaching a unit, moving and retreating under fire, target compatibility and Passive.
- `node --expose-gc Tools/atlas-metrics-classic.cjs` matched all four original map signatures for terrain heights, obstacle data, destructibles and sites. These signatures do not compare material colors or pixels.
- `node Tools/optics-check.cjs` uses Chrome and playwright-core with WebGL 2. It compares a clean image to one with four bad samples. Both distances in Balanced and High matched exactly, including a bright reference patch. The user's exact artifact did not appear spontaneously on this GPU.
- A local Grassland match at seed 3050 carried a seven-unit group across a stream with the route visible and a live wake. `Tools/atlas-qa.cjs` passed the editor, winter, weather, movement, overlay, restart, resume, campaign and lobby checks.

| Check | Observed result |
|---|---|
| counter-check | 486 / 486 expected counters across 27 compositions, three distances, two insertion orders and three time steps. Mirror duels, defense range, focus and assassin states passed. |
| ship-test | Verified costs, cancellation, production beyond two aircraft on one strip, airborne rally, shield recovery and orders after airstrip loss and save. |
| initiative | Repair response, focus, holding position, nearby assistance, relay retention and direct override passed. |
| timing | A delayed orbital effect resolved exactly once before and after restoring. |
| tie | Both HQs destroyed together gave a draw with either unit order. |
| features | All nine AI starts had distinct wave deadlines. Ledger totals reconciled. Covered faction traits, doctrine exclusions and requirements, contact decay and a timed majority win. Losing the majority at 89 s reset its clock. Each climate reduced sight at the scheduled front and restored consistently through clear weather. Destroying a supply connection reduced queue speed to 55%. Rebuilding restored full speed. |
| orders | Two groups waited for the delay and relay, retained state across load and accepted edits, immediate launch and individual override. An overlapping layout and one without funds placed nothing. Two valid buildings cost 725 in total. |
| campaign | At live scale 7 and seed 3050, all 15 Normal missions matched their saved branches after 23 s of initial play followed by up to 92 s more. The test compares the serialized states, including history. |
| review | A destroyed group no longer removes the surviving plan on load. The previous attacker stops in the same place. Passive pursuit, separate group goals and recovery of a legacy docked flight order passed. |
| history | Verified production timing, training, tech, capture, fight and HQ event data, restore and older-save fallback. Feeding 4,900 seconds to the recorder with 350 extra buildings retained 205 frames in 302,255 serialized ASCII characters. This isolated stress case measures recording, not frame rate. |

[Balance lab](BALANCE_REPORT.md) compares 90 trials before and after the health revision. Mean duration in the 84 completed fights rose from 7.58 to 9.20 seconds. The other six pairs of armies reached the time limit in both versions. The 45 mirrored scenarios agreed across insertion orders. The support revision reproduced all 90 results. For the simulation, memory and rendering benchmarks, see [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

### Tactics and unit support

- Six cover cases, eight targeting cases and five durability checks passed. Eight additional support scenarios exercised incoming fire, competing threats, shield spending, allied protection, order handling and saved cooldowns.
- A staged Chrome match put a light tank between two incoming shots, an interceptor and a shield projector. The first shot stopped short. The second spent 34.3 points from the tank's 75-point barrier. The field appeared around the tank and the selection panel showed the generator's active time and interceptor recharge.
- Rally tests matched 14 deployments to the predicted exit points. A blocked exit caused the preview to move. Battlefield and minimap clicks, a shared rally, off-screen arrows and the return to unit commands were checked in Chrome.

## Play and presentation

- A stress test sent 540 sound events and stayed within the 24-voice limit. An offline render of the game audio graph placed a near explosion on the left and a distant explosion on the right. The distant sound arrived later and quieter with reduced treble. These measurements concern the game mix, independent of physical speakers.

- Both the core runner and a separate integrated run using `node Tools/playthrough.cjs` won all 15 missions on Normal at scale 7 and seed 3050. The included runner loads the packaged map, navigation, campaign, strategy, operations, history and simulation scripts. It can inspect unit positions directly. These are scripted objective checks on one layout, with neither human input nor rendered combat.
- Local Chrome tests opened Play.html, launched skirmish and campaign, set rules and graphics, exercised the formation and stance controls, assigned waypoints, edited and launched a plan, cancelled a plan and overrode an individual order. A named depot blueprint deployed before and after reload. Group membership and a pending plan returned. The controls were checked with increased UI scale and malformed local save data.
- A staged match ending in Chrome populated the review, including battles and a lead change. Playback, seeking, all five tabs, end-event ordering, keyboard dismissal, guest perspective and the narrow review dialog passed. A staged scenario supplied the match review screenshot.
- Independent inspection identified stale selections, casualty-tick restores, a passive unit continuing pursuit, an aircraft leaving after recall, formation reassignment merging destinations and a LAN target leaving sight ahead of execution. Corrections went through targeted Node checks, Chrome selection checks and a new two-client run. Tests exercise a sample of ordinary inputs. No claim of exhaustive compatibility or verified public competitive integrity is made.

## Local network

`python -B Tools/relay.py` passed the clock-controlled load, retry deduplication, host rule transfer, matching reports and deliberate disagreement scenarios. `python -B Tools/browser.py` started a temporary loopback server with two Chrome contexts. The test explicitly chooses 1 vs 1 because the lobby defaults to co-op. The clients joined the same seeded desert, Alien versus Japan, with control victory, supply links and weather. Both sides received formation, stance, movement and training orders. The clients verified agreement through tick 200. Host departure awarded the guest victory. Returning to Normal solo worked without reported console, page or server errors. This covers same-machine play. It does not measure cross-device latency, browser engine differences or prolonged network loss.

## Release scope

The release check matched all 113 embedded models byte-for-byte to their GLBs. It also checked model IDs against the Blender files and reference sheets, sheet dimensions, shading attributes, aircraft anchors and six dreadnought banks. Both HTML entry pages and the local Markdown references resolved. [Feature status](FEATURE_MATRIX.md) records acceptance criteria. [Known issues](KNOWN_ISSUES.md) describes coverage limits. The game runs offline without installing test packages. The optional browser scripts need Chrome and Playwright Core as described in the balance guide.

