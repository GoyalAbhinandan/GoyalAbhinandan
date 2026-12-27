import { icon } from './icons.mjs';
import { Card, fitSize, wrap } from './svg.mjs';

const TILE = 144;
const GAP = 12;
const LEFT = 22;
const TOP = 76;
const PER_ROW = 8;

const heightFor = (rows) => TOP + rows * (TILE + GAP) - GAP + 22;
const widthOf = (units) => units * TILE + (units - 1) * GAP;

// A tile that flips in; `content` is drawn on top of its background.
function tile(card, x, y, width, at, content) {
  const { theme } = card;
  card.add(
    `<g class="${card.anim('flip', at)}">`,
    card.rect(x, y, width, TILE, { rx: 14, fill: theme.tile, stroke: theme.border }),
    content,
    '</g>',
  );
}

export function stackCard(theme, { config, warn }) {
  const { labels, stack } = config;
  const card = new Card({
    width: 1280,
    height: heightFor(Math.ceil(stack.length / PER_ROW)),
    duration: 12,
    theme,
    title: labels.stack,
  });
  card.heading(labels.stack, { note: `${stack.length} ${labels.expertise}` });

  const step = Math.min(0.14, 2.6 / stack.length);
  stack.forEach((item, i) => {
    const x = LEFT + (i % PER_ROW) * (TILE + GAP);
    const y = TOP + Math.floor(i / PER_ROW) * (TILE + GAP);
    const lines = wrap(item.name, TILE - 12, 16);
    const firstLine = lines.length > 1 ? y + 104 : y + 114;
    tile(card, x, y, TILE, 0.3 + i * step, [
      icon(item.icon, { x: x + (TILE - 50) / 2, y: y + 28, size: 50, color: theme.accent, warn }),
      ...lines.map((line, k) => card.text(x + TILE / 2, firstLine + k * 20, line, { size: 16, anchor: 'middle' })),
    ]);
  });
  return card;
}

// Pixel markers that tell certifications, awards and education apart.
const MARKERS = {
  certification: null,
  award: ['..#..', '#####', '.###.', '.#.#.', '#...#'],
  education: ['...#...', '.#####.', '#######', '..###.#', '..###..'],
};

export function credentialsCard(theme, { config }) {
  const { labels, certifications, awards = [], education } = config;
  const items = [
    ...certifications.map((c) => ({ kind: 'certification', title: c.code, notes: [c.name], wide: c.wide })),
    ...awards.map((a) => ({ kind: 'award', title: String(a.year), notes: [a.name] })),
    ...(education ? [{ kind: 'education', title: String(education.year), notes: [education.degree, education.school] }] : []),
  ];

  // Tiles flow eight units to a row; a wide tile takes two.
  let column = 0;
  let row = 0;
  const placed = items.map((item) => {
    const units = item.wide ? 2 : 1;
    if (column + units > PER_ROW) {
      column = 0;
      row++;
    }
    const spot = { item, units, x: LEFT + column * (TILE + GAP), y: TOP + row * (TILE + GAP) };
    column += units;
    return spot;
  });

  const card = new Card({ width: 1280, height: heightFor(row + 1), duration: 12, theme, title: labels.credentials });
  card.heading(labels.credentials);

  const step = Math.min(0.15, 2.6 / placed.length);
  placed.forEach(({ item, units, x, y }, i) => {
    const width = widthOf(units);
    const centre = x + width / 2;
    const sizes = item.notes.length > 1 ? [13, 12] : [14];
    const lines = item.notes.flatMap((note, k) =>
      wrap(note, width - 10, sizes[k]).map((line) => ({ line, size: sizes[k], muted: k > 0 || item.notes.length === 1 })),
    );
    const lineHeight = lines.length > 3 ? 14 : 18;
    // One title baseline for every tile; only a long degree and school need it higher.
    const titleY = lines.length > 3 ? y + 54 : y + 66;
    const marker = MARKERS[item.kind]
      ? card.bitmap(x + 13, y + 12, MARKERS[item.kind], { cell: 3, gap: 0.5, fill: theme.accent })
      : [1, 2, 3].map((level, k) => card.rect(x + 13 + k * 11, y + 13, 8, 8, { rx: 2, fill: theme.squares[level] }));
    tile(card, x, y, width, 0.3 + i * step, [
      ...marker,
      card.text(centre, titleY, item.title, { size: fitSize(item.title, width - 14, 30), weight: 700, anchor: 'middle' }),
      ...lines.map(({ line, size, muted }, k) => {
        const style = { size, anchor: 'middle', fill: muted ? theme.muted : theme.text };
        return card.text(centre, titleY + 26 + k * lineHeight, line, style);
      }),
    ]);
  });
  return card;
}
