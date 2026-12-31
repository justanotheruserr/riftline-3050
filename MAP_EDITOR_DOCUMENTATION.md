# Map Studio

Open [Play.html](Play.html) in a desktop browser, choose **Skirmish → Map Studio** and pick a region from the left column. The large map shows the current seed and edits. The small thumbnails use a fixed seed for comparison.

## Make your first field

1. Select **Braided Reach**. In **World**, set **World seed** to **3050**, choose **Standard**, five relays and **Native**. Keep the four sliders at 100%.
2. In the preview menu, change **Terrain** to **Movement**. Green marks road speed or normal speed, amber means slower travel for vehicles, and coral blocks ground units. Hover over the river and a crossing to compare the numbers.
3. Open **Brush**. Keep **Mirror edits across the center** and **Snap to grid** on. Choose **Causeway**, set the radius to 16 and drag a short line from bank to bank away from the bases. Release to apply and validate both copies. Check the route in Movement.
4. Under **Events**, choose **Display message** at 45 seconds and type "The crossing will slow in 15 seconds." Add a **Weather front** at 60 seconds. Adding a front turns weather on. Use Fixed timing for this example.
5. In **Files**, give the map a name and choose **Save version**. Choose **Playtest**. At 60 seconds compare a ford and your causeway in the Weather layer. The extra crossing penalty applies to the ford. Press **Space → Back to Map Studio** to adjust the draft.

**Use map** selects the validated draft in the lobby. Adjust faction, difficulty and match rules there, then launch. The close button leaves the current selection alone. Click the selected region name in the lobby to reopen Studio.

## World controls

| Setting | Effect |
|---|---|
| World seed, New seed | Enter 1 through 2,147,483,647 or roll another seed. Keep the other settings identical to reproduce a field. |
| Map size | Compact 640 × 432, Standard 1,120 × 756 or Continental 1,600 × 1,080. Existing stamps scale with the map, subject to the radius limits. |
| Relief, Vegetation, Water | Set each to 50–150%. Effects depend on the region. Water widens channels in Braided Reach and adjusts the lava belt in Ember Ring. |
| Relay income | Scales payouts from all captured sites by 50–150%. |
| Neutral sites | Three gives an exchange and two power sites. Five adds a pair of workshops. |
| Season | Vesper Commons, Braided Reach and Orchid Maze offer Native, Wet and Winter. |
| Lighting | Daylight, Dusk or a repeating four-minute cycle. |
| Front strength, Timing | Mild, Normal or Severe. Fixed follows a two-minute schedule. Seeded varies the start and end predictably. Enable **Weather fronts in Match rules** to apply fronts. |

Changing regions or seeds carries your stamps into the new terrain. Use **Clear edits** for a fresh surface. This also clears site moves. Remove events separately with **×**. Switching symmetry reapplies the stored strokes under the new rule. Save a version before experimenting.

## Brush and preview

**Terrain** shows the generated surface. **Elevation** runs from blue lowlands to white peaks. **Foundations** checks a circular footprint of radius 3.5 at each cell center. The game also checks the actual building radius, spacing, nearby units and construction range.

- Drag to paint or click once. Each stroke consumes one or more of the 256 available stamps. Radius ranges from 4 to 80 world units. **Undo** reverses the whole stroke. The history holds 48 changes. Use **Ctrl+Z**, **Ctrl+Y** or **Ctrl+Shift+Z** outside text inputs.
- With the map focused, arrow keys move the inspection point one cell. Hold Shift to move five cells. Press Enter in Brush to stamp.
- Paint Deep water or Steep ground to block travel. Paint a Ford for a slow crossing or Causeway for a fast one. Raise and Lower adjust walkable land. Smooth softens a break in grade. Flatten uses the height at the brush center. Check [terrain values](MAP_DESIGN_DOCUMENT.md#terrain) before building.
- **Relocate a site** moves a numbered relay on click. Mirroring moves its partner by half a turn. Turn off mirroring for a single edit or to move the exchange. Paint roads and clear a landing area yourself when relocating a site. Picking a terrain brush leaves relocation mode.

## Solo economy

Under **Events → Solo economy**, choose **Credits per team** (1,500, 2,500 or 4,000), **Exchange reserve** (90, 180 or 360) and **Rare deposits** (0, 2 or 4). Turning off **Ground damage and wreck salvage** prevents new damage marks and wreck pickups. Rare deposits still work. **Reset economy** restores 2,500 credits, reserve 180, zero deposits and damage on. Any change from these defaults limits the map to solo play.

The preview marks deposits with **$**. A short line points to the true location when a label overlaps a relay. If validation fails, open more space near the relays or choose fewer deposits. During play, scout to reveal a deposit on the minimap and Resources layer. Move a ground unit within five units to collect 150 credits once. If both sides are present, collection waits until only one remains.

## Events and validation

Add up to eight one-time events from 5 to 1,800 whole seconds after launch. A message holds 90 characters. A supply drop grants 200 credits to **each** side. A front lasts 25 seconds and joins any overlapping front. Disabling weather also disables scheduled fronts. Remove and re-add an event to change it. Timers use game time, so pausing a solo match stops the countdown.

**Playtest** and **Use map** unlock when the checks pass. If a start fails, clear and flatten the area around A or B. If a route fails, check both halves of the river or ridge and reconnect the isolated site. Leave a clear circle of radius 6.5 around each relay, at least 18 units between relay centers and 42 from either HQ. A sandbox can retain a starting advantage warning. Missing paths and obstructed bases still block launch.

The A/B counts are candidate building locations. Hover over a relay to compare travel costs from each base. The displayed gap compares paired sites and build samples. See [generation checks](MAP_GENERATION_SPECIFICATION.md#validation) for the thresholds.

## Save, share and play

**Load draft** retrieves the latest browser autosave. Use **Save version** for up to 12 named copies. If browser storage is unavailable, export a file before leaving. **Export JSON** saves the map recipe and weather switch. **Import JSON** accepts a version 1 file up to 128 KiB. Match progress, factions, difficulty and victory rules are separate. Use the in-game pause menu to save a match.

For two players, enable mirroring, clear all edits, remove every event and reset the solo economy. Choose **Use map → Multiplayer**, verify the field and create a room. The host shares the settings automatically. See [Multiplayer](Multiplayer.md).
