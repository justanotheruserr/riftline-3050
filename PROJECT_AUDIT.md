# Riftline 3050 | Discovery record
Captured on December 31, 2026 before the Operations work. This describes the inherited build. Use CHANGELOG and TEST_REPORT for subsequent changes.

## Running product and content
Opening Play.html directly runs a desktop WebGL 2 game. No compilation or external asset service is needed. index.html is a separate model viewer. The client uses ordinary JavaScript, Three.js r180 and GLTFLoader, HTML, CSS and Web Audio. Python provides the optional LAN relay and the Blender asset pipeline. The asset set includes 113 model entries (75 faction vehicles, 25 infantry and 13 buildings), corresponding editable scenes, GLBs and reference views. Faction IDs are US, RU, CN, JP and AX. Assets differ visually but shared class rules make all sides economically interchangeable.

| System | Working at intake | Gap or risk |
|---|---|---|
| Forces | Rifleman, rocketeer, sniper, assassin and engineer. Heavy and light tanks, artillery, rocket launcher, armed, interceptor, disruption, barrier and repair jeeps, APC, drone, helicopter, two jet roles and shielded dreadnought | 65 mobile units per side. Types use a common set of counters with no faction development |
| Structures | Command center, lab, depot, two defense towers, radar, orbital uplink, airstrip, barracks, two factory tiers, reactor and service bay. Construction animation and rally orders | Single-site placement. No layout library |
| Economy | HQ 9, depot 6 and each held relay 7 credits/s. Power deficit delays production and disables services. Airstrips have two slots. Queues pay upfront with partial cancellation refunds | No connectivity or alternate victory in skirmish |
| Technology | Heavy engineering, weapons, armor, composite, optics and regeneration in prerequisite branches | All eventually available, no exclusive commitment |
| Combat | Real-time sliced simulation. Class factors multiply base damage, with tech, defenses, shields and support affecting the result. Simultaneous queued attacks, splash, rearm, repair and orbital warnings | Easy AI dealt 73% damage and started with fewer credits in ordinary skirmish. Simultaneous headquarters destruction depended on array order |
| Intelligence | Local sight, minimap, powered radar, short AI memory, composition responses, timed build priorities and waves | Powered radar removed fog everywhere. AI knew the enemy HQ. No selectable personality |
| Navigation | Seeded, mirrored grass, desert and snowfields at 1120 by 756. Obstacle routing, collision separation, cruise, attack move, assist, hold and engineer auto-repair. Trees can fall, terrain detail is partly cosmetic | Repeated searches of whole lists. Group orders mostly square destinations |
| Modes | Skirmish, 15 missions across five stories, two-player LAN. Five relays, three on campaign fields | No timed territorial victory or match history |
| Interface | Orthographic field, 3D lobby, strategic zoom, minimap navigation, queue cards, segmented health, selection groups, range preview and fixed keys | Groups lost on reload. Single local slot, no robust malformed-save recovery. Limited postgame data |
| Presentation | PBR surfaces, instancing, animated foliage, 2048 shadows, multisample post effects, material scans, original effects bank and animated construction/combat | Fixed rendering budget. Loading roughly 241 MB of inline model payload and decoding assets costs time and memory |
| Networking | Python relays ordered commands to two local simulations at 20 Hz. Guest-facing view reverses the side mapping | No version or readiness handshake, checksum comparison or load grace. A loopback run timed out during startup. Not an authoritative public service |

## Evidence and constraints
Node v24.22.3 counter, ship, initiative and timing checks passed before edits. A tie harness reversed the winner by reversing the same units. The two-page browser room joined successfully but the clocks failed to start together. A repeat recorded about 12 seconds preparing terrain and a departure around the server timeout. This makes synchronization a release priority. Existing developer tests were separate working scripts, with no configured production CI.

Chrome 158 on AMD Radeon D3D11 at 1280 by 720, grass seed 3050, gave 39.81 FPS on base and 22.23 on overview. JS heap was about 1480 MiB at base. The 7-unit command took 1.8 ms synchronously. A synthetic headless test at 100, 500, 1000 and 2000 soldiers measured medians of 2.017, 30.596, 124.046 and 443.877 ms per step. These fixtures exceed the live cap and isolate simulation. See PERFORMANCE_REPORT for methods.

Keep localStorage campaign flags, old map scales, seed and destroyed scenery indices intact. Preserve the extracted folder structure for offline use. Three.js carries its vendor license. RTS/Terrain.md records Poly Haven CC0 material sources. Existing game-specific models, references, effects and audio are inherited project content. This inventory does not independently establish the provenance of every earlier asset. No external art or music is required for this release.

