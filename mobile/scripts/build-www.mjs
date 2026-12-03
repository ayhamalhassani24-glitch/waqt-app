// Builds ios/www from ../frontend: the whole site ships inside the app, so it
// opens and works offline. Only the API is called over the network.
// Run: npm run www   (automatically part of npm run sync)
import { readdir, mkdir, copyFile, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';

const SRC = join(import.meta.dirname, '..', '..', 'frontend');
const OUT = join(import.meta.dirname, '..', 'www');
const EXTRA = join(import.meta.dirname, '..', 'www-extra');

// The service worker and the "Install WAQT" prompt are for the website only.
const SKIP = new Set(['sw.js']);

async function walk(dir, base = '') {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await walk(join(dir, e.name), rel)));
    else out.push(rel);
  }
  return out;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const files = await walk(SRC);
for (const rel of files) {
  if (SKIP.has(rel)) continue;
  const dest = join(OUT, rel);
  await mkdir(dirname(dest), { recursive: true });
  if (rel.endsWith('.html')) {
    let html = await readFile(join(SRC, rel), 'utf8');
    // no service worker inside the app: the files are already local
    html = html.replace("if('serviceWorker' in navigator)", "if(false)");
    // mark the document as the native app and load the native bridge last
    html = html.replace('<html', '<html data-waqt-native="ios"');
    if (!html.includes('native.js')) {
      html = html.replace(/<\/body>/i, '  <script src="native.js"></script>\n</body>');
    }
    await writeFile(dest, html);
  } else {
    await copyFile(join(SRC, rel), dest);
  }
}

for (const rel of await walk(EXTRA)) {
  const dest = join(OUT, rel);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(join(EXTRA, rel), dest);
}

const n = (await walk(OUT)).length;
console.log(`www built: ${n} files from frontend/ + www-extra/`);
await stat(join(OUT, 'index.html'));
