# Riftline 3050 · Map audit before Atlas

## Discovery

The playable product is an offline HTML and JavaScript desktop RTS, with Three.js r180 rendering, optional Python command relay, and Blender and GLB assets. The existing maps are JavaScript procedures in RTS/maps.js, not individual assets, tile files or imported heightmaps. A campaign chapter chooses its theme and objectives. The lobby has three seeded skirmish themes and no map editor, export format or seed field.

World positions are XZ with Y up. The original field is 160 by 108 times a scale. New Operations games use scale 7 (1,120 by 756), and older saves support scales 1, 2 and 4. West HQ is at (-58, 21) times scale and east at its opposite. A 40:27 minimap and iterative unprojection map terrain back to commands. There are two players, wired through economy, missions, AI, UI and relay. Adding players would require changes beyond map design.

| Area | Inherited capabilities and limits |
|---|---|
| Height | A sampled, slope-limited plane up to 416 by 300 segments, triangular interpolation and flat founding areas. Elevation informs drawing and model tilt, with no strategic high ground. |
| Ground rendering | Procedural canvas color, scanned materials, instanced vegetation, nearby grass, authored crags and shadows. Desert water is mainly an oasis with a circular blocker. No crossing network or marine class. |
| Navigation | Circular scenery and building blockers, direct visibility of path segments, cached A* grid with finer retry, per-unit clearance and separation. No navmesh. The simulation indexes blockers by cells and invalidates them on structure changes. Terrain surface does not affect travel cost. |
| Economy | Headquarters and depot income at home, three campaign or five skirmish relay sites. Seeded relays lie on the bisector between bases. No specialized neutral services. Sites are cleared of clutter. |
| Construction | Requires resources, power, eligible research and a completed friendly structure within build distance. Circle checks exclude scenery, structures, relays and ground units. No slope, ground category or river check. |
| Weather and fog | Optional scheduled front, preview and theme-specific movement and sight penalties. Local sight, radar and recent contacts with marked HQs. No day cycle or geographic visibility modifiers. |
| Evolution | Trees fall, saved by prop index. Construction changes paths. No persistent road or surface damage. Effects are rendered separately from gameplay. |
| AI and online | AI responds to current threats, known contacts and relay ownership. It cannot distinguish the strategic cost of roads and crossings. The host chooses one of three themes. LAN derives a seed from the room code, synchronizes commands at 20 Hz and compares state summaries. No user map exchange. |
| Compatibility | Cache identity uses theme, seed, scale and site mode. An edited map requires an additional identity. Old saves rely on map dimensions, site ordering and stable prop IDs. |

## Baseline measurements

Node 24.22.3 on an AMD Ryzen 9 5900HX, seed 3050. Geometry timing uses the packaged Three core, a stubbed canvas, one build per case, explicit collection and deduplicated attribute buffers. It excludes pixel painting, GPU upload, near cover and material scans. The routing fixture made 200 warm queries per large theme including detours, with existing scenery and starting buildings. For each side it tested an infantry and a vehicle start against each objective. Build checks used the orbital building footprint on a 2-unit grid extending 28 units around each HQ.

| Original field | Build ms | Geometry MiB | Circles | Route p95 ms | Direct relay routes | Legal build samples west/east |
|---|---:|---:|---:|---:|---:|---:|
| Grass | 3,405 | 187.10 | 122 | 4.23 | 20/20 | 536/536 |
| Desert | 8,841 | 664.73 | 496 | 8.68 | 20/20 | 536/536 |
| Snow | 4,855 | 281.92 | 184 | 4.61 | 20/20 | 536/536 |

No tested opening route failed. All 60 were direct. Repeated approach clearing prevents most geographic choices on opening moves. Recursive crag subdivision contributed heavily to desert memory. Additional grass builds at scales 4, 2 and 1 with legacy seed 0 took 1725, 689 and 358 ms. The [Operations browser sample](PERFORMANCE_REPORT.md) gives device and launch context separately.

## Implementation sequence

1. Keep classic maps and saves. Fix expensive geometry and validate actual movement before adding bigger fields.
2. Establish a deterministic geographic model shared by routing, validation, editor, UI and rendering. Protect build zones and access to relays. Measure travel time as well as symmetry.
3. Give the twelve new layouts distinct routes, cover, crossing types and neutral services. Introduce movement, placement, elevation and sight rules.
4. Add changing conditions, geographic AI decisions, editable local maps, tactical overlays and reproducible LAN presets. Keep competition and free editing separate.
5. Exercise multiple seeds and sizes, both starts, original campaigns and the real browser. Compare measurements, repair issues and publish only the supported modes.

