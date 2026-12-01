// Script to generate Al Wakeel Limousine PNG icons from the circular gold-ring L-A-W emblem using Node's built-in zlib
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function crc32(buf) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePng(width, height, getPixel) {
  const rowLen = 1 + width * 3;
  const rawData = Buffer.alloc(rowLen * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowLen;
    rawData[rowOffset] = 0;
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 3;
      const [r, g, b] = getPixel(x, y, width, height);
      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(rawData, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  function makeChunk(typeStr, dataBuf) {
    const typeBuf = Buffer.from(typeStr, 'ascii');
    const len = dataBuf.length;
    const chunk = Buffer.alloc(8 + len + 4);
    chunk.writeUInt32BE(len, 0);
    typeBuf.copy(chunk, 4);
    dataBuf.copy(chunk, 8);
    chunk.writeUInt32BE(crc32(Buffer.concat([typeBuf, dataBuf])), 8 + len);
    return chunk;
  }

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function sampleStops(stops, t) {
  const u = clamp01(t);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (u <= t1) {
      const f = (u - t0) / Math.max(1e-6, t1 - t0);
      return [
        lerp(c0[0], c1[0], f),
        lerp(c0[1], c1[1], f),
        lerp(c0[2], c1[2], f),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

// Canonical 512x512 crest polygons matching brand-mark.svg & brand-app-icon.svg
const CREST_POLYGONS = [
  // Top-Left Chevron Bar
  [[251, 122.9], [173, 167.4], [173, 190.4], [251, 145.9]],
  // Top-Right Chevron Bar
  [[261, 122.9], [339, 167.4], [339, 190.4], [261, 145.9]],
  // Outer Left L-Bracket
  [[144, 184], [164, 172.6], [164, 316.4], [251, 366.1], [251, 389.1], [144, 328]],
  // Bottom-Right Shield Bar
  [[261, 366.1], [368, 305], [368, 328], [261, 389.1]],
  // Inner Architectural W
  [
    [261, 155.4],
    [281, 166.8],
    [281, 272],
    [314.5, 206],
    [348, 272],
    [348, 172.6],
    [368, 184],
    [368, 295.5],
    [339, 312.1],
    [314.5, 256],
    [282, 344.6],
    [261, 356.6],
  ],
];

const INNER_A_OUTER = [
  [173, 199.9],
  [251, 155.4],
  [251, 356.6],
  [231, 345.2],
  [231, 271],
  [193, 271],
  [193, 323.5],
  [173, 312],
];

const INNER_A_HOLE = [
  [193, 211.5],
  [193, 250],
  [231, 250],
  [231, 189.8],
];

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function minDistToPolygonEdges(x, y, poly) {
  let minD2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [x1, y1] = poly[j];
    const [x2, y2] = poly[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp01(((x - x1) * dx + (y - y1) * dy) / len2) : 0;
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

function inCrest(x, y) {
  for (const poly of CREST_POLYGONS) {
    if (pointInPolygon(x, y, poly)) {
      return { hit: true, edgeDist: minDistToPolygonEdges(x, y, poly) };
    }
  }
  if (pointInPolygon(x, y, INNER_A_OUTER) && !pointInPolygon(x, y, INNER_A_HOLE)) {
    const dOuter = minDistToPolygonEdges(x, y, INNER_A_OUTER);
    const dHole = minDistToPolygonEdges(x, y, INNER_A_HOLE);
    return { hit: true, edgeDist: Math.min(dOuter, dHole) };
  }
  return { hit: false, edgeDist: Infinity };
}

const GOLD_STOPS = [
  [0.0, [255, 247, 209]],
  [0.24, [241, 216, 138]],
  [0.54, [206, 161, 75]],
  [0.82, [168, 120, 43]],
  [1.0, [138, 94, 27]],
];

const CREST_STOPS = [
  [0.0, [85, 84, 80]],
  [0.45, [55, 54, 52]],
  [1.0, [34, 33, 32]],
];

const CREST_RIM_STOPS = [
  [0.0, [154, 152, 145]],
  [0.48, [98, 96, 92]],
  [1.0, [53, 52, 49]],
];

function sampleEmblemPixel(px, py, emblemScale) {
  // Background radial obsidian gradient
  const bdx = (px - 276) / 368;
  const bdy = (py - 215) / 368;
  const bDist = clamp01(Math.sqrt(bdx * bdx + bdy * bdy));
  let bg = [
    lerp(30, 8, bDist),
    lerp(29, 8, bDist),
    lerp(27, 8, bDist),
  ];

  // Subtle corner hairline aura on non-maskable view
  const ux = (px - 256) / emblemScale + 256;
  const uy = (py - 256) / emblemScale + 256;

  const dx = ux - 256;
  const dy = uy - 256;
  const r = Math.sqrt(dx * dx + dy * dy);

  // Light gradient coordinate from top-right (1 o'clock) to bottom-left (7 o'clock)
  const lightT = clamp01(((512 - ux) * 0.72 + uy * 0.72) / 512);

  // Outer drop shadow behind gold ring
  if (r >= 232 && r <= 246) {
    const sh = clamp01((r - 232) / 14);
    bg = bg.map((v) => v * lerp(0.35, 1, sh));
  }

  // Outer Gold Ring (196..232)
  if (r >= 196 && r <= 232) {
    const col = sampleStops(GOLD_STOPS, lightT);
    // Subtle outer & inner metallic bevel
    if (r > 229.5 || r < 198.5) {
      return col.map((v) => v * (1.06 - lightT * 0.35));
    }
    return col;
  }

  // Dark Channel (187..196)
  if (r > 187 && r < 196) {
    return [7, 7, 7];
  }

  // Inner Concentric Gold Ring (178.5..187)
  if (r >= 178.5 && r <= 187) {
    return sampleStops(GOLD_STOPS, lightT);
  }

  // Inner Obsidian Medallion Disk (r < 178.5)
  if (r < 178.5) {
    const ddx = (ux - 285) / 210;
    const ddy = (uy - 225) / 210;
    const dDist = clamp01(Math.sqrt(ddx * ddx + ddy * ddy));
    const disk = [lerp(30, 9, dDist), lerp(29, 9, dDist), lerp(28, 9, dDist)];

    // Soft crest shadow offset (-2, +6)
    const shRes = inCrest(ux + 2, uy - 6);
    const res = inCrest(ux, uy);
    if (res.hit) {
      if (res.edgeDist < 2.2) {
        return sampleStops(CREST_RIM_STOPS, lightT);
      }
      return sampleStops(CREST_STOPS, lightT);
    }
    if (shRes.hit) {
      return [3, 3, 3];
    }
    return disk;
  }

  return bg;
}

function renderSupersampledIcon(width, height, emblemScale) {
  const samples = 3; // 3x3 MSAA per pixel
  const invN = 1 / (samples * samples);
  const subStep = 1 / samples;
  const subHalf = subStep * 0.5;

  return makePng(width, height, (x, y, w, h) => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (let sy = 0; sy < samples; sy++) {
      const py = ((y + sy * subStep + subHalf) / h) * 512;
      for (let sx = 0; sx < samples; sx++) {
        const px = ((x + sx * subStep + subHalf) / w) * 512;
        const [r, g, b] = sampleEmblemPixel(px, py, emblemScale);
        sr += r;
        sg += g;
        sb += b;
      }
    }
    return [
      Math.min(255, Math.max(0, Math.round(sr * invN))),
      Math.min(255, Math.max(0, Math.round(sg * invN))),
      Math.min(255, Math.max(0, Math.round(sb * invN))),
    ];
  });
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), renderSupersampledIcon(192, 192, 0.88));
console.log('Created public/pwa-192x192.png');

fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), renderSupersampledIcon(512, 512, 0.88));
console.log('Created public/pwa-512x512.png');

fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), renderSupersampledIcon(512, 512, 0.74));
console.log('Created public/pwa-maskable-512x512.png');

fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), renderSupersampledIcon(180, 180, 0.88));
console.log('Created public/apple-touch-icon.png');
