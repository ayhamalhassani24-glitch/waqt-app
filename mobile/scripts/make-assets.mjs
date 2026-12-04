// Draws every icon and splash the stores need, from one vector mark.
// Nothing binary lives in the repo: CI renders these before each build.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'assets');
const BLUE = '#2B328C';   // UTAS blue
const ORANGE = '#DD750D'; // UTAS orange

// The mark: blocks of study time running up to a deadline.
// Drawn on a 512 grid, centred, no rounded corners — iOS and Android
// apply their own mask and reject icons that bring their own.
const mark = (scale = 1, bg = BLUE) => {
  const s = (n) => (n - 256) * scale + 256;       // scale about the centre
  const w = (n) => n * scale;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${bg}"/>
  <path d="M${s(71.7)} ${s(192)} L${s(163.8)} ${s(378.9)} L${s(240.6)} ${s(225.3)} L${s(317.4)} ${s(378.9)}"
        fill="none" stroke="#ffffff" stroke-width="${w(51.2)}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${s(317.4)} ${s(378.9)} L${s(397.1)} ${s(185.1)}"
        fill="none" stroke="${ORANGE}" stroke-width="${w(51.2)}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${s(430.1)} ${s(105)} L${s(445.8)} ${s(241.6)} L${s(322.6)} ${s(190.8)} Z" fill="${ORANGE}"/>
</svg>`);
};

await mkdir(OUT, { recursive: true });

async function square(size, scale, name) {
  await sharp(mark(scale), { density: 600 }).resize(size, size).flatten({ background: BLUE }).png().toFile(join(OUT, name));
  console.log('wrote', name, `${size}x${size}`);
}

// App Store and Play store icons: the mark fills the tile.
await square(1024, 1, 'icon.png');
await square(512, 1, 'play-icon-512.png');
// Android adaptive icons crop to a circle, so the mark sits smaller inside.
await square(1024, 0.68, 'icon-foreground.png');

// Splash screens: the mark small on a field of UTAS blue.
for (const name of ['splash.png', 'splash-dark.png']) {
  await sharp({ create: { width: 2732, height: 2732, channels: 3, background: BLUE } })
    .composite([{ input: await sharp(mark(1, BLUE), { density: 600 }).resize(760, 760).png().toBuffer(), gravity: 'centre' }])
    .png().toFile(join(OUT, name));
  console.log('wrote', name, '2732x2732');
}
