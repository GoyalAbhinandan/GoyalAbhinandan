import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const CHAR_WIDTH = 0.6; // JetBrains Mono advance width in em
const CLEAR = 0.8; // seconds at the end of every loop in which a card empties

const require = createRequire(import.meta.url);

export const esc = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
export const round = (n) => Math.round(n * 100) / 100;
export const textWidth = (text, size) => [...text].length * size * CHAR_WIDTH;
export const fitSize = (text, width, size) =>
  Math.min(size, Math.floor((width / (Math.max(1, [...text].length) * CHAR_WIDTH)) * 10) / 10);

// `width` is a number or (lineIndex) => number. A word too long for its line breaks after a hyphen.
export function wrap(text, width, size) {
  const widthOf = typeof width === 'function' ? width : () => width;
  const lines = [];
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const candidate = lines.length ? `${lines.at(-1)} ${word}` : word;
    const cut = word.indexOf('-') + 1;
    if (lines.length && textWidth(candidate, size) <= widthOf(lines.length - 1)) lines[lines.length - 1] = candidate;
    else if (cut && textWidth(word, size) > widthOf(lines.length)) lines.push(word.slice(0, cut), word.slice(cut));
    else lines.push(word);
  }
  return lines;
}

// Splits "a · b · c" at the separator into two balanced lines when it is too long for one.
export function wrapAt(text, separator, width, size) {
  if (textWidth(text, size) <= width) return [text];
  const parts = text.split(separator);
  let best;
  for (let i = 1; i < parts.length; i++) {
    const lines = [parts.slice(0, i).join(separator), parts.slice(i).join(separator)];
    const longest = Math.max(...lines.map((l) => textWidth(l, size)));
    if (longest <= width && (!best || longest < best.longest)) best = { lines, longest };
  }
  return best?.lines ?? wrap(text, width, size);
}

export const sha = (text) => createHash('sha1').update(text).digest('hex').slice(0, 7);

