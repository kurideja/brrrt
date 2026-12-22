# Brrrt — Spatial Notebook

Brrrt turns Chrome’s new tab into a spatial notebook. The atlas gives notes, clipboard clips, to-dos, and beacons a place on the map. The map and its contents stay on the device.

## Load the extension

1. Run `pnpm install --frozen-lockfile`, then `pnpm build`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select `build/chrome-mv3-prod`.

If Brrrt is already loaded from that folder, click **Reload** on its extension card and open a fresh tab. Keep the same extension ID to retain your IndexedDB data.

## Deploy the website

Run `pnpm build:web` to build the standalone Notebook in `build/web`. Serve that directory at the root of a website. The hosted Notebook keeps its own local data in the browser, and clipboard access follows the browser’s site permissions.

In Vercel, import this Git repository or connect it to your existing project. Use the repository root as the **Root Directory**, and select the branch you want to use for production. Leave **Install Command** on automatic and set `ENABLE_EXPERIMENTAL_COREPACK=1` for Preview and Production so Vercel uses the pnpm version pinned in `package.json`. The checked-in `vercel.json` selects the **Other** framework preset, runs `pnpm build:web`, and serves `build/web`. Deploy or redeploy the project after these files reach the production branch.

GitHub Actions checks both builds on pushes and pull requests.

## Package for the Chrome Web Store

Run **Chrome Web Store** from GitHub Actions and download the **chrome-web-store** artifact from the run summary. It contains the upload ZIP, the listing title and descriptions, two 1280 × 800 screenshots with sample content, the 128 × 128 icon, and a 440 × 280 promo tile. The same workflow builds the artifact for version tags such as `v0.0.2`, which must match `manifest.json`.

