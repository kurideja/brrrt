import { cp, copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { readAtlasConfigs } from './atlas-configs.mjs';

const output = 'build/chrome-mv3-prod';

await build({
  entryPoints: ['tabs/custom.tsx', 'tabs/theme-startup.ts'],
  outdir: `${output}/tabs`,
  bundle: true,
  minify: true,
  external: ["/assets/atlas/*"],
  define: {
    'process.env.NODE_ENV': '"production"',
    __BRRRT_ATLASES__: JSON.stringify(await readAtlasConfigs()),
  },
});

await mkdir(`${output}/assets`, { recursive: true });
await Promise.all([
  copyFile('manifest.json', `${output}/manifest.json`),
  copyFile('tabs/custom.html', `${output}/tabs/custom.html`),
  cp('assets/atlas', `${output}/assets/atlas`, { recursive: true }),
  copyFile('assets/icon.png', `${output}/assets/icon.png`),
]);
