# Atlas map performance

The final build averaged **60.5 to 67.5 frames per second** on the three 1,600 by 1,080 fields while seven units moved toward the exchange. Braided Reach, the smaller field, averaged **49.4 FPS**. All 28 selected units received paths. The clearest improvement was on Orchid Maze, where the renderer spent less than one 0.1 ms timer step on a typical scenery update.

## Final build

The [final browser run](Tools/atlas-metrics-final.json) used Chrome 158 in headless mode, Balanced quality, 1280 by 720 pixels at device scale 1, an AMD Ryzen 9 5900HX and AMD Radeon graphics through Direct3D 11 on Windows. The harness started with a fresh browser context, local game files and muted sound. The classic lobby became ready **14.54 seconds** after navigation. All four skirmishes used seed 3050, daylight and native terrain. Scale 7 measures 1,120 by 756 world units. Scale 10 measures 1,600 by 1,080.

| Field | Size | Generate ms | Setup ms | Ready s | Heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Braided Reach | 7 | 69.6 | 1242.4 | 6.623 | 892.9 |
| Glass Quarter | 10 | 44.4 | 1150.7 | 1.660 | 953.6 |
| Orchid Maze | 10 | 43.8 | 1063.7 | 1.556 | 1060.2 |
| The Long Meridian | 10 | 39.2 | 1015.6 | 1.471 | 1128.1 |

Generate includes validation. Setup includes replacing the previous terrain, painting the map, constructing the scene and initializing the simulation. Ready measures the entire interval from generation through the callback after all initial model roots appeared. Braided Reach ran first. Subsequent matches reused loaded assets in the same tab. The figures exclude time in the editor. Heap shows the largest of three JavaScript heap readings per field. Cached models and prior maps can affect the samples. They exclude GPU memory and do not establish a leak or a per-map allocation.

| Field | Home FPS | Moving FPS | Moving mean ms | Moving p50 / p95 ms | Overview updates/s | 3D refreshes / callbacks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Braided Reach | 53.5 | 49.4 | 20.2 | 18.7 / 29.9 | 123.4 | 2 / 30 |
| Glass Quarter | 60.7 | 60.9 | 16.4 | 14.4 / 26.7 | 120.0 | 2 / 30 |
| Orchid Maze | 66.9 | 60.5 | 16.5 | 15.6 / 28.9 | 110.7 | 2 / 30 |
| The Long Meridian | 65.0 | 67.5 | 14.8 | 13.4 / 22.4 | 127.1 | 2 / 30 |

Each view warmed up for eight animation callbacks. Home and Moving each cover 45 intervals with a stationary camera over the starting base. Moving begins after ordering the army out. Each full-scene callback advances the simulation and requests a render. FPS is 1,000 divided by the mean callback gap in milliseconds. Actual display refresh and physical input latency are outside this measurement.

Overview covers 30 intervals after zooming out. In Balanced mode the [render loop](RTS/game.js) refreshes stationary terrain at the first callback after approximately 125 ms. Markers continue to move between renders. A camera move forces a redraw, and High quality redraws every frame. These short samples cover 24 opening entities, with no sustained battle, camera pan or late-game stress load.

## Orders and terrain changes

Paired values give the median and 95th percentile in milliseconds. The simulation and world columns measure the movement window. Each group order is one synchronous call for seven selected units. One aircraft flew directly, leaving six ground route queries per field. In such a small sample the route p95 is the slowest query.

| Field | Simulation ms | World update ms | Group order ms | Ground route ms | Terrain change ms | Next callback ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Braided Reach | 0.4 / 0.7 | <0.1 / 0.1 | 11.1 | 0.9 / 4.3 | 0.5 / 0.7 | 14.2 / 21.2 |
| Glass Quarter | 0.3 / 0.5 | <0.1 / 0.1 | 8.3 | 1.2 / 1.6 | 0.5 / 0.8 | 14.2 / 25.1 |
| Orchid Maze | 0.3 / 0.5 | <0.1 / 0.1 | 2.5 | 0.4 / 0.7 | 0.4 / 0.8 | 13.0 / 23.7 |
| The Long Meridian | 0.2 / 0.4 | <0.1 / <0.1 | 1.4 | 0.1 / 0.5 | 0.4 / 0.8 | 13.8 / 26.6 |

Chrome's smallest observed timer increment was 0.1 ms. A duration of zero in the raw data appears here as **<0.1 ms**. The probe counted 45 world updates per movement sample, including on The Long Meridian, where every individual duration was below the timer's resolution.

The harness called the damage handler once per callback for 24 separate points near each base. Terrain change adds the handler time and the following world update, including ground mark geometry and prop updates. Next callback includes intervening simulation, scheduling and rendering work. All 96 marks persisted through their samples. The probe counted zero route queries in those short windows. Units stagger their checks, so this measurement excludes later replanning. The test left the underlying elevation grid intact.

## Comparison with the first integrated build

The [first browser run](Tools/atlas-metrics.json) used the same four map signatures, computer, graphics settings and camera positions. Its lobby became ready in 14.82 seconds. The original world update checked every destructible each time. The final [world renderer](RTS/atlas-world.js) tracks changed props and updates just their instance transforms. This reduces the cost of checking large stands of trees. Terrain damage still triggers a separate ground mark update.

