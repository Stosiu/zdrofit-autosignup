import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../public');

mkdirSync(outDir, { recursive: true });

const manifest = readFileSync(resolve(__dirname, '../../Cargo.toml'), 'utf-8');
const version = manifest.match(/\[workspace\.package\][^[]*?^version\s*=\s*"([^"]+)"/m)?.[1] ?? '0.0.0';

const WIDTH = 1200;
const HEIGHT = 630;

// Pills config — centered as a group
const pills = ['Countdown Timer', 'Instant Booking', 'Zero Install'];
const pillPadX = 24;
const pillGap = 16;
const pillH = 36;
const pillCharW = 8.4; // approximate monospace char width at font-size 14
const pillWidths = pills.map((label) => label.length * pillCharW + pillPadX * 2);
const totalPillsW = pillWidths.reduce((a, b) => a + b, 0) + pillGap * (pills.length - 1);
let pillX = (WIDTH - totalPillsW) / 2;
const pillY = 400;
const pillsSvg = pills.map((label, i) => {
  const w = pillWidths[i];
  const x = pillX;
  pillX += w + pillGap;
  return `<rect x="${x}" y="${pillY}" width="${w}" height="${pillH}" rx="4" fill="none" stroke="#333338" stroke-width="1"/>
  <text x="${x + w / 2}" y="${pillY + 23}" font-family="monospace" font-size="14" fill="#6e6e7a" text-anchor="middle">${label}</text>`;
}).join('\n  ');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(34,215,91,0.04)" stroke-width="1"/>
    </pattern>
  </defs>

  <!-- Background -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#0a0a0b"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)"/>

  <!-- Top accent line -->
  <rect x="0" y="0" width="${WIDTH}" height="4" fill="#22d75b"/>

  <!-- Z mark box -->
  <rect x="560" y="150" width="80" height="80" rx="16" fill="none" stroke="#22d75b" stroke-width="2"/>
  <text x="600" y="208" font-family="monospace" font-size="44" font-weight="700" fill="#22d75b" text-anchor="middle">Z</text>

  <!-- Title -->
  <text x="600" y="290" font-family="monospace" font-size="44" font-weight="700" fill="#e8e8ed" text-anchor="middle">zdrofit-autosignup</text>

  <!-- Tagline -->
  <text x="600" y="335" font-family="monospace" font-size="22" fill="#6e6e7a" text-anchor="middle">Never miss a fully-booked gym class again</text>

  <!-- Pills (centered) -->
  ${pillsSvg}

  <!-- Footer: version + copyright -->
  <line x1="200" y1="540" x2="1000" y2="540" stroke="#222225" stroke-width="1"/>
  <text x="600" y="575" font-family="monospace" font-size="14" fill="#6e6e7a" text-anchor="middle">v${version}</text>
  <text x="600" y="600" font-family="monospace" font-size="13" fill="#4a4a54" text-anchor="middle">\u00A9 stosiu.dev</text>

  <!-- Bottom accent line -->
  <rect x="0" y="626" width="${WIDTH}" height="4" fill="#22d75b" opacity="0.3"/>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile(resolve(outDir, 'og.png'));
console.log('Generated public/og.png (1200x630)');
