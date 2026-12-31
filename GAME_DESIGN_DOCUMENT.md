# Riftline 3050 · Game design

The central decision is when to commit a force. A group holding a relay protects an income stream. Sending it elsewhere can open a second front, but a fast opponent can contest the site and interrupt a control victory. The player can act immediately, queue a route or coordinate several groups. A single direct order can still pull one unit out.

The [player guide](README.md) lists controls, prices, faction modifiers, doctrines and weather effects. This document explains how they interact. The [feature matrix](FEATURE_MATRIX.md) separates current play from proposed work.

## The opening

Skirmish and LAN give each side 2,500 credits, a command center, depot, barracks, factory and airstrip. A light tank, one soldier from each of the five starting infantry classes and an airborne helicopter are available immediately. HQ supplies 38 power. Starting demand is 23, leaving 15. A lab uses 7, a depot 5 and a reactor supplies 26 when finished. The player can fund a lab and a depot immediately, then needs more power for a second factory.

Grassland, Desert and Tundra use distinct layouts. The center is equally far from both headquarters. The outer sites come in opposing pairs with corresponding distances for each side. Campaigns use two outer sites and an offset center.

All mobile units within 6.45 game units of the relay center count toward capture. An aircraft can take a site alone or interrupt the opposing side’s progress. A lone unit needs six seconds to capture a neutral relay and twelve to take a fully controlled enemy relay. Capture speed scales with the square root of the number present, up to four units. Vanguard and Relay sync multiply the rate, so a lone unit with both bonuses needs about 3.56 seconds from neutral.

For a base economy, a 420-credit depot takes 70 seconds of operation to pay for itself at the standard rate, plus eight seconds to build. A fresh relay pays 420 credits in 60 uncontested seconds. Holding three adds 21 credits per second before faction or doctrine bonuses. Investing in the center is valuable even with the default HQ objective. Control victory adds a visible deadline and gives the losing side a reason to contest just one ring.

## Choosing a development path