| Field | First moving FPS | Final moving FPS | First world p50 ms | Final world p50 ms | First terrain change p95 ms | Final terrain change p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Braided Reach | 57.6 | 49.4 | 0.5 | <0.1 | 1.6 | 0.7 |
| Glass Quarter | 53.3 | 60.9 | 0.4 | <0.1 | 1.1 | 0.8 |
| Orchid Maze | 53.7 | 60.5 | 3.3 | <0.1 | 4.8 | 0.8 |
| The Long Meridian | 63.6 | 67.5 | 0.3 | <0.1 | 1.1 | 0.8 |

Braided Reach ran slower on the final pass despite the shorter scenery updates. The two passes include changes to terrain and relay art, and a brief CPU-only interface check overlapped the early part of the final run. One sample per field and build cannot isolate the effects of system load, caching or any single rendering change. Braided Reach merits a longer run with repeated cold starts.

## Longer simulation runs

The [balance lab](MAP_BALANCE_REPORT.md) ran 450 maps through generation and validation in Node.js 24.22.3. Map generation took 16.25 ms at the median and 29.84 ms at p95. The 9,648 opening route probes took 0.281 and 0.870 ms respectively, excluding clearance verification. The entire process peaked at 264.7 MiB of resident memory, including its accumulated results.

The [six-minute suite](Tools/atlas-lab.json) ran 72 scripted games, including 24 at scale 10. The largest fields used 101,061 simulation steps in 21.90 seconds and 16,533 ground routes in 2.56 seconds. Routing is part of the total. The median of the 24 mean step times was 0.214 ms and the p95 was 0.282 ms. The [twelve-minute replay](Tools/atlas-lab-720.json) used 174,397 steps in 33.75 seconds on the largest fields. All 28,963 route calls in those games returned a path. This is a replay of the same matchups. The lab includes controller decisions and measurement overhead, runs without graphics or networking and peaks at 39 entities.

## Classic map comparison

The [original and optimized measurements](Tools/atlas-metrics-classic.json) come from a separate paired run of the same fields as the [initial audit](MAP_SYSTEM_AUDIT.md). Each case built the Three.js geometry once per version with a stub canvas and garbage collection before the build. Times exclude painting, GPU upload and asset loading. Memory counts the unique backing buffers of geometry attributes, indices and instance data.

| Field | Scale | Seed | Original ms | Optimized ms | Original MiB | Optimized MiB | Memory saved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grass | 7 | 3050 | 3343.42 | 2649.07 | 187.10 | 104.91 | 43.9% |
| Desert | 7 | 3050 | 8868.14 | 3982.89 | 664.73 | 259.34 | 61.0% |
| Snow | 7 | 3050 | 4093.96 | 2290.03 | 281.92 | 117.94 | 58.2% |
| Grass | 4 | 0 | 1922.03 | 1150.89 | 105.52 | 68.74 | 34.9% |

All four signatures matched across versions. A fresh run reproduced the optimized memory counts and verified obstacles, relays, destructible order and placement, and terrain vertex positions against the original signatures. The signatures omit decorative geometry and rendered pixels. Build times vary with host load.

## Multiplayer traffic

The [two-client test](Tools/map-lan.cjs) ran a winter Braided Reach match on loopback at scale 10, seed 212064, with three relays, cycling light and seeded weather. Both sides issued movement orders. The test measured 176 synchronization exchanges per client over roughly ten seconds of match time.

| Client | Sent bytes/s | Received bytes/s |
| --- | ---: | ---: |
| Host player | 2,639 | 2,593 |
| Guest player | 2,627 | 2,579 |

These are JSON request and response bodies only. They exclude headers, initial map negotiation, assets and network transport overhead. Loopback excludes Wi-Fi conditions, packet loss and real cross-device delays. Continued synchronization carries commands and state checks. The full terrain recipe is exchanged during setup.

## Reproduction

Run from the Foundry folder. Browser probes require Chrome and Node.js with `playwright-core` available. The LAN probe also uses Python 3.9 or newer. Run one browser probe at a time. The game itself has no Playwright dependency.

```sh
node Tools/atlas-metrics.cjs browser-run.json
node Tools/atlas-metrics-table.cjs browser-run.json
node --expose-gc Tools/atlas-metrics-classic.cjs classic-run.json
node Tools/atlas-lab.cjs --suite --play --out lab-run.json
node Tools/atlas-lab.cjs --tournament --seconds 720 --out extended-run.json
node Tools/map-lan.cjs
```

The [browser probe](Tools/atlas-metrics.cjs) instruments an in-memory copy of the game script. It calls the generator and match startup directly, then uses the real simulation, camera, selection, lighting and renderer. An optional second argument specifies an existing screenshot folder. Overview captures include the HUD. Landscape captures hide the HUD and fog overlay for inspection. The [classic probe](Tools/atlas-metrics-classic.cjs) tests the installed version against archived field signatures. The original implementation is represented by recorded results.
