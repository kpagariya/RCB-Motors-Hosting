/* global Buffer, console */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * RCB Motors brand assets, drawn from the supplied RCB Motors lockups
 * (white on black for dark surfaces, black on white for light surfaces,
 * with the gold rule lines on the dark version).
 *
 * Exports are tight-cropped on transparency (no baked-in background box)
 * so the lockup sits directly on the site's #0A0A0B / ivory surfaces:
 *   brand/logo-on-dark.png           full lockup, for dark surfaces
 *   brand/logo-on-light.png          full lockup, for light surfaces
 *   brand/logo-on-dark-compact.png   RCB + MOTORS only (navbar, sidebar, fallbacks)
 *   brand/logo-on-light-compact.png  ditto, for light surfaces
 *   brand/og-brand.png               1200x630 on #0A0A0B (OG/Twitter image)
 * Favicons use the R letterform from the lockup as the mark on #0A0A0B.
 */

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/public");
const brandDir = path.join(publicDir, "brand");
await fs.mkdir(brandDir, { recursive: true });

const GOLD = "#D4A93C";
const INK = "#0A0A0B";
const PAPER = "#FFFFFF";
const FULL_W = 1000;
const FULL_H = 318;
const COMPACT_H = 268;

/* --- RCB letterforms (local boxes, origin at top-left) --- */

// R (230 x 160): pointed top-left apex, horizontal top bar, rounded bowl,
// diagonal stem + leg with the open triangular notch between them.
const R_PATH = `
  M 2 18
  L 58 2
  L 165 2
  C 205 2 228 20 228 52
  C 230 76 214 94 178 102
  L 168 104
  L 206 160
  L 130 160
  L 92 106
  L 62 102
  L 48 160
  L 4 160
  L 44 38
  Z
  M 64 38 L 166 38 C 186 38 196 45 196 54 C 196 63 186 70 166 70 L 64 70 Z`;

// C (215 x 160): flat top/bottom bars, rounded left side, diagonal-cut terminals.
const C_PATH = `
  M 196 2
  L 82 2
  C 34 2 6 32 6 80
  C 6 128 34 158 82 158
  L 196 158
  L 208 126
  L 80 124
  C 50 124 41 104 41 80
  C 41 54 52 36 80 36
  L 178 36
  L 208 30
  Z`;

// B (230 x 160): squared double bowl, diagonal cut at top-left, two horizontal slots.
const B_PATH = `
  M 34 2
  L 168 2
  C 200 2 222 12 222 40
  L 222 58
  C 222 70 214 78 200 84
  C 214 92 222 104 222 120
  C 222 146 200 160 166 160
  L 8 160
  L 8 18
  Z
  M 44 36 L 156 36 C 176 36 188 42 188 52 C 188 62 176 68 156 68 L 44 68 Z
  M 44 100 L 166 100 C 186 100 196 107 196 116 C 196 125 186 132 166 132 L 44 132 Z`;

function rcbGroup(fg) {
  return `
  <g fill="${fg}" fill-rule="evenodd">
    <path transform="translate(145 8)" d="${R_PATH}"/>
    <path transform="translate(393 8)" d="${C_PATH}"/>
    <path transform="translate(626 8)" d="${B_PATH}"/>
  </g>`;
}

function lockupInner(fg, line, tagline) {
  const motorsBaseline = 248;
  const lineY = motorsBaseline - 19;
  return `
  ${rcbGroup(fg)}
  <rect x="65" y="${lineY - 2.5}" width="140" height="5" fill="${line}"/>
  <rect x="795" y="${lineY - 2.5}" width="140" height="5" fill="${line}"/>
  <text x="515" y="${motorsBaseline}" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="600" letter-spacing="30" text-anchor="middle" fill="${fg}">MOTORS</text>
  ${
    tagline
      ? `<text x="506" y="294" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="400" letter-spacing="12" text-anchor="middle" fill="${fg}">CURATED LUXURY AUTOMOBILES</text>`
      : ""
  }`;
}

