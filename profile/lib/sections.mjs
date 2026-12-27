import { dayLabel, streaks, MONTHS } from './dates.mjs';
import { icon } from './icons.mjs';
import { Card, fitSize, randomLevel, ramp, textWidth, wrap } from './svg.mjs';

export function highlightsHeadingCard(theme, { config, rand }) {
  const title = config.labels.highlights;
  const card = new Card({ width: 1280, height: 92, duration: 12, theme, title });
  card.heading(title, { y: 58 });
  // A strip of contribution squares rippling in from the left.
  const columns = 40;
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < 3; r++) {
      const level = randomLevel(rand);
      const cls = card.anim('pop', 0.3 + c * 0.04 + r * 0.05);
      card.add(card.rect(1256 - (columns - c) * 16, 23 + r * 16, 12, 12, { rx: 3, fill: theme.squares[level], cls }));
    }
  }
  return card;
}

const HIGHLIGHT_WIDTH = 630;

export function highlightLayout(highlight) {
  const titleLines = wrap(highlight.title, 450, 21);
  const sentenceY = 54 + (titleLines.length - 1) * 29 + 40;
  const sentenceLines = wrap(highlight.sentence, HIGHLIGHT_WIDTH - 56, 17);
  const focusY = sentenceY + (sentenceLines.length - 1) * 27 + 42;
  const chips = [];
  let x = 28;
  let y = focusY + 18;
  for (const tag of highlight.tags ?? []) {
    const width = textWidth(tag, 15) + 24;
    if (x + width > HIGHLIGHT_WIDTH - 28 && x > 28) {
      x = 28;
      y += 40;
    }
    chips.push({ tag, x, y, width });
    x += width + 10;
  }
  const height = (chips.at(-1)?.y ?? focusY) + 32 + 24;
  return { titleLines, sentenceY, sentenceLines, focusY, chips, height };
}

export function highlightCard(theme, { highlight, rand, height }) {
  const card = new Card({ width: HIGHLIGHT_WIDTH, height, duration: 12, theme, title: highlight.title });
  const layout = highlightLayout(highlight);

  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 3; r++) {
      const level = randomLevel(rand);
      const cls = card.anim('pop', 0.2 + (c + r) * 0.09);
      card.add(card.rect(HIGHLIGHT_WIDTH - 28 - (6 - c) * 15 + 3, 28 + r * 15, 12, 12, { rx: 3, fill: theme.squares[level], cls }));
    }
  }

  layout.titleLines.forEach((line, i) => {
    card.add(card.text(28, 54 + i * 29, line, { size: 21, weight: 700, cls: card.anim('slide', 0.3) }));
  });
  layout.sentenceLines.forEach((line, i) => {
    const cls = card.anim('rise', 0.7 + i * 0.18);
    card.add(card.text(28, layout.sentenceY + i * 27, line, { size: 17, fill: theme.muted, cls }));
  });
  card.add(
    card.rect(28, layout.focusY - 12, 13, 13, { rx: 3, fill: theme.accent, cls: card.anim('light', 1.6) }),
    card.text(50, layout.focusY, highlight.focus, { size: 17, weight: 700, fill: theme.accentText, cls: card.anim('fade', 1.7) }),
  );
  layout.chips.forEach(({ tag, x, y, width }, i) => {
    card.add(
      `<g class="${card.anim('pop', 2 + i * 0.18)}">`,
      card.rect(x, y, width, 30, { rx: 7, fill: theme.tile, stroke: theme.border }),
      card.text(x + width / 2, y + 20, tag, { size: 15, anchor: 'middle' }),
      '</g>',
    );
  });
  return card;
}

export function linkCard(theme, { link, warn }) {
  const card = new Card({ width: 300, height: 84, duration: 10, theme, title: link.label });
  const size = fitSize(link.label, 220, 24);
  const content = 30 + 14 + textWidth(link.label, size);
  const x = (300 - content) / 2;
  card.add(
    `<g class="${card.anim('pop', 0.2)}">`,
    icon(link.icon, { x, y: 21, size: 30, color: theme.accent, warn }),
    '</g>',
    card.text(x + 44, 36 + size * 0.36, link.label, { size, weight: 700, cls: card.anim('slide', 0.35) }),
  );
  const count = 9;
  for (let i = 0; i < count; i++) {
    const fill = theme.squares[1 + Math.floor((i * 4) / count)];
    card.add(card.rect(150 - (count * 10 - 3) / 2 + i * 10, 65, 7, 7, { rx: 2, fill, cls: card.anim('pop', 0.6 + i * 0.07) }));
  }
  return card;
}

