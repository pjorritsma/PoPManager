// Image tools without screen code: channels, comparing and searching.
import type { Raw } from '../data/templates.ts';

export type Picture = { width: number; height: number; data: Uint8ClampedArray };
export type Plane = { w: number; h: number; d: Uint8Array };
export type Pos = { x: number; y: number };

const cache = new WeakMap<Raw, Plane>();
export function plane(r: Raw): Plane {
  let v = cache.get(r);
  if (!v) {
    const s = atob(r.d), d = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
    cache.set(r, (v = { w: r.w, h: r.h, d }));
  }
  return v;
}

/** Darkest and brightest channel per pixel. */
export function channels(b: Picture): { min: Plane; max: Plane } {
  const n = b.width * b.height, min = new Uint8Array(n), max = new Uint8Array(n), d = b.data;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = d[j], g = d[j + 1], l = d[j + 2];
    min[i] = r < g ? (r < l ? r : l) : g < l ? g : l;
    max[i] = r > g ? (r > l ? r : l) : g > l ? g : l;
  }
  return { min: { w: b.width, h: b.height, d: min }, max: { w: b.width, h: b.height, d: max } };
}

/** How well a template fits, regardless of brightness and contrast: 1 is equal, 0 is nothing in common. */
export function fit(b: Plane, x: number, y: number, t: Plane): number {
  if (x < 0 || y < 0 || x + t.w > b.w || y + t.h > b.h) return 0;
  let a = 0, s = 0, aa = 0, ss = 0, as = 0;
  for (let j = 0, k = 0; j < t.h; j++) for (let i = 0, p = (y + j) * b.w + x; i < t.w; i++, p++, k++) {
    const u = b.d[p], v = t.d[k];
    a += u; s += v; aa += u * u; ss += v * v; as += u * v;
  }
  const n = t.w * t.h, va = aa - (a * a) / n, vs = ss - (s * s) / n;
  return va < n * 25 || vs <= 0 ? 0 : (as - (a * s) / n) / Math.sqrt(va * vs);
}

/** Average colour difference with an RGB template. */
export function difference(b: Picture, x: number, y: number, t: Plane): number {
  if (x < 0 || y < 0 || x + t.w > b.width || y + t.h > b.height) return 255;
  let s = 0;
  for (let j = 0, k = 0; j < t.h; j++) for (let i = 0, p = ((y + j) * b.width + x) * 4; i < t.w; i++, p += 4, k += 3) {
    s += Math.abs(b.data[p] - t.d[k]) + Math.abs(b.data[p + 1] - t.d[k + 1]) + Math.abs(b.data[p + 2] - t.d[k + 2]);
  }
  return s / (t.w * t.h * 3);
}

export type Area = { x0: number; y0: number; x1: number; y1: number };
/** Looks for light text on a dark background. Returns the best place above the limit. */
export function locate(b: Plane, t: Plane, limit = 0.92, g?: Area): (Pos & { score: number }) | null {
  const order = Array.from(t.d.keys()).sort((p, q) => t.d[q] - t.d[p]);
  const offset = (k: number) => ((k / t.w) | 0) * b.w + (k % t.w);
  const step = Math.max(1, Math.floor(order.length / 60));
  const bright = Array.from({ length: 6 }, (_, i) => offset(order[i * step])), dark = Array.from({ length: 6 }, (_, i) => offset(order[order.length - 1 - i * step]));
  let best: (Pos & { score: number }) | null = null;
  const x0 = Math.max(0, g?.x0 ?? 0), y0 = Math.max(0, g?.y0 ?? 0), x1 = Math.min(b.w - t.w, g?.x1 ?? Infinity), y1 = Math.min(b.h - t.h, g?.y1 ?? Infinity);
  for (let y = y0; y <= y1; y++) for (let x = x0, p = y * b.w + x0; x <= x1; x++, p++) {
    const first = b.d[p + bright[0]];
    if (first < 70) continue;
    let low = first, high = 0;
    for (let i = 1; i < 6; i++) { const v = b.d[p + bright[i]]; if (v < low) low = v; }
    for (let i = 0; i < 6; i++) { const v = b.d[p + dark[i]]; if (v > high) high = v; }
    if (low - high < 25) continue;
    const score = fit(b, x, y, t);
    if (score >= limit && score > (best?.score ?? 0)) best = { x, y, score };
  }
  return best;
}

/** Enlarges or shrinks a template, to recognise another scale. */
export function scale(t: Plane, f: number): Plane {
  const w = Math.round(t.w * f), h = Math.round(t.h * f), d = new Uint8Array(w * h);
  const sample = (x: number, y: number) => t.d[Math.max(0, Math.min(t.h - 1, y)) * t.w + Math.max(0, Math.min(t.w - 1, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / f - 0.5, v = (y + 0.5) / f - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    d[y * w + x] = (sample(i, j) * (1 - a) + sample(i + 1, j) * a) * (1 - b) + (sample(i, j + 1) * (1 - a) + sample(i + 1, j + 1) * a) * b;
  }
  return { w, h, d };
}
