import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

const sourceDirectory = path.resolve('src/assets/images');
const outputDirectory = path.resolve('public/optimized');
const widths = [480, 640, 960];
const sources = [
  'fleet_elantra_cn7.webp',
  'fleet_soueast_s07.webp',
  'fleet_mitsubishi_xpander_2027.webp',
  'fleet_toyota_hiace_m55.webp',
  'fleet_kia_carnival_2027.webp',
];

await mkdir(outputDirectory, { recursive: true });
const results = [];

for (const filename of sources) {
  const input = path.join(sourceDirectory, filename);
  const metadata = await sharp(input).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error(`Unable to read image dimensions: ${input}`);
  }

  const base = path.parse(filename).name;
  for (const width of widths) {
    const output = path.join(outputDirectory, `${base}-${width}.webp`);
    await sharp(input)
      .resize({ width, withoutEnlargement: true, fit: 'inside' })
      .webp({ quality: 80, effort: 6, smartSubsample: true })
      .toFile(output);
    const outputStats = await stat(output);
    const outputMetadata = await sharp(output).metadata();
    results.push({
      file: path.relative(process.cwd(), output),
      width: outputMetadata.width,
      height: outputMetadata.height,
      bytes: outputStats.size,
      sourceWidth: metadata.width,
      sourceHeight: metadata.height,
    });
  }
}

console.log(JSON.stringify(results, null, 2));
