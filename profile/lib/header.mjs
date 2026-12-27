import { icon } from './icons.mjs';
import { glyph } from './pixelfont.mjs';
import { EMPTY, GRID } from './portrait.mjs';
import { Card, fitSize, randomLevel, wrap, wrapAt } from './svg.mjs';

const PHOTO = { x: 22.5, y: 22.5, pitch: 9.4, cell: 7.9 };
const RIGHT = { x: 430, end: 1254 };

export function headerCard(theme, { config, photo, rand }) {
  const card = new Card({ width: 1280, height: 420, duration: 14, theme, title: `${config.fullName}, ${config.role}` });
  drawPortrait(card, photo);
  drawName(card, config.headerName, rand);
  drawIntro(card, config);
  return card;
}

function drawPortrait(card, { cells }) {
  const { theme } = card;
  const spot = (i) => [PHOTO.x + (i % GRID) * PHOTO.pitch, PHOTO.y + Math.floor(i / GRID) * PHOTO.pitch];
  const style = { size: PHOTO.cell, radius: 2 };
  card.add(`<g stroke-width="${style.radius * 2}" stroke-linejoin="round">`);
  card.add(card.squares(cells.map((_, i) => spot(i)), { ...style, fill: theme.empty }), '</g>');

  // Squares pop in along diagonals. Shades flip with the theme so the face never inverts.
  const diagonals = new Map();
  cells.forEach((shade, i) => {
    if (shade === EMPTY) return;
    const d = Math.floor(i / GRID) + (i % GRID);
    const fill = theme.portrait[theme.dark ? shade : 6 - shade];
    if (!diagonals.has(d)) diagonals.set(d, new Map());
    const shades = diagonals.get(d);
    shades.set(fill, [...(shades.get(fill) ?? []), spot(i)]);
  });
  for (const [d, shades] of diagonals) {
    const paths = [...shades].map(([fill, points]) => card.squares(points, { ...style, fill }));
    card.add(card.popGroup(paths, { at: 0.2 + d * 0.028, radius: style.radius }));
  }
}

function drawName(card, name, rand) {
  const { theme } = card;
  const letters = [...name];
  const cols = letters.length * 6 + 1; // 5 columns and a gap per letter, plus a margin on each side
  const rows = 9;
  const pitch = Math.min(16, (RIGHT.end - RIGHT.x) / cols);
  const cell = pitch * 0.83;
  const style = { size: cell, radius: pitch * 0.2 };
  const top = 50;
  const width = cols * pitch - (pitch - cell);
  const height = rows * pitch - (pitch - cell);
  const lit = new Set();
  letters.forEach((letter, k) =>
    glyph(letter).forEach((line, gy) =>
      [...line].forEach((bit, gx) => bit === '#' && lit.add(`${gy + 1},${1 + k * 6 + gx}`)),
    ),
  );
  const spot = (row, col) => [RIGHT.x + col * pitch, top + row * pitch];

  const empties = [];
  const noise = [];
  const nameSquares = [];
  const mask = [];
  for (let col = 0; col < cols; col++) {
    const lightAt = 1.6 + col * 0.03;
    const halves = [[], []];
    const nameColumn = [];
    for (let row = 0; row < rows; row++) {
      empties.push(spot(row, col));
      const level = randomLevel(rand);
      const half = rand() < 0.5 ? 0 : 1;
      if (level) halves[half].push([level, spot(row, col)]);
      if (lit.has(`${row},${col}`)) {
        nameColumn.push(spot(row, col));
        mask.push(card.rect(...spot(row, col), cell, cell, { rx: style.radius, fill: '#fff' }));
      }
    }

    // A random contribution graph that makes way for the name, column by column.
    const column = halves.flatMap((squares) => {
      const paths = [1, 2, 3, 4]
        .map((level) => [level, squares.filter(([l]) => l === level).map(([, p]) => p)])
        .filter(([, points]) => points.length)
        .map(([level, points]) => card.squares(points, { ...style, fill: theme.squares[level] }));
      return paths.length ? card.popGroup(paths, { at: 0.1 + rand() * 0.9, radius: style.radius }) : [];
    });
    const fade = card.track([
      [0, 'opacity:1'],
      [lightAt, 'opacity:1'],
      [lightAt + 0.35, 'opacity:0'],
      [card.duration, 'opacity:0'],
    ]);
    noise.push(`<g class="${fade}" opacity="0">`, ...column, '</g>');

    if (nameColumn.length) {
      const squares = card.squares(nameColumn, { ...style, fill: theme.full });
      nameSquares.push(...card.popGroup(squares, { at: lightAt, radius: style.radius, grow: pitch * 0.45 }));
    }
  }
  card.add(`<g stroke-width="${style.radius * 2}" stroke-linejoin="round">`);
  card.add(card.squares(empties, { ...style, fill: theme.empty }), '</g>', noise, nameSquares);

  // A soft light sweeps across the finished name, twice per loop.
  const band = 160;
  const still = (t, o) => [t, `opacity:${o};transform:translateX(0px)`];
  const moved = (t, o) => [t, `opacity:${o};transform:translateX(${Math.round(width + band)}px)`];
  const sweep = card.track(
    [
      still(0, 0), still(3.9, 0), still(3.95, 1), moved(5.35, 1), moved(5.4, 0),
      still(8.8, 0), still(8.85, 1), moved(10.25, 1), moved(10.3, 0), still(card.duration, 0),
    ],
    'linear',
  );
  const glint = theme.dark ? 0.7 : 0.75;
  card.defs.push(
    `<linearGradient id="glint"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${glint}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
    `<mask id="name-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${card.width}" height="${card.height}">${mask.join('')}</mask>`,
  );
  const light = card.rect(RIGHT.x - band, top, band, height, { rx: 0, fill: 'url(#glint)', cls: sweep, extra: 'opacity="0"' });
  card.add(`<g mask="url(#name-mask)">${light}</g>`);
}

function drawIntro(card, config) {
  const { theme } = card;
  const width = RIGHT.end - RIGHT.x;
  let y = 232;
  wrapAt(config.role, ' · ', width, 22).forEach((line, i) => {
    if (i) y += 30;
    const style = { size: fitSize(line, width, 23), weight: 700, cls: card.anim('rise', 2.5 + i * 0.2) };
    card.add(card.text(RIGHT.x, y, line, style));
  });

  y += 20;
  [4, 3, 2, 1].forEach((level, i) => {
    const cls = card.anim('pop', 2.8 + i * 0.08);
    card.add(card.rect(RIGHT.x + i * 14, y, 10, 10, { rx: 2.5, fill: theme.squares[level], cls }));
  });

  y += 44;
  wrap(config.tagline, width, 18).forEach((line, i) => {
    if (i) y += 28;
    const style = { size: 18, fill: theme.muted, cls: card.anim('rise', 3 + i * 0.2) };
    card.add(card.text(RIGHT.x, y, line, style));
  });

  y += 46;
  card.add(
    `<g class="${card.anim('rise', 3.4)}">`,
    icon('pin', { x: RIGHT.x - 3, y: y - 18, size: 22, color: theme.accent }),
    card.text(RIGHT.x + 26, y, config.location, { size: 18 }),
    '</g>',
  );
}