export function footerCard(theme, { config }) {
  const { command, pillars } = config.footer;
  const result = config.footer.result.replaceAll('{count}', pillars.length);
  const card = new Card({ width: 1280, height: 190, duration: 13, theme, title: result });

  // The command types itself, one character at a time, with the cursor following it.
  const size = 22;
  const advance = size * 0.6;
  const perChar = Math.min(0.05, 1 / command.length);
  const typedAt = (i) => 0.2 + i * perChar;
  [...command].forEach((char, i) => {
    if (char === ' ') return;
    const cls = card.track(
      [[0, 'opacity:0'], [typedAt(i), 'opacity:1'], [card.clearTime + 0.4, 'opacity:0'], [card.duration, 'opacity:0']],
      'step-end',
    );
    card.add(card.text(40 + i * advance, 46, char, { size, cls }));
  });
  const at = (chars, opacity) => `opacity:${opacity};transform:translateX(${Math.round((chars - command.length) * advance)}px)`;
  const cursor = card.track(
    [
      [0, at(0, 0)],
      ...[...command].map((_, i) => [typedAt(i), at(i + 1, 1)]),
      [card.clearTime + 0.4, at(command.length, 0)],
      [card.duration, at(0, 0)],
    ],
    'step-end',
  );
  card.add(card.rect(46 + command.length * advance, 28, 11, 22, { rx: 2, fill: theme.accent, cls: cursor }));

  // One segment of squares per pillar, filled one step at a time.
  const gap = 16;
  const segment = (1200 - gap * (pillars.length - 1)) / pillars.length;
  const count = Math.max(1, Math.round((segment + 4) / 20));
  const pitch = (segment + 4) / count;
  const start = typedAt(command.length) + 0.2;
  const stepLength = 0.5;
  pillars.forEach((pillar, p) => {
    const x = 40 + p * (segment + gap);
    const at = start + p * stepLength;
    const fill = ramp(theme.squares.slice(1), pillars.length > 1 ? p / (pillars.length - 1) : 1);
    for (let k = 0; k < count; k++) {
      card.add(card.rect(x + k * pitch, 70, pitch - 4, 18, { rx: 4, fill: theme.empty }));
      card.add(card.rect(x + k * pitch, 70, pitch - 4, 18, { rx: 4, fill, cls: card.anim('pop', at + k * (0.35 / count)) }));
    }
    const style = { size: fitSize(pillar, segment, 16), anchor: 'middle', fill: theme.muted, cls: card.anim('rise', at + 0.2) };
    card.add(card.text(x + segment / 2, 116, pillar, style));
  });

  const done = start + pillars.length * stepLength + 0.2;
  const check = ['....#', '...##', '#.##.', '###..', '.#...'];
  card.add(card.bitmap(40, 143, check, { cell: 4.4, gap: 0.6, fill: theme.accent, cls: (c) => card.anim('pop', done + c * 0.08) }));
  card.add(card.text(80, 163, result, { size: 22, weight: 700, fill: theme.accentText, cls: card.anim('rise', done + 0.3) }));
  return card;
}

