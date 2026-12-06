// Generates FoundyFit's PWA icons (PNG) and favicon (SVG) with no native
// dependencies: shapes are rasterised with 4x4 supersampling and encoded with
// node:zlib. The mark is "Foundy", the app's mascot: an orange blob with a
// headband and a grin. Run: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const INK = [20, 20, 20];
const ORANGE = [249, 115, 22];
const ORANGE_DARK = [234, 88, 12];
const PURPLE = [99, 102, 241];
const WHITE = [255, 255, 255];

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
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const roundRect = (px, py, cx, cy, w, h, rad) => {
  const qx = Math.abs(px - cx) - (w / 2 - rad), qy = Math.abs(py - cy) - (h / 2 - rad);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad <= 0;
};
const ellipse = (px, py, cx, cy, rx, ry) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;

function shade(px, py, maskable) {
  // Background tile
  if (!maskable && !roundRect(px, py, 0.5, 0.5, 1, 1, 0.22)) return null;
  let c = INK;
  const s = maskable ? 0.8 : 1; // keep the mascot inside the maskable safe zone
  const X = (v) => 0.5 + (v - 0.5) * s, Y = (v) => 0.53 + (v - 0.53) * s, R = (v) => v * s;
  // Body blob
  if (ellipse(px, py, X(0.5), Y(0.58), R(0.33), R(0.3))) {
    c = py > Y(0.7) ? ORANGE_DARK : ORANGE;
    // Headband
    if (py > Y(0.36) && py < Y(0.43) && ellipse(px, py, X(0.5), Y(0.58), R(0.33), R(0.3))) c = PURPLE;
    // Eyes
    if (ellipse(px, py, X(0.4), Y(0.52), R(0.055), R(0.065)) || ellipse(px, py, X(0.6), Y(0.52), R(0.055), R(0.065))) c = WHITE;
    if (ellipse(px, py, X(0.415), Y(0.53), R(0.026), R(0.032)) || ellipse(px, py, X(0.615), Y(0.53), R(0.026), R(0.032))) c = INK;
    // Grin
    if (ellipse(px, py, X(0.5), Y(0.64), R(0.12), R(0.07)) && py > Y(0.635)) c = INK;
    if (ellipse(px, py, X(0.5), Y(0.64), R(0.09), R(0.045)) && py > Y(0.66) && py < Y(0.69)) c = [255, 160, 140];
  }
  // Headband tails
  if (roundRect(px, py, X(0.86), Y(0.38), R(0.09), R(0.04), R(0.02)) || roundRect(px, py, X(0.87), Y(0.44), R(0.08), R(0.04), R(0.02))) c = PURPLE;
  return c;
}

function render(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const c = shade((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size, maskable);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a += 1; }
    }
    const i = (y * size + x) * 4;
    buf[i] = a ? Math.round(r / a) : 0; buf[i + 1] = a ? Math.round(g / a) : 0; buf[i + 2] = a ? Math.round(b / a) : 0;
    buf[i + 3] = Math.round((a / (SS * SS)) * 255);
  }
  return encodePNG(size, size, buf);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', render(192));
writeFileSync('public/icons/icon-512.png', render(512));
writeFileSync('public/icons/icon-512-maskable.png', render(512, { maskable: true }));
writeFileSync('public/icons/apple-touch-icon.png', render(180, { maskable: true }));
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#141414"/>
  <ellipse cx="32" cy="37" rx="21" ry="19" fill="#F97316"/>
  <path d="M12.5 26h39v4.5h-39z" fill="#6366F1"/>
  <rect x="52" y="22" width="7" height="3" rx="1.5" fill="#6366F1"/><rect x="52" y="27" width="6" height="3" rx="1.5" fill="#6366F1"/>
  <ellipse cx="25.5" cy="33.5" rx="3.6" ry="4.2" fill="#fff"/><ellipse cx="38.5" cy="33.5" rx="3.6" ry="4.2" fill="#fff"/>
  <circle cx="26.4" cy="34.2" r="1.8" fill="#141414"/><circle cx="39.4" cy="34.2" r="1.8" fill="#141414"/>
  <path d="M24.5 41h15a7.5 5 0 0 1-15 0z" fill="#141414"/>
</svg>
`);
console.log('icons written');
