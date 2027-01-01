# Play with a friend

Two people can fight as allies against the AI or play a 1 vs 1 match. Both players need the same server address and a six-character room code. The Windows desktop build and a desktop browser with WebGL 2 can join the same game.

## Internet play

Open **[Riftline multiplayer](https://riftline.129-225-73-191.sslip.io/#multiplayer)** or select **Play latest online** in the desktop lobby, then **Multiplayer**. Skip to step 3 below. The live server handles the connection for both players.

For a private server of your own, start at step 1.

1. In the Windows release choose **Multiplayer → Open host manager → Internet → Start internet host**. Use **Open game** in the host window, or **Copy address** for the desktop app. Keep the host window open until the match ends. You can also use a deployed [game server](DEPLOY.md).
2. If you copied the address, paste it into **Multiplayer → Connect to server**. Choose **Match rules** before creating a room to adjust the victory condition, weather or supply links.
3. In **Multiplayer**, choose **Your faction** and either **Co-op vs AI** or **1 vs 1**. For co-op, choose the enemy faction and difficulty. Review the map, then select **Create room**.
4. Choose **Copy invite** and share the link privately. Your friend can open the link in a browser or paste it into **Connect to server**. They choose their own faction and select **Join**. If joining from the server lobby, they can enter the room code manually.

The match clock waits for both maps to load. Allow up to two minutes on slower systems.

**Both clients and the host need v1.0.10 with protocol 14.** The [Windows host manager](Host/README.md#automatic-host-updates) checks for updates when opened. Finish any active match before reopening it.

## Co-op

The allied team shares a limit of five supply depots, ten rocket turrets and ten laser turrets. Unfinished sites count. The enemy team has the same building and army limits.

In Hard co-op, the host keeps a separate local history of completed co-op matches. The room shares seven percentages with both players at setup so the AI uses the same opening. They describe the unit mix it spotted, early pressure and activity in three relay lanes. Solo history stays on the device. The AI updates its decisions as it scouts both armies.

Each player starts with their own troops, barracks, factory, airstrip and depot around a shared command center. For example, the US and Japan can play together against the Alien AI. You share credits, income, power, research, doctrines, relay ownership, sight and a 65-unit limit. You each control your own camera, selection, hotkeys and control groups.

- Cyan marks your force. Violet marks your partner. **Army** selects your own troops. Double-click a unit to select its class in that commander's force. Click or drag to select either or both armies. The latest order for a given unit takes priority.
- To [pilot a unit](README.md#first-person-control), select one of your own troops and press **V**. You and your partner can each pilot one unit at a time. Press **Esc** to return to the map. If you continue alone after your partner leaves, you can pilot units from either army.
- The **Units** tab normally uses your own production buildings. Select a partner's production building to train units from their faction. When only one side has a completed producer of a type, both players can use it.
- Both commanders can spend shared credits on a [Citadel shield](README.md#war-assets) and share its cooldown. They also share the orbital uplink. Warp Drive research unlocks jumps for both armies. Each Sky dreadnought has its own cooldown.
- Defend your shared command center and destroy the enemy command center. If your partner leaves while the server is reachable, you can continue against the AI. **Army** then selects both forces.

## 1 vs 1

The host starts in the southwest and the guest starts in the northeast. Each player begins with the same resources. Destroy the opposing command center to win. Leaving a live duel concedes the match.

## Maps, controls and connection

Both modes support Grassland, Desert, Tundra and all 12 generated regions. For a generated map, the host opens **Map Studio**, chooses a region and settings, then selects **Use map**. Choose that region under **Host map**. The guest loads the same region, seed, size, season, income, lighting and weather. To make a customized map eligible, use **Events → Reset economy** if enabled and remove timed events. In **Brush**, enable mirroring and clear any edits. Sandbox maps are for solo play.

Generated multiplayer maps use 2,500 credits per team, an exchange reserve of 180, zero rare deposits and ground damage with wreck salvage enabled. With **Relay control** enabled, holding a majority of relays continuously for 90 seconds also wins. Losing the majority resets the timer.

Select your army and use **Orders** to choose a stance or formation, plan routes or deploy a saved base layout. Each player keeps a local layout library. If credits, power or space are insufficient when a layout order takes effect, the whole placement is declined. An order issued directly to a unit overrides its route in a plan.

Select units and press **Shift + 1–9** or **Ctrl + 1–9** to save a group on your computer. Tap the digit to recall the group or double-tap to center on it. These shortcuts leave your partner's group assignments intact.

For **War assets**, choose the action and left-click either the battlefield or minimap. Right-click or press **Esc** to cancel.

After a six-second warning, an orbital strike destroys every mobile unit whose footprint touches the 10-unit blast zone at impact. Both armies are at risk. Shields, bunkers, rank and cover offer no protection. Enemy buildings take 480 base damage before Fortification. Friendly buildings are exempt.

The menu keeps the match running. If network contact drops briefly, leave the page open while it retries. After about 24 seconds without contact, the server marks the disconnected player as gone. Closing or refreshing the page abandons your seat. Multiplayer has no persistent saves or late joins.

Hover over the connection indicator to see the latest simulation tick and the latest tick verified by both players. Both clients simulate 20 ticks per second, compare map signatures for generated maps and check match state after the first tick and every five seconds. A mismatch stops the match. Refresh both windows and create a new room if the versions or simulations differ.

## Play on one computer or a trusted LAN

In the Windows host manager select **Local test** for two windows on the same computer or **Private LAN** to play across your home network. After starting the LAN host, the optional firewall control can allow access from the private network until you stop hosting.

From a full game folder with Python 3.9 or newer, run `python LAN.py`. Type **LAN** and press Enter to allow access from the local network. The host browser opens automatically. Your friend opens the network address printed in the terminal in a browser and joins with the room code. For two browser windows on one computer, press Enter without typing LAN, then open the same address in a second window.

Use `python LAN.py --lan --port 3051` for a specific LAN port or `python LAN.py --local` for this computer only. Close the terminal or press Ctrl+C to stop hosting. The local server uses plain HTTP. Use the HTTPS hosting options for internet play. Room codes are intended for private games between trusted friends.
