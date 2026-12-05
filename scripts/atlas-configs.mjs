import { access, readFile, readdir } from 'node:fs/promises';

const root = 'assets/atlas';
const files = [
  'terrain.webp', 'beacon.webp', 'task.webp',
  'clip.webp', 'clip-alternate.webp', 'clip-compact.webp',
  'note.webp', 'note-alternate.webp', 'note-compact.webp',
];

const isColor = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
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

    await Promise.all(files.map((file) => access(`${folder}/${file}`)));
    return { ...config, id };
  }));
  if (!configs.length) throw new Error(`No atlas configurations in ${root}`);
  if (configs.filter((config) => config.default).length > 1) throw new Error('Only one atlas can be the default');
  return configs;
}
