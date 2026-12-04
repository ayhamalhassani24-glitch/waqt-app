// Renders every icon and splash the stores need from one source of truth:
// frontend/logo.svg. Nothing binary lives in the repo, and the app can never
// drift from the website.
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'assets');
const SRC = join(import.meta.dirname, '..', '..', 'frontend', 'logo.svg');
const FIELD = '#090D22';

const svg = await readFile(SRC, 'utf8');
// iOS and Android apply their own corner mask and reject icons that bring one.
const square = svg.replace('rx="114"', 'rx="0"');

await mkdir(OUT, { recursive: true });

async function plate(source, size, name, pad = 0) {
  const inner = Math.max(1, Math.round(size * (1 - pad * 2)));
  const art = await sharp(Buffer.from(source), { density: 900 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: FIELD } })
    .composite([{ input: art, gravity: 'centre' }])
    .png()
    .toFile(join(OUT, name));
  console.log('wrote', name, `${size}x${size}`);
}

await plate(square, 1024, 'icon.png');
await plate(square, 512, 'play-icon-512.png');
// Android crops adaptive icons to a circle, so the mark sits inside a safe zone.
await plate(square, 1024, 'icon-foreground.png', 0.17);
// Splash: the mark small on a field of deep navy.
await plate(square, 2732, 'splash.png', 0.36);
await plate(square, 2732, 'splash-dark.png', 0.36);
