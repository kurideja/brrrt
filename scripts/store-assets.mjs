import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const extension = resolve('build/chrome-mv3-prod');
const output = resolve('build/chrome-web-store');
const manifest = JSON.parse(await readFile(join(extension, 'manifest.json'), 'utf8'));
const iconPath = join(extension, manifest.icons['128']);

await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(join(output, 'title.txt'), manifest.name + '\n'),
  writeFile(join(output, 'short-description.txt'), manifest.description + '\n'),
  copyFile('store/description.txt', join(output, 'description.txt')),
  copyFile(iconPath, join(output, 'icon.png')),
]);

const profile = await mkdtemp(join(tmpdir(), 'brrrt-store-'));
let context;

try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    executablePath: process.env.BRRRT_CHROME_PATH,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
    viewport: { width: 1280, height: 800 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const session = await context.browser().newBrowserCDPSession();
  const { id } = await session.send('Extensions.loadUnpacked', { path: extension });
  await session.detach();

  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`chrome-extension://${id}/tabs/custom.html`);
  await page.getByRole('combobox', { name: 'Atlas', exact: true }).selectOption('radio-outpost');

  await page.getByRole('button', { name: 'To-dos', exact: true }).click();
  for (const task of ['Check the aerial', 'Log the evening signal', 'Send the field report']) {
    await page.getByRole('textbox', { name: 'New task' }).fill(task);
    await page.getByRole('button', { name: 'Add task' }).click();
    await page.getByRole('button', { name: `Mark ${task} done` }).waitFor();
  }
  await page.getByRole('button', { name: 'Mark Check the aerial done' }).click();
  await page.getByRole('button', { name: 'Close to-dos' }).click();

  const map = page.locator('.map-surface');
  const addMenu = page.getByRole('group', { name: 'Add to map' });
  await map.dblclick({ position: { x: 515, y: 363 } });
  await addMenu.getByRole('button', { name: 'New note' }).click();
  await page.getByRole('textbox', { name: 'Note title' }).fill('Evening listening log');
  await page.getByRole('textbox', { name: 'Field note' }).fill(
    'Clear skies at the outpost. The strongest signal came in just after sunset.\n\n' +
    'Tomorrow: compare the recording with the previous log and check the aerial before dusk.',
  );
  await page.getByRole('button', { name: 'Close notes' }).click();

  await map.dblclick({ position: { x: 760, y: 338 } });
  await addMenu.getByRole('button', { name: 'Text clip' }).click();
  await page.getByRole('textbox', { name: 'Clip text' }).fill('Receiver settings: 7.1 MHz · narrow filter');
  await page.getByRole('button', { name: 'Save text' }).click();
  await page.getByRole('textbox', { name: 'Clip text' }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Close clipboard' }).click();

  await map.dblclick({ position: { x: 586, y: 470 } });
  await addMenu.getByRole('button', { name: 'Beacon', exact: true }).click();
  const beaconTitle = page.getByRole('textbox', { name: 'Beacon title' });
  await beaconTitle.fill('Listening station');
  await beaconTitle.press('Enter');
  await beaconTitle.waitFor({ state: 'hidden' });
  await map.click({ position: { x: 830, y: 390 } });
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('status').waitFor({ state: 'hidden' });
  await page.mouse.move(2, 799);
  await page.screenshot({ path: join(output, '01-atlas.jpg'), quality: 95, animations: 'disabled' });

  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('textbox', { name: 'Note title' }).waitFor();
  await page.mouse.move(2, 799);
  await page.screenshot({ path: join(output, '02-notes.jpg'), quality: 95, animations: 'disabled' });

  const [board, icon] = await Promise.all([
    readFile(join(extension, 'assets/atlas/radio-outpost/board.webp'), 'base64'),
    readFile(iconPath, 'base64'),
  ]);
  const promo = await context.newPage();
  await promo.setViewportSize({ width: 440, height: 280 });
  await promo.setContent(`<!doctype html><style>
    html { background: #111b2d; }
    body { margin: 0; width: 440px; height: 280px; display: grid; place-items: center;
      background: linear-gradient(#0b152d26, #0b152dc9),
        center / cover no-repeat url(data:image/webp;base64,${board}) #111b2d; }
    img { width: 144px; height: 144px; filter: drop-shadow(0 10px 24px #071125); }
  </style><img src="data:image/png;base64,${icon}" alt="Brrrt">`);
  await promo.screenshot({ path: join(output, 'promo-tile.jpg'), quality: 95 });
} finally {
  try {
    await context?.close();
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}
