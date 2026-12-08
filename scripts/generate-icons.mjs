#!/usr/bin/env node
/**
 * Deterministic, dependency-free PWA icon generation.
 *
 * Renders the baseline `>_` phosphor-green prompt onto raw RGBA pixel buffers
 * and encodes each icon as a PNG using only Node built-ins. No fonts, image
 * libraries, external services, or timestamps are involved, so repeated runs
 * over the same source produce byte-identical files.
 */

import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public', 'icons');

const BACKGROUND = [5, 7, 5];
const PHOSPHOR = [61, 252, 143];
const BORDER = [30, 53, 39];
const SUPERSAMPLE = 4;

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBytes = Buffer.from(type, 'ascii');
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, checksum]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // DEFLATE
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type: None, deterministic
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lengthSquared = vx * vx + vy * vy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lengthSquared));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function rectangleDistance(px, py, x0, y0, x1, y1) {
  const centerX = (x0 + x1) / 2;
  const centerY = (y0 + y1) / 2;
  const halfWidth = (x1 - x0) / 2;
  const halfHeight = (y1 - y0) / 2;
  const dx = Math.abs(px - centerX) - halfWidth;
  const dy = Math.abs(py - centerY) - halfHeight;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function renderIcon(size, scale) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  const halfStroke = 0.045 * scale;

  const map = (value) => 0.5 + (value - 0.5) * scale;
  const ax = map(0.3);
  const ay = map(0.3);
  const mx = map(0.53);
  const my = map(0.5);
  const bx = map(0.3);
  const by = map(0.7);
  const underscoreX0 = map(0.58);
  const underscoreY0 = map(0.66);
  const underscoreX1 = map(0.77);
  const underscoreY1 = map(0.71);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;

      for (let sy = 0; sy < SUPERSAMPLE; sy += 1) {
        for (let sx = 0; sx < SUPERSAMPLE; sx += 1) {
          const px = (x + (sx + 0.5) / SUPERSAMPLE) / size;
          const py = (y + (sy + 0.5) / SUPERSAMPLE) / size;

          let cr = BACKGROUND[0];
          let cg = BACKGROUND[1];
          let cb = BACKGROUND[2];

          // Faint phosphor halo behind the prompt.
          const centerDistance = Math.hypot(px - 0.52, py - 0.5);
          const halo = 0.06 * clamp01(1 - centerDistance / 0.72);
          cr = cr * (1 - halo) + PHOSPHOR[0] * halo;
          cg = cg * (1 - halo) + PHOSPHOR[1] * halo;
          cb = cb * (1 - halo) + PHOSPHOR[2] * halo;

          // Thin terminal bezel, inset from the edge for maskable safety.
          const edge = Math.min(px, 1 - px, py, 1 - py);
          if (edge < 0.015) {
            const borderAlpha = 0.9;
            cr = cr * (1 - borderAlpha) + BORDER[0] * borderAlpha;
            cg = cg * (1 - borderAlpha) + BORDER[1] * borderAlpha;
            cb = cb * (1 - borderAlpha) + BORDER[2] * borderAlpha;
          }

          const distance = Math.min(
            segmentDistance(px, py, ax, ay, mx, my),
            segmentDistance(px, py, mx, my, bx, by),
            rectangleDistance(px, py, underscoreX0, underscoreY0, underscoreX1, underscoreY1),
          );

          const glowAlpha = 0.18 * clamp01(1 - distance / (halfStroke * 4)) ** 2;
          cr = cr * (1 - glowAlpha) + PHOSPHOR[0] * glowAlpha;
          cg = cg * (1 - glowAlpha) + PHOSPHOR[1] * glowAlpha;
          cb = cb * (1 - glowAlpha) + PHOSPHOR[2] * glowAlpha;

          const coreAlpha = clamp01((halfStroke - distance) * size + 0.5);
          cr = cr * (1 - coreAlpha) + PHOSPHOR[0] * coreAlpha;
          cg = cg * (1 - coreAlpha) + PHOSPHOR[1] * coreAlpha;
          cb = cb * (1 - coreAlpha) + PHOSPHOR[2] * coreAlpha;

          red += cr;
          green += cg;
          blue += cb;
        }
      }

      const offset = (y * size + x) * 4;
      rgba[offset] = Math.round(red / samples);
      rgba[offset + 1] = Math.round(green / samples);
      rgba[offset + 2] = Math.round(blue / samples);
      rgba[offset + 3] = 255;
    }
  }

  return rgba;
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <title>DevTool Kit</title>
  <rect width="64" height="64" fill="#050705"/>
  <rect x="1" y="1" width="62" height="62" fill="none" stroke="#1e3527" stroke-width="1"/>
  <path d="M19.2 19.2 L33.9 32 L19.2 44.8" fill="none" stroke="#3dfc8f" stroke-width="9" stroke-linecap="square" opacity=".18"/>
  <path d="M19.2 19.2 L33.9 32 L19.2 44.8" fill="none" stroke="#3dfc8f" stroke-width="5.8" stroke-linecap="square"/>
  <path d="M37.1 42.6 H49.3" stroke="#3dfc8f" stroke-width="5.8" stroke-linecap="square"/>
</svg>
`;

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function writeIcon(fileName, buffer) {
  const target = join(OUT_DIR, fileName);
  writeFileSync(target, buffer);
  console.log(`${fileName}: ${buffer.length} bytes sha256=${sha256(buffer)}`);
}

mkdirSync(OUT_DIR, { recursive: true });

const icons = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.82],
];

for (const [fileName, size, scale] of icons) {
  writeIcon(fileName, encodePng(size, size, renderIcon(size, scale)));
}

const favicon = Buffer.from(FAVICON_SVG, 'utf8');
writeIcon('favicon.svg', favicon);
