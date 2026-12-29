// Small PNG reader for the tests (8 bit RGB or RGBA, not interlaced). The app itself doesn't use it.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { Picture } from '../src/reader/picture.ts';

export function readPng(file: string | URL): Picture {
  const b = readFileSync(file), chunks: Buffer[] = [];
  let p = 8, width = 0, height = 0, channels = 0;
  while (p < b.length) {
    const n = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (type === 'IHDR') {
      width = d.readUInt32BE(0);
      height = d.readUInt32BE(4);
      channels = d[9] === 6 ? 4 : d[9] === 2 ? 3 : 0;
      if (d[8] !== 8 || !channels || d[12]) throw new Error('The test reader does not support this type of PNG.');
    } else if (type === 'IDAT') chunks.push(d);
    p += n + 12;
  }
  const r = inflateSync(Buffer.concat(chunks)), row = width * channels, out = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const f = r[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= channels ? out[y * row + x - channels] : 0, o = y ? out[(y - 1) * row + x] : 0, c = x >= channels && y ? out[(y - 1) * row + x - channels] : 0;
      const q = a + o - c, pa = Math.abs(q - a), pb = Math.abs(q - o), pc = Math.abs(q - c);
      const v = f === 0 ? 0 : f === 1 ? a : f === 2 ? o : f === 3 ? (a + o) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? o : c;
      out[y * row + x] = r[y * (row + 1) + 1 + x] + v;
    }
  }
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let i = 0, j = 0; i < out.length; i += channels, j += 4) { data[j] = out[i]; data[j + 1] = out[i + 1]; data[j + 2] = out[i + 2]; }
  return { width, height, data };
}
