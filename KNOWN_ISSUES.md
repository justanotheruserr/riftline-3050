# Remaining limits · Operations

## Playing and saving

- This is a desktop WebGL 2 game for mouse and keyboard. The in-match interface was exercised at 1280 by 720. Smaller displays and enlarged UI settings can require scrolling. Narrow-screen checks of Match review do not establish mobile support.
- Local browser storage has one solo save slot. Saving there replaces that slot. Resume from the same location and browser profile. Moving the folder or opening a different server address can make a prior save or blueprint library inaccessible from the new location. Keep an edited source folder separate.
- Legacy matches keep classic rules and do not have telemetry for the time before resume. Saved groups include surviving units. An unissued plan is a draft and is not restored.
- Groups adjust to the slowest unit. Congestion and short detours around blockers can temporarily change spacing. Active plans use a changed formation at the next waypoint.
- Fog uses distance, unit sight and weather. Hills and individual trees do not occlude sight. Both HQ positions stay marked. Ground unit cap and cost comparisons are independent of model detail.
- Supply links affect production queues. Supply and weather are optional. All factions and AI profiles need longer playtesting across seeds and skill levels. An automated matchup result cannot establish a balanced economy or an equally challenging opponent.

- Classic Grassland streams are shallow visual features. They allow crossings and construction. Map Studio waterways still use their own terrain and bridge rules.

## Machines and multiplayer

- The offline model library is large. In the two latest local browser samples, reaching the lobby's launch button took about 15 to 18 seconds on the test computer. Home JS heap approached 1.25 GiB. A different GPU, browser, thermal state or display resolution can produce different results.
- The 65-mobile training limit per side stays in effect. The 2,000-soldier stress workload excludes graphics, networking and strategic AI. Its slower steps can exceed a LAN tick. Balanced and Performance reuse the stationary overview background between draws.
- Multiplayer supports two trusted players over HTTPS or a local network. The Python process sequences commands and detects reported disagreements. It does not independently simulate the game. A mismatch stops play. Automatic retry needs the original page to remain open. A refresh or long outage cannot restore the seat. Testing used two local Chrome contexts on one machine.
- Match review is a sampled reconstruction. Its compact map keeps up to 241 frames, 288 markers per frame, 64 selected battle clusters and the latest 48 captures. It cannot reproduce exact movement, the original player's fog, every animation or arbitrary camera actions. Some events share one displayed second. On surrender, the latest map sample may precede the departure.
- The current visual pass focuses on readability and scaling. The inherited assets, simplified infantry motion and lighting do not establish photorealism. No new model pack or music was added.

See [feature status](FEATURE_MATRIX.md) for deferred work and [measurements](PERFORMANCE_REPORT.md) for hardware details.

