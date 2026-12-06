# Brrrt vocabulary

Brrrt is a **spatial notebook** for Chrome’s new tab. Use the same vocabulary in filenames, identifiers, CSS classes, UI copy, accessibility labels, and documentation.

| Concept | Use |
| --- | --- |
| The whole extension interface | **Notebook**. The root component is `Notebook` and the root CSS class is `.notebook`. |
| The selectable scene | **Atlas**. The **map** is the surface users pan, zoom, and place items on. **Terrain**, **board**, and **workbench** refer to the atlas artwork and its layers. |
| A saved record and its map representation | **Item** for a record in lists, search, or storage. **Node** when referring to its place on the map or its shared controls. A **marker** is the visible map representation, and a **sprite** is its artwork. The renderer uses `Piece` and `.map-piece`. |
| Content types | **Note**, **clipboard clip** (or **clip**), **to-do**, and **beacon**. Use **To-dos** in UI labels and `task` in code. Use **task chain** for linked to-dos on the map. |
| Interface regions | **Toolbar**, **Notes drawer**, **Clipboard drawer**, **To-dos drawer**, and **clip details**. Follow existing names such as `NotesDrawer`, `TasksDrawer`, `ClipDetails`, and `.notebook-toolbar`. |
| Actions | **Place** an item on the map, **Locate** it to center the view, **Move** it to change its position, and **Discard** or **Restore** it. |

Keep shared names independent of an individual atlas. Aviation, village, racing, and other scene-specific language belongs in atlas titles, artwork, and sprite labels. Retired shared names include `Cockpit`, `.village`, `Dock`, and `TaskLane`.

Renaming code should preserve persisted identifiers and atlas configuration fields for existing installs. For example, the task chain still uses the stored `task-track` key, and atlas definitions still use `terrain`. Update imports, CSS selectors, DOM queries, and documentation together when changing a source name.

See [the README](README.md) for user-facing language and [the Notebook components](components/Notebook/) for source conventions.
