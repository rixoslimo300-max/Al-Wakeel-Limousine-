// Script to generate Al Wakeel Limousine emblem & PWA PNG icons directly from the approved emblem image
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const publicDir = path.resolve('public');
const sourceAsset = path.join(publicDir, 'assets/aistudio/1796150121311_45c1e016.jpg');
const tmpMask = path.join(publicDir, '.tmp-emblem-mask.png');
const emblemPng = path.join(publicDir, 'brand-emblem.png');

if (!fs.existsSync(sourceAsset)) {
  throw new Error(`Missing source emblem asset: ${sourceAsset}`);
}

try {
  // 1. Create smooth circular radial mask around the orbital emblem (center 516,436 in 1024x1024)
  execFileSync('convert', [
    '-size', '420x420',
    'xc:black',
    '-fill', 'white',
    '-draw', 'circle 210,210 210,22',
    '-blur', '0x8',
    tmpMask,
  ]);

  // 2. Extract seamless 512x512 RGBA emblem without wordmark text underneath
  execFileSync('convert', [
    sourceAsset,
    '-crop', '420x420+306+226',
    '+repage',
    tmpMask,
    '-alpha', 'off',
    '-compose', 'CopyOpacity',
    '-composite',
    '-filter', 'Lanczos',
    '-resize', '512x512',
    '-strip',
    emblemPng,
  ]);
  console.log('Created public/brand-emblem.png');

  // 3. Render 512x512 standard PWA icon composited over matching dark radial obsidian ground
  const pwa512 = path.join(publicDir, 'pwa-512x512.png');
  execFileSync('convert', [
    '-size', '512x512',
    'radial-gradient:#1E1E20-#121214',
    '(',
    emblemPng,
    '-filter', 'Lanczos',
    '-resize', '468x468',
    ')',
    '-gravity', 'center',
    '-compose', 'Over',
    '-composite',
    '-alpha', 'off',
    '-depth', '8',
    '-strip',
    pwa512,
  ]);
  console.log('Created public/pwa-512x512.png');

  // 4. Downsample crisp 192x192 PWA & 180x180 Apple Touch icon
  execFileSync('convert', [
    pwa512,
    '-filter', 'Lanczos',
    '-resize', '192x192',
    '-depth', '8',
    '-strip',
    path.join(publicDir, 'pwa-192x192.png'),
  ]);
  console.log('Created public/pwa-192x192.png');

  execFileSync('convert', [
    pwa512,
    '-filter', 'Lanczos',
    '-resize', '180x180',
    '-depth', '8',
    '-strip',
    path.join(publicDir, 'apple-touch-icon.png'),
  ]);
  console.log('Created public/apple-touch-icon.png');

  // 5. Render 512x512 maskable PWA icon inside central safe zone (75%)
  execFileSync('convert', [
    '-size', '512x512',
    'radial-gradient:#1E1E20-#121214',
    '(',
    emblemPng,
    '-filter', 'Lanczos',
    '-resize', '384x384',
    ')',
    '-gravity', 'center',
    '-compose', 'Over',
    '-composite',
    '-alpha', 'off',
    '-depth', '8',
    '-strip',
    path.join(publicDir, 'pwa-maskable-512x512.png'),
  ]);
  console.log('Created public/pwa-maskable-512x512.png');
} finally {
  if (fs.existsSync(tmpMask)) {
    fs.unlinkSync(tmpMask);
  }
}
