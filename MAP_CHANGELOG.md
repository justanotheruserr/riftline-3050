# Riftline 3050 · Atlas release

Open the [field atlas](Atlas.html) to compare maps and choose **Open in game** for a specific seed. To start from the existing game, choose **Skirmish → Map Studio** in [Play.html](Play.html). The original Grassland, Desert and Tundra buttons remain available.

## Worlds and rules

- Fresh classic fields have different five-site patterns for Grassland, Desert and Tundra. Campaigns use three sites with an offset center. Old saves preserve earlier layouts.
- Aircraft capture and contest every relay type. A segmented ring, live percentage and minimap arc show capture progress. Rare deposits still need ground units.
- Added [12 playable regions](BIOME_CATALOGUE.md) built from 14 kinds of ground. Compact, Standard and Continental fields use the same camera and order controls. Larger layouts add approach roads. Winter and Wet variants change the routes through three regions.
- Infantry and vehicles plan different paths. Road speed, open crossings, slope, cover, local elevation, weather and damaged ground affect travel, sight or construction. The opponent considers objective costs, services, damage, weather and known contacts.
- The exchange has a limited bonus that returns when neutral. Power sites help run a base and workshops restore nearby vehicles. Contested sites suspend services. Choose Relay control to add a majority objective.
- A forecast shows when the next front begins or clears. Choose fixed or seeded timing, intensity, steady daylight, dusk or a four-minute light cycle. Fronts raise the cost of fords, ice and marshes without cutting off access.
- Added persistent surface damage, visible wreck salvage and repair progress. Stop an engineer within five units of the center of an uncontested scar for five seconds per tier. Solo authors can set opening credits, exchange capacity, two or four discoverable deposits and ground damage.
- Holding a relay at victory now offers a choice in the next act of the same campaign. Reopen one link at 35% progress or start fresh. A reopened relay remains neutral until captured.

## Authoring and compatibility

- Map Studio includes painting, height editing, mirrored or single edits, objective placement, validation, undo, redo, version storage, JSON sharing, playtesting and up to eight timed events. See the [editor guide](MAP_EDITOR_DOCUMENTATION.md).
- Twelve tactical layers and contextual inspection show travel, sight, supply links and ownership. Improved seasonal visuals, animated foliage, road markings, city rooftops and distinct relay stations.
- New solo saves store the recipe, remaining reserves, discoveries, clock, event progress and damaged ground. Classic games and saves keep their previous field rules.
- [multiplayer protocol 5](Multiplayer.md) checks a shared map signature before play. Both sides need this build. Edited maps, scripted events, custom economies and sandbox fields are solo only.
- Reduced geometry in classic fields and replaced repeated full-forest scans with updates to changed objects. The [performance report](MAP_PERFORMANCE_REPORT.md) records both runs and their limits.

## Release evidence

The [audit](MAP_SYSTEM_AUDIT.md) describes the original game. The [design guide](MAP_DESIGN_DOCUMENT.md), [generator specification](MAP_GENERATION_SPECIFICATION.md) and [feature matrix](MAP_FEATURE_MATRIX.md) cover the new systems and their limits. See the [test report](MAP_TEST_REPORT.md) and [balance study](MAP_BALANCE_REPORT.md) for the sampled maps, match results and reproducible checks.

