# Terrain surfaces

The offline texture library in `scans.js` bundles 1024-pixel diffuse, OpenGL normal, and packed occlusion, roughness and metallic JPEGs from [Poly Haven](https://polyhaven.com/license), released under CC0.

- [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), Rob Tuytel
- [Grass Ground](https://polyhaven.com/a/grass_ground), Charlotte Baglioni
- [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks), Rob Tuytel
- [Sand 01](https://polyhaven.com/a/sand_01), Rob Tuytel
- [Snow 02](https://polyhaven.com/a/snow_02), Rob Tuytel
- [Rock Face 03](https://polyhaven.com/a/rock_face_03), photographed by Dario Barresi and processed by Rico Cilliers

The game blends these surfaces with each terrain seed and the generated road network. No network connection is required.

Ground vehicles, including jeeps, knock down trees and clear shrubs as they travel. The trees tip in the direction of motion. Infantry can move between trees and aircraft can fly overhead. Starting a new match restores the forest. Local saves record both the fallen trees and the patches of cleared undergrowth.

Forest cover, movement and sight modifiers on Atlas maps still come from the underlying terrain tile. The match review uses the original terrain background.

The vehicle crossing check in `Tools/forest-check.cjs` exercises both map generators, first-person inputs, movement orders, co-op, offscreen movement, saving during a fall and restarting with the same seed. Run it with Node, Chrome and playwright-core available.

Outdoor reflections use [Hausdorf Clear Sky](https://polyhaven.com/a/hausdorf_clear_sky) by Grzegorz Wronkowski, licensed CC0. The bundled `daylight.js` contains the unpacked 1K RGBE panorama. The renderer limits the solar peak before filtering the environment because a separate directional light casts the sunlight and shadows.