A completed lab offers three independent columns. Each project requires the one immediately above it. All 15 projects can coexist. The [player guide](README.md#research-and-promotions) lists effects and promotion thresholds. Costs below use credits and base production times.

| Tier | Engineering | Fire control | Protection |
|---|---|---|---|
| I | Heavy engineering · 390 / 14s | Pulse calibration · 650 / 23s | Adaptive armor · 590 / 21s |
| II | Composite plating · 870 / 25s | Advanced optics · 860 / 24s | Self repair · 810 / 24s |
| III | Rapid assembly · 830 / 25s | Relay sync · 850 / 26s | Field service · 850 / 25s |
| IV | Grid cores · 1,000 / 28s | War academy · 1,100 / 32s | Hull weave · 1,150 / 34s |
| V | Warp Drive · 1,650 / 40s | Deep Scan · 1,200 / 32s | Citadel Lattice · 1,400 / 36s |

Grid cores brings a reactor to 34 power, which can free up space in a crowded base. War academy shortens the time to promotion for mobile units. Hull weave restores powered structures between engagements, so repair crews can move with the army.

Warp Drive lets Sky dreadnoughts jump to a distant relay. They remain vulnerable while charging and recovering. Deep Scan increases powered radar sight by 30%, taking its base radius from 84 to 109.2. Citadel Lattice adds 3,000 HP to each new shield. A shield already descending or active keeps its original capacity.

Doctrine adds two irreversible choices during each modern match. The lab unlocks the first. Any completed research project and the first choice unlock the second. Either stage can be delayed while credits go to production. With three active depots, Automation takes about 127 seconds to recover its 380-credit price. Relay exchange with three secure sites takes about 113 seconds to recover 680. Interrupted income stretches either estimate. Vanguard and Reserves instead reward a busy barracks. Their production multipliers combine to 1.44 times normal speed. Survey corps helps maintain contact during weather. Fortification helps hold vulnerable infrastructure and improves engineer repairs.

Faction traits steer these investments. China's extra depot income supports steady expansion. Alien forces earn more from secure relays and less from depots. Japan can reach advanced research early but has more fragile structures. Russia trades speed for ground vehicle durability. US airstrips produce aircraft 15% faster and their aircraft see 15% farther. Every side retains access to all roles and research branches.

## Reading and directing a battle

HQ locations and relay ownership are public. For live health and shields, an enemy must be in sight. A lost mobile contact leaves a marker for up to 12 seconds. A scouted building remains as last observed until the player sees the site again. Its construction progress freezes on the map, even if the building later finishes or disappears. Weather periodically reduces sight, with effective reach providing a lower bound for active attackers.

Hover cards show class strengths and weaknesses for all 21 mobile roles and 13 buildings. Friendly cards include upgrades and experience. Visible enemy cards give current health and shields alongside standard faction performance, keeping enemy research and promotions private.

Players can [pilot one mobile unit](README.md#first-person-control) while the rest of the battle continues. First-person control replaces the unit's route and automatic target selection. The player steers and chooses when to fire, repair or heal. The usual visibility, range, cooldown and promotion rules apply. Returning to the map restores autonomous behavior under the unit's stance. Each of the 15 vehicle and aircraft roles has its own instrument layout, with trim and lighting for each faction. Each infantry class carries a distinct animated weapon, repair tool or medical scanner.

The roster rewards mixed groups. Riflemen protect specialists from assassins. Rocketeers contest heavy vehicles and aircraft. Snipers threaten exposed infantry. The advanced factory supplies heavy armor and long-range support. Jeeps offer mobile fire, interception, disruption, barriers or repairs. Aircraft launch directly toward their rally point and can keep fighting after their airstrip is lost. One dreadnought costs more than three fighters and takes 34 seconds of airstrip time at the base rate. The [balance lab](BALANCE_REPORT.md) shows how starting distance and engagement order change surviving value.

Auto grid ranks units by role and offsets the air escort from the ground column. Each group follows a common route, narrows at obstructions and adjusts its pace to the slowest member. Faster units resume formation speed as the gap closes after a turn. Terrain, weather and faction traits affect pace. Map size and route length give no speed bonus. The selected group displays one route and its destination slots. A planned route waits for surviving members to complete each leg. A shared trigger synchronizes the start of independent routes.

All five formations reserve rear positions for medics and engineers in mixed ground groups. Engineers favor tanks and APCs as escorts. A group attack keeps engineers behind the advancing line. They repair in range while moving. An idle engineer on Automatic checks for damaged allied vehicles, aircraft and completed buildings within 19 units of their edge. If nothing needs repair within eight units, the engineer can move to a repair position up to 12 units from its post. Direct repair orders take priority, followed by damage severity and recent incoming fire.

Train medics from the barracks for 170 credits each. They stay near the infantry ranks and heal wounded allied soldiers on the move. They favor serious injuries and allies under fire, and avoid moving into known enemy range to reach a distant patient. Field service increases their healing by 30%.

Each mobile unit gains XP independently. Damage to mobile units earns 0.18 XP per point and damage to buildings earns 0.055. Damage beyond the remaining shield and hull earns nothing. A kill adds 35 XP. A completed capture awards 35 XP to each friendly unit inside the ring. Defending an already secure site awards no passive XP.

Repair crews earn 0.35 XP per HP restored. Interceptions grant 12 XP. A disruption grants 7 XP per newly jammed target, up to 28 per use. A projected barrier grants its source 0.2 XP per point it absorbs. Promotions increase damage, shorten the interval between support actions and reduce incoming damage. XP caps at 500 and resets with each new match.

When a unit comes under fire, compatible allies within 16 units receive an alert. Units remember each attacker for four seconds, giving priority to their own attackers over threats to allies. Idle responders can travel up to 24 units from their post to assist. Move and retreat orders let units return fire in range while following their route. An idle unit on Automatic can approach a recent attacker outside its range, subject to its movement limits and relay duty. Once the attacker disappears, only the last firing position guides the response. An explicit target takes priority. Hold position prevents pursuit. Passive units wait for a designated target. Advance pauses the group on contact and resumes as the fight clears.

## War assets

Choose an asset and left-click a destination on the battlefield or minimap. Right-click or press Esc to cancel. The [player guide](README.md#war-assets) describes the controls for each ability.

- **Orbital strike** gives both teams six seconds to react. At impact, any defending mobile unit with a footprint intersecting the 10-unit blast radius is exposed. Human defenders lose every exposed mobile unit, including both co-op armies and either side in versus. For AI defenders, one roll gives all exposed mobile units a 50% chance to escape together. Otherwise the strike destroys half of them at random, rounding up. Shields and cover do not change the outcome. Enemy buildings take 480 damage before Fortification. The attacking team is safe. The uplink needs 20 powered seconds for the initial charge, then 120 powered seconds between uses.
- **Citadel shield** is available immediately for 1,200 credits. After a two-second descent it protects friendly ground units, aircraft and buildings whose centers lie within 22 map units. The dome absorbs normal fire up to 6,000 HP for 45 seconds, including the entire hit that depletes it. Orbital damage bypasses it. The shared 90-second cooldown begins on purchase.
- **Warp** moves selected, ready Sky dreadnoughts after a 1.6-second charge, even into fog. Jumping removes those ships from their planned routes. The ships cannot fire while charging or during the 0.9-second recovery. Each ship recharges independently for 45 seconds from the order.

## Planning routes and construction

Save a group with Shift + 1–9 or Ctrl + 1–9. Tap the digit to select it or double-tap to center on a surviving member.

For a coordinated opening, send a small independent group to the center. Plot two other routes toward the outer relays with ownership of Relay 1 as the condition. Both depart on capture. If the center stalls, **Go now** releases the groups. A contested but still owned relay satisfies the plan condition. Only uncontested sites pay and count toward victory.

Blueprints save repeated placement work. Paying the full cluster cost at once can delay research or training. Place a reactor first if the current power reserve cannot support the whole blueprint. With supply links enabled, a broken chain slows affected production and research to 55%. A simultaneous power deficit reduces that to 24.75% before other modifiers. Restoring the link can be cheaper than replacing the isolated producer.

## Computer opponents

Difficulty changes planning frequency, patrol sizes, wave timing and production targets. Skirmish starts with equal funds at all difficulties. Profiles choose priorities within the same costs, queues and technology requirements. The AI can use public objectives and remembers observed enemy units for twelve seconds. It reacts to observed unit classes, can divert defenders and, above Easy, can withdraw damaged vehicles for service.

| Profile | Behavior to watch |
|---|---|
| Balanced strategist | Mixed production and regular patrols |
| Aggressive expansionist | Early pressure at the center and short intervals between waves |
| Fortress builder | Early towers and a larger home reserve |
| Industrialist | A higher depot target and more time before the main push |
| Mobile specialist | Frequent patrols and preference for lightly defended sites |
| Technologist | Early lab, Heavy engineering and advanced vehicles |
| Opportunist | A flank scout and interest in exposed economic buildings |
| Air marshal | Early aircraft and a second strip for parallel production |
| Territory specialist | Frequent relay patrols and waves directed toward enemy territory |

## Campaign objectives

Each story uses classic rules, three relays and a scripted reinforcement dispatch. If the arriving group would exceed the live mobile limit, its cost becomes credits. Losing HQ ends the mission. All acts are selectable. A check mark records each completed act. Forces and research start fresh.

Times below are match times. A hold must be continuous unless the row says **cumulative**. Every relay hold requires uncontested ownership. Protecting an original building tracks that specific building throughout the act.

| Act | Objective | Deadline |
|---|---|---|
| US 1 · Open Channel | Hold one relay for 30 seconds | 2:30 |
| US 2 · Dust Run | Hold center with an APC and engineer inside for 12 seconds | 4:00 |
| US 3 · White Horizon | Destroy the enemy HQ | 8:00 |
| Russia 1 · Cold Storage | Protect the original depot | Survive 2:25 |
| Russia 2 · Rolling Stock | Run three depots and an advanced factory with power for 22 seconds | 4:20 |
| Russia 3 · Twin Beacons | Hold two relays for 68 seconds | 6:30 |
| China 1 · Redundant Grid | Maintain 32 credits per second and nonnegative power for 25 seconds | 2:55 |
| China 2 · Deep Listen | Keep radar online and hold center for 35 seconds | 4:25 |
| China 3 · The Last Copy | Run a powered uplink and hold two relays for 60 seconds **cumulative** | 7:00 |
| Japan 1 · Last Departure | Protect the original airstrip | Survive 2:40 |
| Japan 2 · High Survey | Keep two aircraft flying over center for 22 seconds **cumulative** | 4:15 |
| Japan 3 · Silent Approach | Destroy the original enemy factory and airstrip | 6:40 |
| Alien 1 · First Syntax | Finish three upgrades, then run a powered lab for 16 seconds | 3:45 |
| Alien 2 · Echo Path | Hold each of the three relays for 25 seconds **cumulative** per site | 5:20 |
| Alien 3 · Common Ground | Finish Advanced optics and Self repair, then hold center for 55 seconds | 7:20 |

## Learning from the result

Use Key moments to find a shift in army value, then compare income and production on either side of it. Army value is the full replacement price of surviving mobile units. Lost value includes structures. Idle time sums across completed production buildings, so it can exceed match duration. An airstrip with an empty queue counts as idle. Economy's majority total adds all intervals together. The victory clock requires a single uninterrupted interval.

Match review uses periodic samples. It can show when a group moved or a lead changed within a sampling interval. It cannot reconstruct individual inputs or establish the cause of a loss. Use repeated scenarios before changing balance.
