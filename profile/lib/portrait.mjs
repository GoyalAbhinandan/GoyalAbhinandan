import { existsSync } from 'node:fs';
import sharp from 'sharp';

export const GRID = 40;
export const EMPTY = -1;

const distance = (data, i, colour) =>
  Math.hypot(data[i * 3] - colour[0], data[i * 3 + 1] - colour[1], data[i * 3 + 2] - colour[2]);

// The median colour of the top edge and upper sides (the backdrop behind a headshot) and how much it varies.
function backdrop(data, width, height) {
  const band = Math.max(2, Math.round(Math.min(width, height) * 0.05));
  const border = [];
  for (let y = 0; y < height * 0.6; y++) {
    for (let x = 0; x < width; x++) {
      if (y < band || x < band || x >= width - band) border.push(y * width + x);
    }
  }
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
  const colour = [0, 1, 2].map((c) => median(border.map((i) => data[i * 3 + c])));
  const spread = border.map((i) => distance(data, i, colour)).sort((a, b) => a - b)[Math.floor(border.length * 0.95)];
  return { colour, spread };
}

// Flood fill the backdrop inwards from the top and sides. A plain studio backdrop gets a tight
// tolerance so dark hair and clothes survive; a busy one also follows soft gradients.
function backgroundMask(data, width, height) {
  const { colour, spread } = backdrop(data, width, height);
  const plain = spread < 8;
  const tolerance = plain ? Math.max(12, spread * 2 + 6) : 45;
  const mask = new Uint8Array(width * height);
  const stack = [];
  const visit = (i, from) => {
    if (mask[i]) return;
    const d = distance(data, i, colour);
    const gentle = !plain && from !== undefined && d < 90 &&
      distance(data, i, [data[from * 3], data[from * 3 + 1], data[from * 3 + 2]]) < 10;
    if (d < tolerance || gentle) {
      mask[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < width; x++) visit(x);
  for (let y = 0; y < height * 0.85; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % width;
    if (x > 0) visit(i - 1, i);
    if (x < width - 1) visit(i + 1, i);
    if (i >= width) visit(i - width, i);
    if (i < width * (height - 1)) visit(i + width, i);
  }
  return mask;
}

function square(cx, cy, side, width, height) {
  const size = Math.round(Math.min(side, width, height));
  return {
    left: Math.round(Math.min(Math.max(cx - size / 2, 0), width - size)),
    top: Math.round(Math.min(Math.max(cy - size / 2, 0), height - size)),
    size,
  };
}

// Largest skin-toned area in the upper part of the picture, framed from just above the hair.
function faceBox(data, mask, width, height) {
  const skin = new Uint8Array(width * height);
  for (let i = 0; i < skin.length; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    skin[i] = luma > 40 && cb >= 77 && cb <= 127 && cr >= 135 && cr <= 175 && !mask[i];
  }

  let best;
  for (let start = 0; start < skin.length; start++) {
    if (!skin[start]) continue;
    const region = { area: 0, sumY: 0, minX: width, maxX: 0, minY: height };
    const stack = [start];
    skin[start] = 0;
    while (stack.length) {
      const i = stack.pop();
      const x = i % width;
      const y = (i / width) | 0;
      region.area++;
      region.sumY += y;
      region.minX = Math.min(region.minX, x);
      region.maxX = Math.max(region.maxX, x);
      region.minY = Math.min(region.minY, y);
      for (const n of [x > 0 && i - 1, x < width - 1 && i + 1, y > 0 && i - width, y < height - 1 && i + width]) {
        if (n !== false && skin[n]) {
          skin[n] = 0;
          stack.push(n);
        }
      }
    }
    region.score = region.area * (1 - 0.6 * (region.sumY / region.area / height));
    if (!best || region.score > best.score) best = region;
  }
  if (!best || best.area < width * height * 0.01) return null;

  // The hair is the first non-backdrop row above the face.
  let top = 0;
  const hasSubject = (y) => mask.subarray(y * width + best.minX, y * width + best.maxX + 1).includes(0);
  while (top < best.minY && !hasSubject(top)) top++;

  const side = Math.min((best.maxX - best.minX + 1) * 1.55, width, height);
  return square((best.minX + best.maxX) / 2, top + side * 0.45, side, width, height);
}

// Cell values: EMPTY for backdrop, otherwise 0 (darkest) to 6 (brightest).
function shadeCells(pixels, mask, width, { left, top, size }) {
  const edge = (k) => Math.floor((k * size) / GRID);
  const luminance = new Array(GRID * GRID).fill(EMPTY);
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      let sum = 0;
      let count = 0;
      let total = 0;
      for (let y = top + edge(row); y < top + Math.max(edge(row + 1), edge(row) + 1); y++) {
        for (let x = left + edge(col); x < left + Math.max(edge(col + 1), edge(col) + 1); x++) {
          const i = y * width + x;
          total++;
          if (mask[i]) continue;
          sum += 0.299 * pixels[i * 3] + 0.587 * pixels[i * 3 + 1] + 0.114 * pixels[i * 3 + 2];
          count++;
        }
      }
      if (count > total / 2) luminance[row * GRID + col] = sum / count;
    }
  }

  // Half contrast stretch, half histogram equalisation: features stay distinct without noise.
  const sorted = luminance.filter((v) => v !== EMPTY).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
  const high = sorted[Math.floor((sorted.length - 1) * 0.97)] ?? 255;
  const rank = new Map();
  sorted.forEach((v, i) => rank.has(v) || rank.set(v, i / Math.max(1, sorted.length - 1)));
  return luminance.map((v) => {
    if (v === EMPTY) return EMPTY;
    const level = 0.5 * ((v - low) / (high - low || 1)) + 0.5 * rank.get(v);
    return Math.max(0, Math.min(6, Math.floor(level * 7)));
  });
}

function silhouette() {
  return Array.from({ length: GRID * GRID }, (_, i) => {
    const x = (i % GRID) + 0.5 - GRID / 2;
    const y = Math.floor(i / GRID) + 0.5;
    const head = x ** 2 + (y - 15) ** 2 <= 8.4 ** 2;
    const neck = Math.abs(x) <= 3.5 && y >= 21 && y <= 27;
    const shoulders = y >= 26 && (x / 16) ** 2 + ((y - 40) / 13.5) ** 2 <= 1;
    return head || neck || shoulders ? 3 : EMPTY;
  });
}

// crop (optional): { x, y, size } as fractions of the photo's width, height and shorter side.
export async function portrait(photoPath, { crop, warn = () => {} } = {}) {
  if (!existsSync(photoPath)) return { cells: silhouette(), silhouette: true };

  const { exif } = await sharp(photoPath).metadata();
  if (exif) warn('profile/photo.jpg contains EXIF metadata (can include GPS location). Strip it before publishing.');

  const { data, info } = await sharp(photoPath)
    .rotate() // apply the camera's orientation tag
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const mask = backgroundMask(data, width, height);

  let box;
  if (crop) {
    const side = crop.size * Math.min(width, height);
    box = square(crop.x * width + side / 2, crop.y * height + side / 2, side, width, height);
  } else {
    box = faceBox(data, mask, width, height) ??
      square(width / 2, Math.min(width, height) / 2, Math.min(width, height), width, height);
  }

  // Unsharp mask at about half a square, so eyes and mouth survive the downsampling.
  const sigma = Math.min(10, Math.max(0.5, box.size / 70));
  const pixels = await sharp(data, { raw: info }).sharpen({ sigma, m1: 2, m2: 2, y2: 30, y3: 30 }).raw().toBuffer();
  return { cells: shadeCells(pixels, mask, width, box), silhouette: false };
}