export function activityCard(theme, { config, activity, today }) {
  const { labels } = config;
  const card = new Card({ width: 1280, height: 300, duration: 14, theme, title: labels.activity });
  card.heading(labels.activity, activity.sample ? {} : { note: `@${config.username}` });
  if (activity.sample) {
    const width = textWidth(labels.sampleData, 14) + 24;
    card.add(
      card.rect(1252 - width, 28, width, 28, { rx: 8, fill: theme.tile, stroke: theme.accent }),
      card.text(1252 - width / 2, 47, labels.sampleData, { size: 14, weight: 700, anchor: 'middle', fill: theme.accentText }),
    );
  }

  const x0 = 80;
  const y0 = 112;
  const pitch = 16;
  const days = [...activity.days].sort((a, b) => a.date.localeCompare(b.date));
  const time = (date) => Date.parse(`${date}T00:00:00Z`);
  const origin = time(days[0].date) - new Date(time(days[0].date)).getUTCDay() * 86_400_000; // Sunday
  const spot = (day) => {
    const offset = Math.round((time(day.date) - origin) / 86_400_000);
    return { column: Math.floor(offset / 7), row: offset % 7 };
  };
  const cell = (day, extra) => {
    const { column, row } = spot(day);
    return card.rect(x0 + column * pitch, y0 + row * pitch, 13, 13, { rx: 3, ...extra });
  };

  let labelledMonth = -1;
  let labelledColumn = -3;
  const bands = new Map(); // column + row -> fill -> squares popping together
  for (const day of days) {
    const { column, row } = spot(day);
    const month = Number(day.date.slice(5, 7)) - 1;
    if (month !== labelledMonth && column - labelledColumn >= 3 && (row === 0 || column === 0)) {
      card.add(card.text(x0 + column * pitch, y0 - 10, MONTHS[month], { size: 14, fill: theme.muted }));
      labelledMonth = month;
      labelledColumn = column;
    }
    const fill = theme.squares[day.level] ?? theme.empty;
    if (!bands.has(column + row)) bands.set(column + row, new Map());
    const fills = bands.get(column + row);
    fills.set(fill, [...(fills.get(fill) ?? []), [x0 + column * pitch, y0 + row * pitch]]);
  }
  for (const [band, fills] of bands) {
    const paths = [...fills].map(([fill, points]) => card.squares(points, { size: 13, radius: 3, fill }));
    card.add(card.popGroup(paths, { at: 0.3 + band * 0.03, radius: 3 }));
  }
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([name, row]) => {
    card.add(card.text(x0 - 12, y0 + row * pitch + 11, name, { size: 14, fill: theme.muted, anchor: 'end' }));
  });

  // Then the longest streak lights up, one day at a time.
  const { current, longest } = streaks(days, today);
  const streak = longest.length ? days.filter((d) => d.date >= longest.start && d.date <= longest.end) : [];
  const step = Math.min(0.15, 3 / Math.max(1, streak.length));
  streak.forEach((day, k) => {
    const style = { fill: theme.squares[day.level], stroke: theme.text, cls: card.anim('light', 2.6 + k * step) };
    card.add(cell(day, { ...style, extra: 'stroke-width="1.5"' }));
  });

  const legendY = y0 + 7 * pitch + 24;
  card.add(card.text(x0, legendY, 'Less', { size: 14, fill: theme.muted }));
  theme.squares.forEach((fill, i) => card.add(card.rect(x0 + 42 + i * 17, legendY - 11, 12, 12, { rx: 3, fill })));
  card.add(card.text(x0 + 42 + 5 * 17 + 4, legendY, 'More', { size: 14, fill: theme.muted }));
  card.add(
    card.rect(x0 + 200, legendY - 11, 12, 12, { rx: 3, fill: theme.squares[3], stroke: theme.text, extra: 'stroke-width="1.5"' }),
    card.text(x0 + 220, legendY, labels.longestStreak, { size: 14, fill: theme.muted }),
  );

  const count = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? labels.day : labels.days}`;
  const range = (from, to) => (from ? (from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`) : '–');
  const stats = [
    [activity.total.toLocaleString('en-US'), labels.totalContributions, range(days[0].date, days.at(-1).date)],
    [count(current.length), labels.currentStreak, range(current.start, current.end)],
    [count(longest.length), labels.longestStreak, range(longest.start, longest.end)],
  ];
  const x = x0 + 53 * pitch + 30;
  stats.forEach(([value, label, dates], k) => {
    const y = 76 + k * 74;
    card.add(
      `<g class="${card.anim('rise', 0.6 + k * 0.4)}">`,
      [4, 3, 2].map((level, i) => card.rect(x, y + 8 + i * 20, 8, 16, { rx: 2, fill: theme.squares[level] })),
      card.text(x + 20, y + 28, value, { size: 28, weight: 700 }),
      card.text(x + 20, y + 48, label, { size: 15, fill: theme.muted }),
      card.text(x + 20, y + 67, dates, { size: fitSize(dates, card.width - x - 40, 14), fill: theme.muted }),
      '</g>',
    );
  });
  return card;
}