// Deterministic PRNG (mulberry32): the same seed always draws the same squares.
export function seededRandom(seed) {
  let state = createHash('sha256').update(seed).digest().readUInt32LE(0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomLevel(rand) {
  const r = rand();
  return r < 0.45 ? 0 : r < 0.65 ? 1 : r < 0.82 ? 2 : r < 0.94 ? 3 : 4;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const to = rgb(b);
  return `#${rgb(a)
    .map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}
export function ramp(stops, t) {
  const x = t * (stops.length - 1);
  const i = Math.min(Math.floor(x), stops.length - 2);
  return mix(stops[i], stops[i + 1], x - i);
}

export function buildTheme(colors, mode) {
  const { card, border, text, muted, squares } = colors[mode];
  const dark = mode === 'dark';
  const [empty, s1, s2, s3, s4] = squares;
  // Seven portrait shades from least to most intense.
  const portraitStops = dark
    ? [mix(empty, s1, 0.75), s1, s2, s3, s4, mix(s4, '#FFFFFF', 0.45)]
    : [s1, s2, s3, s4, mix(s4, '#000000', 0.5)];
  return {
    mode,
    dark,
    card,
    border,
    text,
    muted,
    squares,
    empty,
    full: s4,
    accent: s3,
    accentText: dark ? s4 : s3,
    tile: mix(card, empty, dark ? 0.65 : 0.45),
    portrait: Array.from({ length: 7 }, (_, i) => ramp(portraitStops, i / 6)),
  };
}

// Career groups are shaded from lighter (oldest) to fuller (newest) squares.
export const groupColour = (theme, index, count) =>
  ramp(theme.squares.slice(count > 3 ? 1 : 2), count > 1 ? index / (count - 1) : 1);

const EFFECTS = {
  pop: { length: 0.4, from: 'opacity:0;transform:scale(0)', mid: 'opacity:1;transform:scale(1.2)', to: 'opacity:1;transform:scale(1)' },
  light: { length: 0.45, from: 'opacity:0;transform:scale(.3)', mid: 'opacity:1;transform:scale(1.55)', to: 'opacity:1;transform:scale(1)' },
  flip: { length: 0.5, from: 'opacity:0;transform:scaleX(0)', mid: 'opacity:1;transform:scaleX(1.06)', to: 'opacity:1;transform:scaleX(1)' },
  drop: { length: 0.55, from: 'opacity:0;transform:translateY(-70px)', mid: 'opacity:1;transform:translateY(4px)', to: 'opacity:1;transform:translateY(0)' },
  fade: { length: 0.45, from: 'opacity:0', to: 'opacity:1' },
  rise: { length: 0.5, from: 'opacity:0;transform:translateY(8px)', to: 'opacity:1;transform:translateY(0)' },
  slide: { length: 0.45, from: 'opacity:0;transform:translateX(-16px)', to: 'opacity:1;transform:translateX(0)' },
};

// One SVG card. Every animated element shares the card's loop length, so the whole card
// builds, holds, clears and builds again. Un-animated, each element shows its finished state.
export class Card {
  constructor({ width, height, duration, theme, title }) {
    Object.assign(this, { width, height, duration, theme, title });
    this.parts = [];
    this.defs = [];
    this.tracks = new Map();
    this.glyphs = { 400: new Set(), 700: new Set() };
  }

  add(...markup) {
    this.parts.push(...markup.flat());
  }

  // frames: [[seconds, css], ...] across one loop. Returns the class that plays them.
  track(frames, timing = 'ease-out') {
    const key = JSON.stringify([frames, timing]);
    if (!this.tracks.has(key)) this.tracks.set(key, { name: `k${this.tracks.size}`, frames, timing });
    return this.tracks.get(key).name;
  }

  anim(effect, at) {
    const { length, from, mid, to } = EFFECTS[effect];
    return this.cycle(at, length, from, mid, to);
  }

  // One build at `at`, held until the card clears, then back to the start.
  cycle(at, length, from, mid, to) {
    const start = Math.round(at * 25) / 25;
    const clear = this.duration - CLEAR;
    const gone = this.duration - CLEAR / 2;
    return this.track([
      [0, from],
      [start, from],
      ...(mid ? [[start + length * 0.65, mid]] : []),
      [start + length, to],
      [clear, to],
      [gone, from],
      [this.duration, from],
    ]);
  }

  // Many rounded squares as one path: each is a small square under a round-joined stroke, so
  // popGroup() can grow all of them with a single animation (far cheaper than one per square).
  squares(points, { size, radius = size / 4, fill }) {
    const side = round(size - 2 * radius);
    const d = points.map(([x, y]) => `M${round(x + radius)} ${round(y + radius)}h${side}v${side}h-${side}z`).join('');
    return `<path d="${d}" fill="${fill}" stroke="${fill}"/>`;
  }

  popGroup(content, { at, radius, grow = 1.5 }) {
    const width = round(radius * 2);
    const cls = this.cycle(at, 0.4, 'opacity:0;stroke-width:0px', `opacity:1;stroke-width:${round(width + grow)}px`,
      `opacity:1;stroke-width:${width}px`);
    return [`<g class="${cls}" stroke-width="${width}" stroke-linejoin="round">`, ...[content].flat(), '</g>'];
  }

  // `count` elements light one after another from `start`, `step` apart, sharing one keyframe set
  // through animation-delay. Put them in a group with class `group`, which clears them together.
  sequence(count, { start, step }) {
    const { length, from, mid, to } = EFFECTS.light;
    // Short enough that no element is still lit when the next loop's group appears.
    const span = Math.min(step, (CLEAR + start - 0.05) / Math.max(1, count));
    const lit = this.clearTime - start;
    const each = this.track([[0, from], [length * 0.65, mid], [length, to], [lit, to], [lit + 0.01, from], [this.duration, from]]);
    const group = this.track([
      [0, 'opacity:0'], [start - 0.02, 'opacity:0'], [start, 'opacity:1'],
      [this.clearTime, 'opacity:1'], [this.duration - CLEAR / 2, 'opacity:0'], [this.duration, 'opacity:0'],
    ]);
    return { group, item: (k) => ({ cls: each, extra: `style="animation-delay:${Math.round((start + k * span) * 1000) / 1000}s"` }) };
  }

  get clearTime() {
    return this.duration - CLEAR;
  }

  // Card title preceded by three squares, like a tiny contribution legend.
  heading(title, { x = 28, y = 50, note } = {}) {
    [1, 2, 4].forEach((level, i) => {
      const cls = this.anim('pop', 0.05 + i * 0.1);
      this.add(this.rect(x + i * 15, y - 16, 11, 11, { rx: 2.5, fill: this.theme.squares[level], cls }));
    });
    this.add(this.text(x + 54, y - 5, title, { size: 24, weight: 700, cls: this.anim('fade', 0.1) }));
    if (note) {
      const style = { size: 16, fill: this.theme.muted, anchor: 'end', cls: this.anim('fade', 0.4) };
      this.add(this.text(this.width - x, y - 5, note, style));
    }
  }

  text(x, y, value, { size = 18, weight = 400, fill = this.theme.text, anchor, cls, spacing } = {}) {
    for (const ch of String(value)) this.glyphs[weight].add(ch);
    const attrs = [
      `x="${round(x)}" y="${round(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"`,
      anchor && `text-anchor="${anchor}"`,
      spacing && `letter-spacing="${spacing}"`,
      cls && `class="${cls}"`,
    ];
    return `<text ${attrs.filter(Boolean).join(' ')}>${esc(value)}</text>`;
  }

  rect(x, y, width, height, { rx = 3, fill, stroke, cls, extra } = {}) {
    const attrs = [
      `x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" rx="${rx}"`,
      fill && `fill="${fill}"`,
      stroke && `stroke="${stroke}"`,
      cls && `class="${cls}"`,
      extra,
    ];
    return `<rect ${attrs.filter(Boolean).join(' ')}/>`;
  }

  // Draws rows such as ['#.#', '.#.'] as small squares.
  bitmap(x, y, rows, { cell = 4, gap = 1, fill, cls } = {}) {
    return rows.flatMap((row, r) =>
      [...row].flatMap((bit, c) => {
        if (bit !== '#') return [];
        const style = { rx: cell / 4, fill, cls: cls?.(c, r) };
        return [this.rect(x + c * (cell + gap), y + r * (cell + gap), cell, cell, style)];
      }),
    );
  }

  async toSVG(fonts) {
    const faces = [];
    for (const [weight, set] of Object.entries(this.glyphs)) {
      if (!set.size) continue;
      const data = await fonts.subset(Number(weight), [...set].sort().join(''));
      faces.push(`@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`);
    }
    const percent = (t) => `${round(Math.min(100, (t / this.duration) * 100))}%`;
    const animations = [...this.tracks.values()].map(
      ({ name, frames, timing }) =>
        `.${name}{animation:${name} ${this.duration}s ${timing} infinite backwards;transform-box:fill-box;transform-origin:50% 50%}` +
        `@keyframes ${name}{${frames.map(([t, css]) => `${percent(t)}{${css}}`).join('')}}`,
    );
    const style = [
      ...faces,
      'text{font-family:JBM,ui-monospace,monospace;font-variant-ligatures:none}',
      ...animations,
      '@media (prefers-reduced-motion:reduce){*{animation:none!important}}',
    ].join('\n');
    const { width, height, theme, title } = this;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
      `<title>${esc(title)}</title>`,
      `<style>\n${style}\n</style>`,
      this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '',
      this.rect(1, 1, width - 2, height - 2, { rx: 16, fill: theme.card, stroke: theme.border, extra: 'stroke-width="2"' }),
      ...this.parts,
      '</svg>',
      '',
    ].join('\n');
  }
}

export function createFontLoader() {
  const files = new Map();
  const cache = new Map();
  return {
    async subset(weight, text) {
      const key = `${weight}:${text}`;
      if (!cache.has(key)) {
        if (!files.has(weight)) {
          const file = require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`);
          files.set(weight, await readFile(file));
        }
        const subset = await subsetFont(files.get(weight), text, { targetFormat: 'woff2' });
        cache.set(key, subset.toString('base64'));
      }
      return cache.get(key);
    },
  };
}
