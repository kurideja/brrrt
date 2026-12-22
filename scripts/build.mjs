import { cp, copyFile, mkdir, rm } from 'node:fs/promises';
import { basename } from 'node:path';
import { build } from 'esbuild';
import { readAtlasConfigs } from './atlas-configs.mjs';

const target = process.argv[2] ?? 'extension';
if (target !== 'extension' && target !== 'web') {
  throw new Error(`Unknown build target: ${target}`);
}

const isExtension = target === 'extension';
const output = isExtension ? 'build/chrome-mv3-prod' : 'build/web';
const bundleDirectory = isExtension ? `${output}/tabs` : output;
const htmlEntry = isExtension ? `${bundleDirectory}/custom.html` : `${output}/index.html`;
const atlases = (await readAtlasConfigs()).filter(atlas => atlas.id === 'rigging-bench');
if (!atlases.length) throw new Error('Missing Rigging Bench atlas');

await rm(output, { recursive: true, force: true });
await build({
  entryPoints: ['tabs/custom.tsx', 'tabs/theme-startup.ts'],
  outdir: bundleDirectory,
  bundle: true,
  minify: true,
  external: ["/assets/atlas/*"],
  define: {
    'process.env.NODE_ENV': '"production"',
    __BRRRT_ATLASES__: JSON.stringify(atlases),
  },
});

await mkdir(`${output}/assets`, { recursive: true });
await Promise.all([
  copyFile('tabs/custom.html', htmlEntry),
  cp('assets/atlas/rigging-bench', `${output}/assets/atlas/rigging-bench`, {
    recursive: true,
    filter: (source) => !basename(source).startsWith('.') && !source.endsWith('-motion.webp'),
  }),
  copyFile('assets/icon.png', `${output}/assets/icon.png`),
]);

if (isExtension) await copyFile('manifest.json', `${output}/manifest.json`);
