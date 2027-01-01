# Riftline 3050

**[Play the live game](https://riftline.129-225-73-191.sslip.io/)** · **[Open multiplayer](https://riftline.129-225-73-191.sslip.io/#multiplayer)**

Choose **Play latest online** in the Windows lobby for the hosted game. When an update is available, finish your match and choose **Update now** before starting another. The Windows client verifies and installs the changed game files. Hosted browsers reload and reuse unchanged cached files. Opening an outdated browser ZIP takes you to the live game when you accept the update. Download a new ZIP to refresh the extracted browser files.

A real-time strategy game for one or two players. Choose the US, Russia, China, Japan or Alien forces for 15 campaign missions, skirmishes, 1 vs 1 and co-op against the AI.

**[Download the latest release](https://github.com/justanotheruserr/riftline-3050/releases/latest)** · [Windows desktop](DESKTOP.md) · [Play together](Multiplayer.md) · [Host a server](DEPLOY.md)

![Japan and the US sharing a base against the China AI](Screenshots/Co-op.jpg)

**Windows x64** — Extract the Windows ZIP and run **Riftline 3050.exe**. Press **Ctrl+Shift+H** to open the host manager. The portable build includes the game, local server and internet connector.

**From source** — Run `python Tools/build-offline.py` once before opening local HTML files. Alternatively, run `python LAN.py --local` and open the printed address. For permanent hosting, the [Docker and Render deployment guide](DEPLOY.md) uses the original models directly.

**Browser release**

Extract the whole folder and open **[Play.html](Play.html)** in a current desktop browser with WebGL 2 and hardware acceleration. Skirmish and Campaign work offline with a mouse and keyboard. Sound starts when you launch a match. Open **[index.html](index.html)** for the model gallery.

[Field atlas](Atlas.html) · [Map Studio](#map-studio) · [Controls](#controls) · [Plans](#commanding-several-groups) · [Blueprints](#blueprints) · [Research & ranks](#research-and-promotions) · [Doctrine](#factions-and-doctrine) · [Match rules](#match-rules) · [Campaign](#campaign) · [Saves](#saving-and-review) · [Multiplayer](#multiplayer) · [Models](#models-and-source)

On **Grassland**, follow the blue streams on the minimap to find shallow crossings. All of these streams are passable. In Map Studio, deep rivers still require a bridge or ford. Zoom in to see which way the wind moves the trees, or enable **Reduce motion** to freeze the wind and hide the flocks.

**Drive through a forest** with any ground vehicle, including a jeep, to knock down trees and clear shrubs. Infantry and aircraft leave the trees standing. Cleared paths persist in solo saves. On Atlas maps, forest tiles keep their movement, cover and sight modifiers. [Terrain details](RTS/Terrain.md)

## Unit gallery

[Alien recognition guide](Screenshots/Alien-roster.jpg) · [Alien armor in play](Screenshots/Alien-close.jpg) · [Full formation](Screenshots/Alien-field.jpg)

[Seated crew](Screenshots/Crew.jpg) · [Shield and interceptor effects](Screenshots/Protection.jpg) · [Factory rally point](Screenshots/Rally.jpg)

The screenshots use staged units and camera positions in the game. The silhouette guide shows the original 20 roles. Look for the white cross on a green pack to spot the new [Medic](Views/US-I6.png). In the model gallery, select any unit and choose **Four views** for front, side, top and rear projections.

## Map Studio

Open [Play.html](Play.html) and choose **Skirmish → Map Studio**. Try **Braided Reach**, seed **3050**, on Standard. Hover over a ford, then a causeway to compare vehicle speeds. Choose **Playtest** to start immediately or **Use map** to return to the lobby and select your opponent. Choose a classic terrain tile to switch back.

The [field atlas](Atlas.html) compares all 12 regions at the same seed and size. Open a card for the map key and starting positions. Choose **Open in game** to select that field in the lobby. To share it, choose **Download map**, then **Map Studio → Files → Import JSON** in the game.

For solo skirmishes, **Events → Solo economy** lets you set starting credits, change the exchange reserve, add rare deposits or switch off ground damage and wreck salvage. Scout for **$** markers, then move a ground unit within five units of an uncontested deposit to collect 150 credits. For LAN, choose **Reset economy** and use a mirrored field with no edits or timed events.

During a match, choose a layer above the minimap or hold **Alt** while moving the pointer over the field. Check **Weather** for damaged ground. Leave an engineer within five units of its center to restore one level every five uncontested seconds. Ownership of workshops repairs nearby ground vehicles. Power sites add six power each. The exchange pays extra until its reserve runs dry.

See the [editor guide](MAP_EDITOR_DOCUMENTATION.md), [region catalogue](BIOME_CATALOGUE.md) and [terrain rules](MAP_DESIGN_DOCUMENT.md).

## First skirmish

Choose **Skirmish**, **Grassland** and **Easy**. For a first match, leave **Match rules** on Balanced strategist and Destroy enemy HQ. Your cyan base is in the southwest. Protect your command center and destroy the red one in the northeast. If both fall in one simulation step, the game ends in a draw.

1. Select the starting helicopter or drag around a few units. Right-click a relay diamond on the minimap. An aircraft or ground unit captures a neutral relay in six seconds. Four units need just three seconds. You keep ownership after leaving. If both sides enter the ring, capture and relay income pause.
2. Send a second group to another relay. Use **M** to see the whole field and **H** to return home. Both HQ locations stay marked. You need sight to see enemy health. Mobile contacts fade after 12 seconds. A building stays on the map as you last saw it until you scout its site again. Powered radar sees 84 units locally in clear conditions and adds 8% to attack range.
3. Open **Build** under the minimap. Filter buildings by **Economy**, **Production**, **Support** or **Defense**. Click the active filter again to show all buildings. Choose **Economy → Supply depot**. The panel closes so you can place the depot near your base. Click the ground to build or press **Esc** to cancel. Base income is 9 credits per second from HQ, 6 from each completed depot and 7 from each uncontested relay you own. A reactor adds 26 power when finished. A deficit slows queues to 45% and takes defenses, radar and the orbital uplink offline.
4. Open **Units** and filter by **Infantry**, **Vehicles**, **Heavy** or **Air**. Click the active filter again to show the whole roster. Each producer holds six orders. The shortest eligible queue takes your order. Hover over the roster counter to see how many of the 65 places are in use or reserved by queued units. Right-click a queued card to refund the unfinished share. Select a production building and right-click the ground to set a rally point.
5. Build a research lab. **Research** shows three columns of five upgrades. Hover over a project to see its effect and requirements. **Orders → Doctrine** offers two separate choices of permanent bonuses.

**Blocked orders.** Hover or Tab to a card to check what you need. A blocked order shows the credit or power shortfall, missing building, research requirement or placement problem and plays a spoken warning. A supply depot increases income and can help you earn missing credits. Use **Effects** to adjust the voice volume.

Tanks turn their hulls before driving. A short order behind one lets it back up. Turrets can track targets independently. Watch the selected tank's status to see when it is turning or reversing.

## Controls

| Action | Default input |
|---|---|
| Select one, select a group, toggle membership | Left-click, drag a box, hold Shift while selecting |
| Select a mobile class across the map | Double-click one of its members |
| Place several buildings of one type | Hold Shift and left-click each site. Click without Shift for the last site or press Esc to leave placement mode. |
| Find or cancel a queued building | Click its numbered entry above War Assets to locate it. Use the cancel button there or right-click its Build card to cancel the latest site of that type. |
| Move, attack, repair with an engineer or heal with a medic | Right-click the destination or target |
| Queue a waypoint after the current order | Shift + right-click on the field or minimap |
| Attack-move | Q, then left-click the field or minimap |
| Stop the current order | X |
| Toggle Hold position | G |
| Select army, center on base, toggle full map | F, H, M |
| Open or close Orders | O |
| [Pilot one selected mobile unit](#first-person-control) | V or **Pilot**. Press V or Esc to return to the map. |
| Save a strike group | Select units and press Shift + 1–9 or Ctrl + 1–9 |
| Recall a group or center the camera on it | Press its digit once to select it. Double-tap to center on a surviving member. |
| Target a [war asset](#war-assets) | Select an asset, then left-click the field or minimap. Right-click or press Esc to cancel. |
| Pan, zoom at cursor, jump to a location | WASD, arrows or middle drag, mouse wheel, left-click minimap |
| Inspect Map Studio terrain or a site | Hover on the minimap, Alt + hover on the field, or select a layer and hover |
| Cancel current mode, close Orders, clear selection, open menu | Esc in that order |
| Pause or resume solo, open the live multiplayer menu | Space |

Choose **Settings** in the lobby or **Settings & hotkeys** from the in-game menu. The lobby also has shortcuts to the **Field manual** and **Model gallery**. Select a command and press a letter to rebind it. WASD stays reserved. Reusing another command's key swaps the two. Adjust graphics, interface size, motion, palette, music, ambience and effects here. Try Performance on slower systems.

## First-person control

Select one infantry unit, vehicle or aircraft and press **V** or choose **Pilot**. Taking control cancels that unit's previous orders. The rest of its formation continues on its route.

Each of the 15 vehicle and aircraft roles has a distinct cockpit with faction-specific trim. Check the shield jeep's display to see when the field will be ready, or the dreadnought's bridge to track remaining shield points. On foot, riflemen carry a Pulse rifle, rocketeers an Arc launcher, snipers a Prism rifle and assassins a Veil blade. Engineers carry a repair tool.

- Move with **WASD** relative to where you look. Tracked vehicles turn into a new direction and can reverse. Aircraft maintain their flight height.
- Move the mouse to look. Pilot hides the cursor and captures the mouse so you can keep turning. If the browser blocks capture, click inside the view to retry or use the arrow keys. Hold the right mouse button to zoom. You can keep looking and firing while zoomed.
- Center the reticle on a visible enemy in range. Tap or hold the left mouse button or **Space** to fire. The unit keeps its usual targets, range and cooldown. Even a unit set to Passive can fire on your command.
- As an engineer, aim at a damaged allied vehicle, aircraft or completed building and use the same controls to repair it. Jeep support systems continue working automatically.
- As a medic, aim the scanner at a wounded allied soldier and hold the left mouse button or Space to treat them. The scanner shows the patient's health.

The range display shows the distance to the target's edge followed by your current reach. For example, **Range 9 / 10** means the target is one unit inside your range. With no target, you see just your reach.

Press **V** or **Esc** to return to the map and restore the cursor. Switching away from the game also ends Pilot mode. The unit resumes its usual stance and keeps its experience. In co-op, each player can pilot one unit from their own army at the same time. Group orders from a teammate skip the unit you are piloting.

## Commanding several groups

Press **O**. Use **More** or scroll inside the panel to reach lower controls. **Close orders** returns to the field. Choose **Build**, **Units** or **Research** to switch panels directly. While production is underway, click **Queue** above the war assets to select the building working on the displayed order.

- **Orders** locates Idle, Damaged (below 60% HP), Ground or Air units and shows production and income. Click a class chip to isolate it or Shift-click to remove it.
- **Auto grid** assigns positions by role and puts aircraft on a flank. Line spreads units across the front, Column narrows the group, Wedge leads with a point and Screen puts support farther back. One dashed line shows the group's route. Units wait for the slowest member, compress for narrow gaps and regroup in open ground. Select a fast unit separately to send it ahead.
- **Construction sites** wait for missing credits or power. The queue shows the shortage and charges credits when work starts. An affordable building can start ahead of a waiting one. Queued sites count toward building limits. Saved layouts still require the full cost upfront.
- **Formation spacing** adapts to the size of nearby units in Grid, Line, Column, Wedge and Screen. Large wedges fill in behind the lead unit, and long columns split into parallel files.
- **Engineer escorts** work in all five formations. Select engineers together with tanks or APCs and give the group one order. Armor leads while engineers take the rear, even when you reverse direction. If you right-click an enemy, engineers stay with their escorts and repair damage as they go.
- **March speed** follows the slowest member on the current terrain. Faster units ease off when they get ahead and pick up speed as the group catches up. Split off fast units to move at their own pace. Map size and the length of an order give no speed bonus.
- **Automatic** prioritizes a unit's own attacker, then enemies firing on allies within 16 map units. Idle ground units and aircraft can move to help. If the attacker disappears, responders can approach its last firing position. Moving or retreating units keep their route and return fire in range. Your direct target takes priority.
- **Advance** pauses the group on contact. **Hold position** allows fire in range while staying put. **Passive** waits for a direct target. **Aggressive** lets eligible ground units close a short gap. **X** immediately halts a route. Another direct order releases that stop.

To coordinate two routes, select a group and choose **Plan this group**. Pick a formation and stance. Under **Next point**, choose Move or Advance and engage before clicking each destination on the field or minimap. Choose **Done plotting**, select different units, then **Add selected as next group**. Each letter identifies a route. Click a numbered point to locate it or **Undo** to remove the last one.

Set **Delay** (0 to 300 seconds) and optionally **Require ownership**, then **Issue plan**. All groups start together when the delay has passed and you own the chosen relay. A contested relay still qualifies while you retain ownership. Use another force to capture it. Groups advance along their own routes as members finish each leg. Changes to an active group's formation apply at the next waypoint. The simulation keeps running while you plot.

You can have eight operations per side, four groups per plan and 16 points per route. A unit can belong to one group in a plan. Use **Go now** to skip conditions, **Edit** and **Replace plan** to change the remaining route, or **Cancel** to stop a running plan. Direct orders remove only the affected units from a plan.

## Blueprints

Under **Orders → Layouts**, try **Supply station** or **Twin defenses**. To make your own, choose **Copy a built cluster** and click its center on the field. The circle takes 1 to 12 of your completed buildings within 11 units, excluding HQ. Name the blueprint and choose **Save to library**. Up to ten custom layouts persist in this browser.

Choose a saved layout to start placing it, or **Deploy** a fresh copy. Rotate in 90° steps and click a valid site. Each structure must fit within build range of an existing completed building. You need the full cost and power demand up front. A reactor in the same layout starts generating only after construction. Check the preview message if all circles look clear but placement fails.

## Factions and doctrine

New skirmishes and LAN matches share a roster of roles and research paths. Each faction changes how you invest.

| Faction | Advantage | Tradeoff |
|---|---|---|
| US · Expeditionary Fleet | Airstrips work 15% faster and aircraft see 15% farther | Advanced factory builds take 12% longer |
| Russia · Frontier Guard | Ground vehicles have 12% more HP | They move 6% slower and aircraft production runs 10% slower |
| China · Atlas Network | Each depot earns 1 extra credit per second and ground factories work 12% faster | Research runs 15% slower |
| Japan · Skybridge | Research runs 25% faster and jeeps and drones move 14% faster | Buildings have 8% less HP |
| Alien · Fifth Voice | Mobile units regain 2 HP per second after six seconds out of combat and each secure relay pays 1 extra | Each depot earns 1 less per second |

Choose **Orders → Doctrine** and click a choice twice to confirm. Each stage locks in one choice for the match. Both require a completed lab. Stage two also needs a stage one choice and any completed research project.

| Stage and price | Choices |
|---|---|
| 1 · 380 credits | **Automation** adds 1 credit per depot per second. **Vanguard** speeds capture by 35% and infantry training by 20%. **Survey corps** adds 25% sight and 15% research speed. |
| 2 · 680 credits | **Relay exchange** adds 2 credits per secure relay per second. **Reserves** speeds mobile production by 20%. **Fortification** reduces building damage taken by 20% and increases engineer repairs by 30%. |

## Research and promotions

Every faction can complete all 15 projects. Finishing a project unlocks the one below it in the same column. You can switch columns at any time.

| Tier | Engineering | Fire control | Protection |
|---|---|---|---|
| I | **Heavy engineering** unlocks advanced factories and dreadnoughts | **Pulse calibration** adds 20% attack damage | **Adaptive armor** cuts damage to mobile units by 20% |
| II | **Composite plating** cuts damage to ground vehicles by 18% | **Advanced optics** adds 15% range | **Self repair** restores 3 HP/s to mobile units |
| III | **Rapid assembly** speeds construction by 25% | **Relay sync** speeds capture by 25% | **Field service** boosts medic healing and repairs from engineers, repair jeeps and service bays by 30% |
| IV | **Grid cores** adds 8 power per reactor | **War academy** adds 40% to XP gains | **Hull weave** restores 4 HP/s to powered buildings after 10 seconds without taking damage |
| V | **Warp Drive** lets Sky dreadnoughts jump across the map | **Deep Scan** extends powered radar sight by 30% | **Citadel Lattice** increases the health of new Citadel shields from 6,000 to 9,000 |

Every mobile unit starts as a Private and earns its own XP from combat, relay captures, healing, repairs, interceptions, jamming and damage absorbed by its barriers. Select a unit for its rank and progress toward promotion. Hover for the full rank name and bonuses. A group shows the number promoted and total XP.

Gold chevrons beside the health bar show the first three promotions. A bar beneath the chevrons marks the next three. A diamond marks the final three.

| Rank | XP needed | Damage and support rate | Damage taken |
|---|---|---|---|
| Private (PVT) | 0 | Base | Base |
| Private First Class (PFC) | 50 | +3% | −2% |
| Corporal (CPL) | 100 | +6% | −4% |
| Sergeant (SGT) | 175 | +8% | −5% |
| Staff Sergeant (SSG) | 250 | +10% | −7% |
| Sergeant First Class (SFC) | 375 | +12% | −8% |
| Master Sergeant (MSG) | 500 | +13% | −9% |
| Sergeant Major (SGM) | 700 | +15% | −10% |
| Lieutenant (LT) | 950 | +17% | −11% |
| Captain (CPT) | 1,250 | +20% | −12% |

These are the total bonuses at each rank. XP stays with a unit for that match, including after saving and resuming.

## Match rules

Choose **Match rules** in Skirmish and select **Apply rules**. Opponent strategy sets one of nine AI styles. Difficulty separately changes the pace and size of its forces.

On every difficulty, the AI recruits infantry to suit the battle. It can train engineers to repair vehicles, medics to support wounded troops, snipers against infantry and assassins against spotted snipers. It can also rebuild a lost barracks.

Enemy battlecruisers attack by warp only in healthy pairs. Both landing spots must be in sight and clear of known anti-air coverage, orbital danger and enemy Citadel shields. The AI requires an estimated 35% local strength advantage. Unseen reinforcements can still turn the fight. A ship can retreat or return to defend its base on its own.

**Hard** can split a wave between a central group and one or two flanks. The groups assemble separately and time their approach to arrive together. Local defenders respond to raids on outlying buildings. Long-range units use their cooldowns to make space, nearby units coordinate fire, and medics and engineers pull away from danger.

Hard watches visible troop movement to anticipate relay captures. After a completed Hard skirmish with at least three scouting samples, it remembers your mix of aircraft, vehicles and infantry, early pressure and preferred relay lanes on this device. Those habits influence its next opening. New sightings take priority within four samples. Campaigns and easier difficulties do not use that history.

During an orbital warning, Hard breaks formation, looks for a way out and holds back approaching reinforcements. Survivors resume their orders. Any unit still touching the blast zone at impact dies, even under a shield.

- **Relay control or destroy HQ** adds a second way to win. Hold at least three of five relays or two of three uncontested for 90 consecutive seconds. Losing that majority resets your clock.
- **Supply links** connects completed buildings back to HQ across gaps of up to 23 units between edges. Disconnected queues run at 55%. Use **Orders** to locate an isolated producer and rebuild the missing link.
- **Weather fronts** defaults to 90 seconds of clear conditions followed by a 30-second front, repeating. Grassland thunderstorms reduce sight by 22% and flight speed by 25%. Desert dust reduces sight by 38% and ground speed by 12%. Tundra whiteouts reduce sight by 26% and ground speed by 20%. Map Studio also offers seeded timing and adjustable strength. Watch the countdown and hover over it for details.

## Reading the field

Verdant Reach, Saffron Basin and Polar Divide each cover 1,120 by 756 game units. A central relay anchors two opposite pairs in each new skirmish. Grassland has an open diamond, Desert has four offset corners and Tundra has a staggered ridge. Campaigns use three relays with the central site shifted off the line between the other two. Restart reuses the same map.

Right-click a relay label on the full map to send a group to its center. The segmented ring and percentage show capture progress. Check the minimap arc when looking elsewhere. On classic fields the rotating dishes and lights also mark the sites and their owners.

At strategic zoom, squares are buildings, dots are ground units and chevrons are aircraft. Health cells show 20% each, or 10% up close. Amber tracks show construction or production and a blue track shows remaining shield strength. The moving gantry marks construction stages. Smoke can linger after a hit. Each firing group applies damage once per burst.

Engineers repair allied vehicles, aircraft and completed buildings within eight units of the target's edge, even on the move. They favor heavily damaged allies and those under fire. Right-click a damaged ally to put it first. Idle engineers on Automatic look for damage within 19 units and can leave their post to get in range. Use **X** to keep an engineer in place while it repairs nearby allies. Repair jeeps and service bays also restore vehicles and aircraft.

Train a **Medic** at any Barracks for 170 credits. Medics stay behind the squad and automatically treat one wounded allied soldier at a time, including other medics and your co-op partner's infantry. Each pulse restores up to 12 HP every 0.95 seconds at base rank within eight units. They prioritize severe wounds and incoming fire. Right-click a wounded soldier to treat them first, or use **X** to heal in place. Medics earn XP for healing. They cannot attack, treat themselves, revive casualties or repair vehicles, aircraft or buildings.

Japan can train [Lunara](Views/JP-I7.png) for 950 credits at a Japanese barracks. Open **Units → Infantry**. Two slots are shared across the army, including pending orders. She holds the rear of a formation and has a base range of 37, farther than any other mobile unit.

**Ensnare** triggers automatically in combat. One roll gives a 50% chance to turn up to three visible enemy combat units clustered within six map units of her target. A glowing moon appears over the group on success. The new allies fight their former side for 60 seconds. Surviving units then return to their original commander. The countdown above each affected unit shows the time remaining. Lunara retries after 30 seconds on failure and recharges for 300 seconds on success.

Select a barracks, factory, advanced factory or airstrip to see the exit for the next recruit. Right-click the ground or minimap to set a rally point. Follow the flag, route and minimap marker to find it again.

Select an interceptor or shield generator to see its protective radius. The interceptor blocks one projectile every four seconds at Private rank. It prioritizes lethal hits and cannot stop beams or melee attacks. When an ally comes under fire, the generator projects a field for five seconds. Each eligible unit within eight map units gets up to 75 shield points. Leaving and reentering does not refill spent points. An unpromoted shield generator needs 16 seconds between activations. Promotions shorten this interval. Dreadnoughts use their own shields. The selection panel shows the next recharge.

When free to act, troops can use nearby cover, prioritize threats to allies and switch focus to avoid wasting volleys. The cover indicator shows the damage reduction at the unit's location. Assassins prioritize snipers when advancing with **Q**. Their dash lasts 2.1 seconds with a ten-second cooldown.

Hover over a unit or building on the field to see its health, shields, strengths and weaknesses. Your own cards reflect promotions and research. Enemy cards show visible health and shields with standard faction stats. Hover over a production choice to compare recruits before spending credits.

Select a tower or preview its placement to see its reach. Rocket defenses reach 41 units and laser defenses reach 39 before bonuses. Both outrange fully upgraded artillery. See the [range table](BALANCE_REPORT.md#engagement-ranges) for every unit and its support abilities.

## War assets

Choose a ready action under **War assets**. Check the preview and left-click the battlefield or minimap to confirm. Right-click or press **Esc** to cancel targeting.

Infantry can capture the bunker beside a relay by occupying it uncontested for five seconds. Inside a friendly bunker they get 45% cover. Each bunker has its own owner. Combat markers show engagements on the field and minimap. Select the HQ to see its construction radius.

Each team can build one **Spy Agency** for 1,350 credits and one **Black Market** for 1,200. The agency alternates between enemy base and forward positions, revealing a sector for eight seconds every 40 seconds. The market earns 15 credits per second. Both need power and working supply links.

- **Orbital strike** needs a powered uplink. The first charge takes 20 powered seconds and subsequent charges take 180. During the six-second warning, issue a move or attack-move outside the ring. Threatened units break formation immediately and head for safety independently. Every mobile unit still touching the ring at impact is destroyed, including friendly units and those protected by shields or cover. Enemy buildings take 480 base damage.
- **Citadel shield** costs 1,200 credits and needs no research. After two seconds, a dome covers allies and buildings within 22 units. It blocks normal fire, beams and splash until its 6,000 HP runs out or 45 seconds pass. The hit that breaks it is fully blocked. Orbital strikes pass through. You can call another shield 150 seconds after deployment begins.
- **Warp** appears when you select a Sky dreadnought. Complete **Warp Drive** in the Engineering column, select one or more ships, then choose **Warp** and click a destination, even in fog. The preview shows where each ready ship will arrive. Ships charge in place for 1.6 seconds and recover for 0.9 seconds after jumping. They can take damage but cannot fire during either phase. Jumping clears their previous routes. Each ship recharges for 60 to 120 seconds from the start of its jump, depending on distance. Jammed or recharging ships and other unit types keep their orders. A blue blueprint traces the hull as the ship accelerates through a portal and emerges at its destination.

## Sky dreadnought

Airstrips produce aircraft. After launch, aircraft stay in formation and can fight, capture and move without landing or rearming. Losing your last airstrip stops new aircraft production. Existing aircraft keep their orders. Only the shared mobile roster and normal production queues limit fleet size.

Build a lab and research **Heavy engineering**, then choose **Units → Air**. A Sky dreadnought costs 1,950 credits and takes 34 seconds at the base production rate.

Three firing groups favor ground targets. Each ship has 1,100 hull HP and a separate 340-point shield. Twelve seconds after the last hit, the shield recovers 18 points per second unless the ship is jammed. When ordered together, a dreadnought and ground troops match pace.

The five ships are Highwater (US), Zarya (Russia), Horizon (China), Hoshizora (Japan) and Vesper (Alien). Each has a four-view sheet in the gallery.

## Campaign

Choose a faction and any of its three acts. The menu suggests your first unfinished act. Read the briefing and watch the live objective below the clock. The pause menu repeats it. These 15 missions use classic unit rules, scripted reinforcements and mission objectives. The skirmish traits, doctrines and optional rules are disabled. Orders, plans and blueprints are available.

Win Act 1 or 2 while holding uncontested relays to unlock **Relay link** in that faction's next briefing. Choose one earned direction (Center, North or South) to start with 35% capture progress on a neutral relay, or leave **Start fresh** selected. Replay the earlier act to unlock more directions in this browser.

Protect your command center. Destroying the other HQ completes **White Horizon**. In other missions you still need the assigned objective. Replacing an original protected building cannot save a failed defense. **The Last Copy**, **High Survey** and **Echo Path** retain progress through interruptions. Other timed holds restart when their conditions break. See the [mission table](GAME_DESIGN_DOCUMENT.md#campaign-objectives) for exact targets.

## Saving and review

Press **Space** during solo play. **Overview** shows elapsed time, roster, promoted units still in play, relay control and research. Choose **Save match on this device** to keep your progress. One solo save slot replaces the previous save. Choose **Resume** in the same browser at the same location. The save includes terrain, relay positions, felled trees, camera, production, research, unit XP, groups, issued plans and recorded history. Earlier saves retain their map layout. Units without prior XP start as Privates and previously docked aircraft resume in the air. Unissued drafts, current selection and temporary effects reset. Older saves can retain field sizes of 160 × 108, 320 × 216 or 640 × 432. Browser storage restrictions can prevent saving. Settings, victory check marks and the blueprint library are stored separately.

Before leaving the result screen, open **Match review & replay**. Play or step through map samples, select a chart metric or click a key moment. Compare Economy, Production, Effectiveness and Technology. Check idle time on existing production lines before building more facilities. Samples start three seconds apart and thin out during long matches.

## Multiplayer

Choose **Multiplayer** to connect directly. Choose **Host a game**, set the mode, map and factions, then select **Create room**. You automatically join as the host. Share **Copy invite** privately. Your friend can follow the link or use **Join a game** with the room code. When both players appear, select **Start match**. For a private server, use **Server settings → Open host manager** in the Windows offline lobby.

Each commander has a separate army and production buildings. Both share the HQ, power, credits, research and vision. Select a partner's factory to train their units. If one commander leaves while the server stays up, the other can continue against the AI. In a 1 vs 1 match, leaving concedes.

For two windows on one computer, choose **Local test**. For a home network, choose **Private LAN**. See [Multiplayer](Multiplayer.md) and [Windows host controls](Host/README.md) for ports and session settings.

## Further reading

[Game design](GAME_DESIGN_DOCUMENT.md) explains the choices and missions. [Architecture](ARCHITECTURE.md) covers data and extension points. [Feature matrix](FEATURE_MATRIX.md) tracks scope and acceptance criteria. See the [test report](TEST_REPORT.md), [performance report](PERFORMANCE_REPORT.md) and [balance lab](BALANCE_REPORT.md) for measurements.

For Atlas maps, see the [system audit](MAP_SYSTEM_AUDIT.md), [generator specification](MAP_GENERATION_SPECIFICATION.md), [feature matrix](MAP_FEATURE_MATRIX.md), [balance report](MAP_BALANCE_REPORT.md), [performance report](MAP_PERFORMANCE_REPORT.md), [test report](MAP_TEST_REPORT.md) and [change log](MAP_CHANGELOG.md).

## Models and source

The 119 game models include 75 vehicles, 31 infantry figures and 13 shared structures. Blender contains editable scenes, GLB contains game exports, and Views contains matching front, side, top and back projections. The separate concept atlas represents the earlier art direction. Use the model projections for geometry.

[Lunara's rig](Blender/JP-I7.blend) uses the [MakeHuman base mesh and skin](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) with a custom head, outfit, hair and tail. Her [game model](GLB/JP-I7.glb) uses simplified meshes and smaller textures. The client animates the rig in RTS/lunara.js.

The gallery includes a Studio render link for 28 models. The Studio folder contains their editable Blender lighting setups and Cycles renders. These use the same geometry as the corresponding game models. The lighting and procedural materials differ between Cycles and the live Three.js view. To generate another render, run `blender -b --factory-startup --python Source/studio.py -- US-02` from this folder with the desired ID. It replaces the matching Studio files.

See [Terrain surfaces](RTS/Terrain.md) for the terrain material credits. The game uses the bundled Three.js r180 library and embedded GLB and audio data. See vendor/LICENSE.txt. JavaScript simulation, mission data, networking, maps, navigation, audio and rendering live in RTS. RTS/soundbank.js contains the music, ambience and effects. RTS/foley.js adds a library of original recordings generated with Sound for movement, actions, abilities, combat and interface feedback. The game layers variations according to the event, camera position and terrain. Distance and zoom affect loudness, stereo position, delay and clarity. Explosions produce terrain-dependent echoes. The gallery and game apply additional wear, reflection and surface textures at runtime in RTS/finish.js. External model viewers show the base materials and vertex shading.

Model regeneration overwrites the corresponding native scenes and exports. Use a working copy if you have edited the models. From this folder with Blender 5.3 and Python on the path, run the commands below. The first command also accepts a space-separated list of model IDs after a double dash.

```
blender -b --factory-startup --python Source/build.py
blender -b --factory-startup --python Source/capitals.py
blender -b --factory-startup --python Source/infantry.py
blender -b --factory-startup --python Source/buildings.py
python Source/offline.py
```

Run the last command again after replacing GLBs. The Patina color layer carries baked shading. The Weathering UV layer stores edge exposure in U and inverse cavity depth in V in Blender. The GLB exporter flips V. To refresh a reference image, open the gallery, select the model, choose Four views and save the PNG under Views with its ID. Motion uses named pivots. Infantry have a simplified walking cycle. The gallery previews are separate from battlefield effects.