function lockup(fg, line, { tagline }) {
  const height = tagline ? FULL_H : COMPACT_H;
  return `
<svg width="${FULL_W}" height="${height}" viewBox="0 0 ${FULL_W} ${height}" xmlns="http://www.w3.org/2000/svg">
  ${lockupInner(fg, line, tagline)}
</svg>`;
}

function ogImage() {
  return `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="${INK}"/>
  <g transform="translate(180 145) scale(0.84)">
    ${lockupInner(PAPER, GOLD, true)}
  </g>
</svg>`;
}

function mark({ rounded }) {
  return `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="512" height="512" rx="${rounded ? 96 : 0}" fill="${INK}"/>
  <g transform="translate(38 104) scale(1.9)">
    <path fill-rule="evenodd" fill="${PAPER}" d="${R_PATH}"/>
  </g>
</svg>`;
}

async function png(svg, width, file) {
  const input = Buffer.from(svg);
  if (width) {
    await sharp(input).resize({ width }).png().toFile(file);
  } else {
    await sharp(input).png().toFile(file);
  }
  return file;
}

// Full lockups (RCB + MOTORS + tagline), transparent background.
await png(lockup(PAPER, GOLD, { tagline: true }), 1500, path.join(brandDir, "logo-on-dark.png"));
await png(lockup(INK, INK, { tagline: true }), 1500, path.join(brandDir, "logo-on-light.png"));
// Compact lockups (RCB + MOTORS + rules) for navbar / admin sidebar / fallbacks.
await png(lockup(PAPER, GOLD, { tagline: false }), 1500, path.join(brandDir, "logo-on-dark-compact.png"));
await png(lockup(INK, INK, { tagline: false }), 1500, path.join(brandDir, "logo-on-light-compact.png"));
// Social-share image on the brand dark ground.
await png(ogImage(), null, path.join(brandDir, "og-brand.png"));

// Favicon / app icons from the R mark.
const markRounded = mark({ rounded: true });
const markFullBleed = mark({ rounded: false });
const png512 = await png(markRounded, 512, path.join(publicDir, "android-chrome-512x512.png"));
await png(markFullBleed, 180, path.join(publicDir, "apple-touch-icon.png"));
await png(markRounded, 32, path.join(publicDir, "favicon-32x32.png"));
await png(markRounded, 16, path.join(publicDir, "favicon-16x16.png"));

const sizes = [16, 32, 48];
const pngs = [];
for (const size of sizes) {
  pngs.push(await sharp(Buffer.from(markRounded)).resize(size, size).png().toBuffer());
}

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const entries = Buffer.alloc(16 * sizes.length);
let offset = 6 + entries.length;
for (let i = 0; i < sizes.length; i += 1) {
  const entryOffset = i * 16;
  entries.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], entryOffset);
  entries.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], entryOffset + 1);
  entries.writeUInt8(0, entryOffset + 2);
  entries.writeUInt8(0, entryOffset + 3);
  entries.writeUInt16LE(1, entryOffset + 4);
  entries.writeUInt16LE(32, entryOffset + 6);
  entries.writeUInt32LE(pngs[i].length, entryOffset + 8);
  entries.writeUInt32LE(offset, entryOffset + 12);
  offset += pngs[i].length;
}
await fs.writeFile(
  path.join(publicDir, "favicon.ico"),
  Buffer.concat([header, entries, ...pngs])
);

const manifest = {
  name: "RCB Motors — Curated Luxury Automobiles",
  short_name: "RCB Motors",
  icons: [
    { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    { src: "/favicon-32x32.png", sizes: "32x32", type: "image/png" }
  ],
  theme_color: "#0A0A0B",
  background_color: "#0A0A0B",
  display: "standalone"
};
await fs.writeFile(
  path.join(publicDir, "site.webmanifest"),
  JSON.stringify(manifest, null, 2)
);

await fs.rm(path.join(publicDir, "favicon.svg"), { force: true });

console.log("Brand assets written to", publicDir);
console.log("512px icon:", png512);
