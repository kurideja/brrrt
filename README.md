# Brrrt

Brrrt turns Chrome’s new tab into a spatial notebook. The atlas gives notes, clipboard clips, to-dos, and beacons a place on the map. The map and its contents stay on the device.

## Load the extension

1. Run `pnpm install --frozen-lockfile`, then `pnpm build`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select `build/chrome-mv3-prod`.

If Brrrt is already loaded from that folder, click **Reload** on its extension card and open a fresh tab. Keep the same extension ID to retain your IndexedDB data.

## Use the map

- Drag the map or the space around it to pan, including at the widest zoom. Middle-button drag pans while Select mode is active. You can pull nodes out from behind an open Notes drawer. Use the wheel or trackpad to zoom at the pointer, or use the controls at the bottom right. The map supports arrow keys and plus or minus when focused. New tabs reopen the last map location and zoom.
- Double-click empty terrain to place a note, clip, or beacon. The fading terrain and the screen edge leave a margin around new placements. Items created from the toolbar use the map center or the nearest placeable area.
- Map pieces show their labels and image clips show thumbnails. The area around a beacon shows which items count as nearby in search and the clip list. Add an item’s context in its details to distinguish similar clips.
- **Quick paste** creates a clip marker. Click it to copy or open, double-click or right-click to configure, and drag it to move. The Clipboard drawer also accepts image and audio files.
- Open **Notes** and click **+**. A new editor tab and a building appear together. Pick a building sprite, paste images or GIFs into the editor, and drag the building around the map. Discard a note with its tab’s **×** or a middle click. Use **Undo discard** or restore it from **Discarded**.
- Use **Locate** to center an existing clip or note. Drag the piece itself to move it. Press **V** or click **Select** to pick several pieces by clicking or dragging a box. Drag any selected piece to move them together and return to normal clicks. Press Escape to exit Select mode without moving anything.
- Click **Beacon**, name the place, and pick a spot on the map. Beacon labels remain visible when zoomed out. Click a beacon to see its coverage, use its details button to edit the label, or drag it to move it.
- Use the **Atlas** picker to switch between **Airfield & ATC** and **Field Expedition**. Each atlas applies its own terrain, sprites, and default to-do area. Notes, clips, and beacons retain their coordinates. The **Theme** picker controls the UI appearance.
- Drag any to-do or connecting line to move the whole chain. Click a to-do to open it. With its label focused, use the arrow keys to move the chain.
- Select a single note or clip to choose one of the atlas’s three sprites. Select any single node to choose a highlight color from the map palette.
- Search across clips, notes, tasks, and beacons. Select a result to center it on the map.

Text, media, and piece positions are stored in IndexedDB. Run `pnpm typecheck` to check the source.

## Contribute a theme

- Add a folder under `assets/atlas/` with an `atlas.json` file and WebP assets. Use `terrain.webp`, `beacon.webp`, `task.webp`, `clip.webp`, and `note.webp`. Clips and notes also need `-alternate.webp` and `-compact.webp` variants. The build discovers the folder automatically.
- The folder name is the stable atlas ID. Set `title`, `surround.light`, `surround.dark`, and three hex colors in `highlights`, in variant order. Optional `spriteTitles` name the sprite previews, and optional `tasks` places the default to-do area. An optional `ui.light` or `ui.dark` object overrides UI tokens such as `accent`, `active-edge`, and `panel` for this atlas. See `assets/atlas/airfield/atlas.json` for a complete scene.
- The shared map canvas is 3520 × 2156 world units with its origin at the center. Keep distinctive landmarks toward the interior so they remain visible through the edge fade. Bake scenery motion into a seamless animated `terrain.webp`. Its first frame also serves as the still map for reduced motion.
- For a UI theme, register its ID, display name, and light or dark color scheme in `lib/theme.ts`. Define its color tokens in `components/Cockpit/cockpit.css` under `.village[data-theme="your-id"]`. The picker and system color scheme handling use the registry.
