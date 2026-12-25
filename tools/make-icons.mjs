// Draws the app icon (SVG + PNG) without any library. Usage: node tools/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');
fs.mkdirSync(out, { recursive: true });

// The picture on a 100 × 100 sheet: an orange tarp stall with a yellow signboard, flat colour
// with an ink line. A shape marked `o` gets that line: a slightly larger ink shape drawn under it.
const BG = '#232b38';
const INK = '#1d1a16';
const picture = [
  { x: 12, y: 24, w: 76, h: 70, r: 35, fill: '#2f3948' },                     // the pool of light
  { x: 26, y: 44, w: 48, h: 26, r: 2, fill: '#c44d10', o: 1 },                // tent wall
  { x: 30, y: 48, w: 40, h: 20, r: 1, fill: '#35281f' },                      // inside
  { x: 33, y: 49, w: 13, h: 13, r: 6.5, fill: '#f5c9a0', o: 1 },              // the cook
  { x: 32, y: 45, w: 15, h: 6, r: 2.5, fill: '#fffaf0', o: 1 },               // cap
  { x: 64, y: 54, w: 8, h: 7, r: 1, fill: '#d98a35', o: 1 },                  // a fish-shaped bun: tail,
  { x: 50, y: 52.5, w: 18, h: 10, r: 5, fill: '#eeb055', o: 1 },              // body
  { x: 21, y: 61, w: 58, h: 8, r: 2, fill: '#e9d9b8', o: 1 },                 // counter
  { x: 24, y: 69, w: 52, h: 15, r: 2, fill: '#f2681f', o: 1 },                // tarp skirt
  { x: 32, y: 70, w: 8, h: 13, r: 0, fill: '#f8a26c' },
  { x: 60, y: 70, w: 8, h: 13, r: 0, fill: '#f8a26c' },
  { x: 17, y: 30, w: 66, h: 15, r: 3, fill: '#f2681f', o: 1 },                // roof
  { x: 30, y: 31, w: 11, h: 13, r: 0, fill: '#f8a26c' },
  { x: 59, y: 31, w: 11, h: 13, r: 0, fill: '#f8a26c' },
  { x: 15, y: 43, w: 70, h: 6, r: 2, fill: '#c44d10', o: 1 },                 // eaves
  { x: 17, y: 50.5, w: 5, h: 5, r: 2.5, fill: '#ffe27a', o: 1 },              // bare bulbs
  { x: 78, y: 50.5, w: 5, h: 5, r: 2.5, fill: '#ffe27a', o: 1 },
  { x: 31, y: 15, w: 38, h: 17, r: 2, fill: '#ffd21f', o: 1 },                // signboard
  { x: 37, y: 20, w: 11, h: 7, r: 1, fill: INK },                             // two "letters"
  { x: 52, y: 20, w: 11, h: 7, r: 1, fill: INK },
];
const LINE = 1.7;
const shapes = picture.flatMap((s) => (s.o
  ? [{ x: s.x - LINE, y: s.y - LINE, w: s.w + LINE * 2, h: s.h + LINE * 2, r: s.r + LINE, fill: INK }, s]
  : [s]));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="${BG}"/>
${shapes.map((s) => `  <rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${s.fill}"/>`).join('\n')}
</svg>
`;
fs.writeFileSync(path.join(out, 'icon.svg'), svg);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function inside(s, px, py) {
  const dx = Math.max(s.x + s.r - px, 0, px - (s.x + s.w - s.r));
  const dy = Math.max(s.y + s.r - py, 0, py - (s.y + s.h - s.r));
  if (px < s.x || py < s.y || px > s.x + s.w || py > s.y + s.h) return false;
  return dx * dx + dy * dy <= s.r * s.r;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}

function png(size) {
  const SS = 4; // samples per pixel side, for smooth edges
  const colors = shapes.map((s) => rgb(s.fill));
  const bg = rgb(BG);
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = ((x + (sx + 0.5) / SS) / size) * 100;
          const py = ((y + (sy + 0.5) / SS) / size) * 100;
          let c = bg;
          for (let i = 0; i < shapes.length; i++) if (inside(shapes[i], px, py)) c = colors[i];
          sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
        }
      }
      for (let k = 0; k < 3; k++) raw[row + 1 + x * 3 + k] = Math.round(sum[k] / (SS * SS));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  fs.writeFileSync(path.join(out, `icon-${size}.png`), png(size));
  console.log(`icons/icon-${size}.png`);
}
console.log('icons/icon.svg');