Create the item and upload its first ZIP in the Chrome Web Store Developer Dashboard. Fill in the listing and privacy fields there. Use the dashboard for later changes to listing text and images too. [Chrome Web Store API documentation](https://developer.chrome.com/docs/webstore/api)

To enable automatic submission for later versions, [authorize a service account](https://developer.chrome.com/docs/webstore/service-accounts), then add these repository settings under **Settings → Secrets and variables → Actions**.

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `CHROME_WEB_STORE_PUBLISHER_ID` | Publisher ID from the Developer Dashboard |
| Variable | `CHROME_WEB_STORE_EXTENSION_ID` | Item ID from the Developer Dashboard |
| Secret | `CHROME_WEB_STORE_SERVICE_ACCOUNT` | Service account credentials JSON |
| Variable | `CHROME_WEB_STORE_AUTO_PUBLISH` | `true` |

With publishing enabled, push a matching version tag to submit the ZIP for review. Chrome publishes the update after it passes review. Increment the manifest version for every submission. The manual workflow always builds an artifact for review.

## Use the map

- Drag the map or the space around it to pan, including at the widest zoom. Middle-button drag pans while Select mode is active. You can pull nodes out from behind an open Notes drawer. Use the wheel or trackpad to zoom at the pointer, or use the controls at the bottom right. The map supports arrow keys and plus or minus when focused. New tabs reopen the last map location and zoom.
- Double-click empty terrain to place a note, clip, or beacon. The fading terrain and the screen edge leave a margin around new placements. Items created from the toolbar use the map center or the nearest placeable area.
- Short paper labels appear beneath markers where space permits. Click or keyboard-focus a marker to see its preview and controls. Click empty terrain or press Escape to dismiss the card. Use **Labels** to hide or restore titles. The notebook remembers that choice. Beacon names stay visible even when Labels is off. They take priority over other captions and task numbers. Where markers overlap, point near the center of the one you want. Click the zoom percentage to fit the map.
- **Quick paste** creates a clip marker. Click it to select, double-click to copy, right-click to configure, and drag to move. Double-click an audio clip to open its player. The Clipboard drawer also accepts image and audio files.
- Open **Notes** and click **+**. A new editor tab and a building appear together. Pick a building sprite, paste images or GIFs into the editor, and drag the building around the map. Discard a note with its tab’s **×** or a middle click. Use **Undo discard** or restore it from **Discarded**.
- Click a marker to select it. Double-click a note to open it. With a marker focused, press Enter to run its primary action or Space to select it.
- Use **Locate** to center an item. Drag a piece or select **Move**, then click a destination on the map or use the arrow keys and press Enter. Press **V** or click **Select** to pick several pieces by clicking or dragging a box. Move them together with **Move** or by dragging any selected piece. Press Escape to cancel a move or exit Select mode.
- Choose **Place beacon**, pick a spot on the map, and name it. Beacon labels and fields remain visible at every zoom level. Click a beacon to highlight nearby items, double-click it to search by name, or right-click to rename it.
- This build includes Rigging Bench. The theme button cycles through System, Light, and Dark. Reduced motion disables camera easing, momentum, and workbench parallax.
- Drag any to-do or connecting line to move the whole chain. Double-click a to-do to mark it done. With its label focused, use the arrow keys to move the chain.
- Select a single note or clip to choose one of the atlas’s three sprites. Select any single node to choose a highlight color from the map palette.
- Search across clips, notes, tasks, and beacons. Click a result or press Enter to copy a text or image clip or open another result. Use **Locate** to center it on the map.

Text, media, and piece positions are stored in IndexedDB. Run `pnpm typecheck` to check the source.

## Test map rendering

The WebGL 2 renderer draws the board, visible marker sprites and signed distance field text on a viewport-sized canvas. A screen-space grid prevents labels from overlapping. Interactive controls mount on demand. Focus the map and use Tab or Shift+Tab to move between markers. If WebGL is unavailable or loses its context, the map switches to DOM artwork and controls.

Run `pnpm exec playwright install chromium` once for the extension test. Run `pnpm build && node scripts/test-map.mjs` to check a new tab in a temporary Chromium profile. With Chrome installed, run `pnpm build:web && node scripts/zoom-benchmark.mjs` to sample animation frame intervals with 500 notes and clips. Set `ITEMS` to change the count, `SPREAD=5` for wider spacing, `DELTA=14` for deeper zoom or `UNCAPPED=1` to disable Chrome’s frame limiter. The benchmark checks the submitted label rectangles for overlap and reports callback intervals. It cannot measure display refresh or GPU presentation.

## Contribute a theme

In Codex, open this repository and say “I want to generate an atlas inspired by a botanical field station,” or invoke `$create-atlas` with your own theme. The [atlas skill](.agents/skills/create-atlas/SKILL.md) turns the inspiration into a board, workbench, and sprites and validates the finished atlas.

- Add a folder under `assets/atlas/` with an `atlas.json` file and WebP assets. Use `terrain.webp`, `beacon.webp`, `task.webp`, `clip.webp`, and `note.webp`. Clips and notes also need `-alternate.webp` and `-compact.webp` variants. The build validates all folders and packages only Rigging Bench.
- The folder name is the stable atlas ID. Set `title`, `surround.light`, `surround.dark`, and three hex colors in `highlights`, in variant order. Optional `spriteTitles` name the sprite previews, and optional `tasks` places the default to-do area. An optional `ui.light` or `ui.dark` object overrides UI tokens such as `accent`, `active-edge`, and `panel` for this atlas. See `assets/atlas/radio-outpost/atlas.json` for a complete scene.
- The shared map canvas is 7040 × 4312 world units with its origin at the center. Keep distinctive landmarks and nearby placement space toward the interior. Bake scenery motion into a seamless animated WebP. The first frame serves as the still map for reduced motion. The optional `terrain` field in `atlas.json` selects a different WebP filename in the atlas folder.
- For a diorama, `terrain` is the board and `dioramaBackdrop` is the workbench. Use optional `dioramaArt.light` and `dioramaArt.dark` objects to override either layer with a `board` or `workbench` WebP path. Each omitted layer falls back to the base file. Appearance follows Light, Dark, or the system setting in System mode.
- Existing `boardMotion` and `workbenchMotion` fields are preserved in atlas configurations. This build uses still artwork.
- For a UI theme, register its ID, display name, and light or dark color scheme in `lib/theme.ts`. Define its color tokens in `components/Notebook/notebook.css` under `.notebook[data-theme="your-id"]`. The picker and system color scheme handling use the registry.
