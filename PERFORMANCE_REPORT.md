# Riftline 3050 performance

Home view averaged **39.81 frames/s before the changes, 63.16 in the integrated build and 48.47 on a fresh verification run**. Both later runs used Balanced graphics. At 2,000 soldiers the simulation alone took **15.883 ms** per median step, down from 443.877 ms. Its 68.307 ms p95 still exceeded the 50 ms simulation interval. These two tests cover different workloads. A rendered 2,000-soldier match remains unmeasured.

## Browser frame times

Each row covers one stationary camera after eight warmup callbacks. Home has 45 measured intervals and overview has 30. Times are gaps between animation callbacks, including browser scheduling. Rates equal 1,000 divided by the mean gap in milliseconds. Home requests a full scene every frame. The overview rate measures updates to live markers.

| View and run | Mean ms | Median ms | p95 ms | Callbacks/s | JS heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home, original | 25.12 | 26.2 | 34.0 | 39.81 | 1,479.95 |
| Home, first Balanced | 17.79 | 17.8 | 21.8 | 56.20 | 1,245.89 |
| Home, integrated | 15.83 | 14.8 | 24.2 | 63.16 | 1,253.64 |
| Home, verification | 20.63 | 20.5 | 25.5 | 48.47 | 1,245.05 |
| Overview, original | 44.98 | 43.8 | 57.5 | 22.23 | 1,470.53 |
| Overview, first Balanced | 49.60 | 49.8 | 59.4 | 20.16 | 1,222.67 |
| Overview, integrated | 11.34 | 6.7 | 42.6 | 88.16 | 1,225.84 |
| Overview, verification | 11.39 | 6.9 | 40.8 | 87.77 | 1,215.37 |

The first Balanced pass actually slowed overview. In the integrated build, [the draw loop](RTS/game.js) switches to markers below two pixels per world unit on Balanced and Performance. It reuses the stationary terrain until the first callback at or after 125 ms, refreshing sooner on camera, size or quality changes. The simulation and markers continue each callback. **88.16 updates/s therefore includes callbacks that skip 3D rendering.** High keeps drawing the detailed scene. A moving camera can cost more.

Balanced uses a 1,536-pixel shadow map and caps pixel ratio at 1.15. The original default and Balanced differ in quality, so the comparison includes that tradeoff. The client also decodes embedded models with native typed arrays when available. These runs cannot isolate each change's contribution. Browser heap samples exclude GPU allocations and most browser process memory. The main renderer tracked 323 geometries at home and 931 in the final overview, with 102 textures in both views.

## Startup and input

| Run | Launch enabled, s | Click to models ready, s | Units given goals | Dispatch ms | Next callback ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 14.544 | 6.801 | 7/7 | 1.8 | 23.7 |
| First Balanced | 14.254 | 5.131 | 7/7 | 2.4 | 24.1 |
| Integrated | 14.839 | 4.920 | 7/7 | 1.8 | 22.2 |
| Verification | 17.909 | 7.226 | 7/7 | 3.5 | 29.1 |

Launch timing starts at local page navigation and ends when the harness sees an enabled button. The second interval ends one callback after all initial model roots appear. The input probe selects the army, then dispatches one synthetic right click at (820, 450). Both input timings start immediately before event creation. The second includes dispatch. All four runs assigned goals without a script error. Startup and input results varied enough that a consistent improvement is unproven. The probe excludes physical input, display latency and LAN transit.

## Simulation stress test

The [simulation harness](Tools/bench.cjs) places equal teams on a flat 1,120 by 756 field with five relays, 100 distant obstacles and ten buildings. A snapshot supplies the requested soldier count, bypassing normal production limits. Each side gets one warmup order and three measured group orders toward the opposite side. Each row uses six pooled team order samples and 30 measured steps of 50 ms simulated time after six warmup steps. The harness checks that units move and fire. Rendering, AI and networking are excluded.

| Soldiers total | Run | Median step ms | p95 step ms | Median order ms per team | Heap MiB | Resident MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 100 | Original | 2.017 | 3.493 | 0.524 | 7.086 | 51.570 |
| 100 | Intermediate | 1.415 | 3.310 | 0.361 | 7.074 | 47.008 |
| 100 | Latest | 0.812 | 1.594 | 0.183 | 7.441 | 46.883 |
| 500 | Original | 30.596 | 34.632 | 3.641 | 10.304 | 59.332 |
| 500 | Intermediate | 5.401 | 12.156 | 1.305 | 9.492 | 54.547 |
| 500 | Latest | 6.072 | 11.050 | 0.690 | 10.485 | 57.691 |
| 1,000 | Original | 124.046 | 159.830 | 10.166 | 18.534 | 71.398 |
| 1,000 | Intermediate | 8.516 | 27.691 | 0.911 | 16.724 | 65.988 |
| 1,000 | Latest | 8.731 | 24.840 | 0.730 | 13.864 | 66.117 |
| 2,000 | Original | 443.877 | 576.759 | 19.360 | 17.840 | 90.102 |
| 2,000 | Intermediate | 14.353 | 49.463 | 1.576 | 23.436 | 84.438 |
| 2,000 | Latest | 15.883 | 68.307 | 1.594 | 18.783 | 85.445 |

[Simulation queries](RTS/sim.js) now group nearby entities in cells and reuse blocker lists. All three runs matched on moving units, firing events and survivors at every size. At 2,000 soldiers, 1,879 were moving at the end, 237 firing events occurred and 1,998 soldiers remained. The latest p95 grew from 49.463 to 68.307 ms at that size. Profiling the slowest steps in longer runs is the priority before increasing live limits.

Resident memory covers the Node process. Each count runs in ascending order in one process and memory is sampled at the end of each scenario. Garbage collection and retained allocations affect these snapshots. They do not establish peak use or leak behavior.

## Repeat the measurements

The test machine reported Windows 10.0.26300, AMD Ryzen 9 5900HX with 8 cores and 16 logical processors, 31 GiB visible RAM, Node 24.22.3 and Chrome 158.0.8127.110. Chrome used AMD Radeon Graphics through ANGLE D3D11. The browser test used Playwright Core 1.66.1, headless Chrome, a fresh profile, 1,280 by 720 at pixel ratio 1, Grass seed 3050 and the default Normal skirmish. The [browser harness](Tools/frames.cjs) fixes the seed and exposes counters in the page's in-memory copy of the script.

From the extracted game folder, run each test separately. Only the browser test needs installed Chrome and the optional `playwright-core` package available to Node. Neither tool is needed to play.

```sh
node Tools/bench.cjs
node Tools/frames.cjs
```

Append a filename such as `current-frames.json` to save a run. Otherwise results print to the terminal. Compare several runs using the same renderer, camera, settings and power mode. The browser reports callback rates under the JSON key `fps`. Its median uses the upper middle interval for even counts. The simulation uses nearest ranks. Both use the nearest rank for p95. The reported values are short samples on one machine.

Archived browser measurements cover [original](Tools/Measurements/overhaul-interface-baseline.json), [first Balanced](Tools/Measurements/overhaul-interface-balanced.json), [integrated](Tools/Measurements/overhaul-interface-integrated.json) and [verification](Tools/Measurements/overhaul-interface-verified.json). Simulation measurements cover [original](Tools/Measurements/overhaul-systems-baseline.json), [intermediate](Tools/Measurements/overhaul-systems-mid.json) and [latest](Tools/Measurements/refine-bench.json). The tools rerun the included build. Historical timings require their respective earlier builds.
