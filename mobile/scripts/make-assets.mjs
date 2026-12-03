// Builds assets/icon.png and the splash screens from frontend/logo.png, so the
// repo needs no binary files checked in. Runs in CI before @capacitor/assets.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const LOGO = join(import.meta.dirname, '..', '..', 'frontend', 'logo.png');
const OUT = join(import.meta.dirname, '..', 'assets');
const NAVY = { r: 1, g: 29, b: 97, alpha: 1 };

await mkdir(OUT, { recursive: true });

async function plate(size, logoScale, name) {
  const inner = Math.round(size * logoScale);
  const logo = await sharp(LOGO).resize(inner, inner, { fit: 'inside' }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: NAVY } })
    .composite([{ input: logo, gravity: 'centre' }])
    .flatten({ background: NAVY })   // App Store icons must have no transparency
    .png()
    .toFile(join(OUT, name));
  console.log('wrote', name, size + 'x' + size);
}

await plate(1024, 0.70, 'icon.png');
await plate(2732, 0.28, 'splash.png');
await plate(2732, 0.28, 'splash-dark.png');
