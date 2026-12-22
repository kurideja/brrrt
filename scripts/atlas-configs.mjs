import { access, readFile, readdir } from 'node:fs/promises';

const root = 'assets/atlas';
const files = [
  'beacon.webp', 'task.webp',
  'clip.webp', 'clip-alternate.webp', 'clip-compact.webp',
  'note.webp', 'note-alternate.webp', 'note-compact.webp',
];

const isColor = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTerrainPath = (value) => typeof value === 'string' && /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(value);
const isList = (value, check) => Array.isArray(value) && value.length === 3 && value.every(check);
const uiTokens = new Set([
  'accent', 'primary', 'primary-hover', 'on-primary', 'active', 'active-edge',
  'panel', 'surface', 'ink', 'muted', 'line', 'edge', 'hover',
]);

export async function readAtlasConfigs() {
  const entries = await readdir(root, { withFileTypes: true });
  const ids = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.')).map((entry) => entry.name).sort();
  const configs = await Promise.all(ids.map(async (id) => {
    const folder = `${root}/${id}`;
    const path = `${folder}/atlas.json`;
    const config = JSON.parse(await readFile(path, 'utf8'));
    const invalid = (field) => { throw new Error(`${path}: invalid ${field}`); };

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) invalid('folder name');
    if (!isText(config?.title)) invalid('title');
    const terrain = config.terrain ?? 'terrain.webp';
    if (!isTerrainPath(terrain)) invalid('terrain');
    if (config.surfaceDetail !== undefined && !isTerrainPath(config.surfaceDetail)) invalid('surfaceDetail');
    if (config.rockDetail !== undefined && !isTerrainPath(config.rockDetail)) invalid('rockDetail');
    if (config.diorama !== undefined && typeof config.diorama !== 'boolean') invalid('diorama');
    const dioramaBackdrop = config.dioramaBackdrop;
    if (dioramaBackdrop !== undefined && (!config.diorama || !isTerrainPath(dioramaBackdrop))) invalid('dioramaBackdrop');
    const artFiles = [];
    if (config.dioramaArt !== undefined) {
      const art = config.dioramaArt;
      if (!config.diorama || !art || typeof art !== 'object' || Array.isArray(art)) invalid('dioramaArt');
      for (const [scheme, layers] of Object.entries(art)) {
        if (!['light', 'dark'].includes(scheme) || !layers || typeof layers !== 'object' ||
            Array.isArray(layers)) invalid(`dioramaArt.${scheme}`);
        for (const [layer, file] of Object.entries(layers)) {
          if (!['board', 'workbench', 'boardMotion', 'workbenchMotion'].includes(layer) || !isTerrainPath(file)) {
            invalid(`dioramaArt.${scheme}.${layer}`);
          }
          artFiles.push(file);
        }
        if (layers.workbenchMotion && !layers.workbench && !dioramaBackdrop) invalid(`dioramaArt.${scheme}.workbenchMotion`);
      }
    }
    if (config.spriteAtlas !== undefined && !ids.includes(config.spriteAtlas)) invalid('spriteAtlas');
    const terrainOverview = config.terrainOverview;
    if (terrainOverview !== undefined && !isTerrainPath(terrainOverview)) invalid('terrainOverview');
    const overlay = config.panoramaOverlay;
    if (overlay !== undefined && (!overlay || terrainOverview || !isTerrainPath(overlay.file) ||
        ![overlay.x, overlay.y, overlay.width, overlay.height].every(Number.isFinite) ||
        overlay.x < 0 || overlay.y < 0 || overlay.width <= 0 || overlay.height <= 0 ||
        overlay.x + overlay.width > 1 || overlay.y + overlay.height > 1)) invalid('panoramaOverlay');
    const postcardFrame = config.postcardFrame;
    if (config.diorama && (terrainOverview || overlay || postcardFrame)) invalid('diorama terrain');
    if (postcardFrame !== undefined && (!terrainOverview || typeof postcardFrame !== 'string' ||
        !/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(postcardFrame))) invalid('postcardFrame');
    if (!isColor(config.surround?.light) || !isColor(config.surround?.dark)) invalid('surround colors');
    if (!isList(config.highlights, isColor)) invalid('highlights (expected three hex colors)');
    if (config.default !== undefined && typeof config.default !== 'boolean') invalid('default');
    for (const [role, titles] of Object.entries(config.spriteTitles ?? {})) {
      if (!['clip', 'note'].includes(role) || !isList(titles, isText)) invalid(`spriteTitles.${role}`);
    }
    for (const [scheme, colors] of Object.entries(config.ui ?? {})) {
      if (!['light', 'dark'].includes(scheme) || !colors || typeof colors !== 'object' ||
          Object.entries(colors).some(([token, value]) => !uiTokens.has(token) || !isColor(value))) invalid(`ui.${scheme}`);
    }
    if (config.tasks && (!Number.isFinite(config.tasks.origin?.x) ||
        !Number.isFinite(config.tasks.origin?.y) || !Number.isInteger(config.tasks.columns) ||
        config.tasks.columns < 1 || config.tasks.columns > 12)) invalid('tasks');

    await Promise.all([
      ...[terrain, terrainOverview, config.surfaceDetail, config.rockDetail, postcardFrame, overlay?.file, dioramaBackdrop].filter(Boolean).map((file) => access(`${folder}/${file}`)),
      ...artFiles.map((file) => access(`${folder}/${file}`)),
      ...files.map((file) => access(`${root}/${config.spriteAtlas ?? id}/${file}`)),
    ]);
    return { ...config, id };
  }));
  if (!configs.length) throw new Error(`No atlas configurations in ${root}`);
  if (configs.filter((config) => config.default).length > 1) throw new Error('Only one atlas can be the default');
  return configs;
}
