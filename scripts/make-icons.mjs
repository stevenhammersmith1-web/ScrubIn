// npm run icons — writes the PWA PNG icons (teal tile with a white cross) with no image dependencies.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const TEAL = [0x0f, 0x6e, 0x6e];
const WHITE = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// scale: fraction of the tile the cross spans (smaller for maskable safe zone)
function icon(size, scale) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const arm = (size * scale) / 2, bar = arm / 3, c = size / 2;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const dx = Math.abs(x + 0.5 - c), dy = Math.abs(y + 0.5 - c);
      const inCross = (dx <= bar && dy <= arm) || (dy <= bar && dx <= arm);
      const [r, g, b] = inCross ? WHITE : TEAL;
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const out = join(import.meta.dirname, '..', 'public');
writeFileSync(join(out, 'icon-192.png'), icon(192, 0.56));
writeFileSync(join(out, 'icon-512.png'), icon(512, 0.56));
writeFileSync(join(out, 'icon-512-maskable.png'), icon(512, 0.42));
writeFileSync(join(out, 'apple-touch-icon.png'), icon(180, 0.56));
console.log('Wrote public/icon-192.png, icon-512.png, icon-512-maskable.png, apple-touch-icon.png');
