import { formatDuration, monthLabel, MONTHS, weekOfYear, weekRows, WEEKS } from './dates.mjs';
import { Card, fitSize, groupColour, mix, ramp, sha, textWidth, wrap } from './svg.mjs';

const colourFor = (theme, career, name) =>
  groupColour(theme, career.groups.findIndex((g) => g.name === name), career.groups.length);

const until = (item, labels) => (item.current ? labels.present : monthLabel(item.endMonth));

export function careerLogCard(theme, { config, career }) {
  const { labels } = config;
  const commits = [...career.chronological].reverse(); // newest first, like git log
  const X = { node: 40, text: 68, end: 1252 };
  const head = '(HEAD -> main)';

  let y = 124;
  const rows = commits.map((commit, i) => {
    const hash = sha(`${commit.message}|${commit.start}|${commit.end}`);
    const dates = `${monthLabel(commit.startMonth)} – ${until(commit, labels)}`;
    const indent = X.text + textWidth(`${hash} `, 18);
    const headWidth = i === 0 ? textWidth(`${head} `, 18) : 0;
    const firstWidth = X.end - textWidth(dates, 16) - 28 - indent - headWidth;
    const lines = wrap(commit.message, (n) => (n ? X.end - indent : firstWidth), 18);
    const row = { commit, hash, dates, indent, headWidth, lines, y };
    y += lines.length * 27 + 46;
    return row;
  });

  const card = new Card({ width: 1280, height: y - 26, duration: 13, theme, title: labels.careerLog });
  card.heading(labels.careerLog);
  card.add(card.text(28, 86, labels.careerLogCommand, { size: 16, fill: theme.muted, cls: card.anim('slide', 0.25) }));

  const appear = (i) => 0.5 + i * 0.6;
  rows.forEach(({ commit, hash, dates, indent, headWidth, lines, y: top }, i) => {
    const at = appear(i);
    const nodeY = top - 6;
    // The branch line is a column of small squares that draws down towards the next commit.
    const next = rows[i + 1];
    if (next) {
      const count = Math.floor((next.y - 6 - nodeY - 22) / 11) + 1;
      for (let k = 0; k < count; k++) {
        const cls = card.anim('pop', at + 0.15 + (k / count) * 0.45);
        card.add(card.rect(X.node - 3, nodeY + 14 + k * 11, 6, 6, { rx: 1.5, fill: theme.squares[2], cls }));
      }
    }
    const fill = colourFor(theme, career, commit.group);
    card.add(card.rect(X.node - 8, nodeY - 8, 16, 16, { rx: 4, fill, cls: card.anim('pop', at) }));

    const line = [card.text(X.text, top, hash, { fill: theme.accentText })];
    if (i === 0) line.push(card.text(indent, top, head, { weight: 700, fill: theme.accentText }));
    lines.forEach((text, n) => line.push(card.text(n ? indent : indent + headWidth, top + n * 27, text)));
    line.push(card.text(X.end, top, dates, { size: 16, fill: theme.muted, anchor: 'end' }));
    card.add(`<g class="${card.anim('slide', at + 0.08)}">`, line, '</g>');

    const role = `${commit.title} · ${commit.team}`;
    const style = { size: fitSize(role, X.end - indent, 16), fill: theme.muted, cls: card.anim('fade', at + 0.3) };
    card.add(card.text(indent, top + lines.length * 27, role, style));
  });
  return card;
}

export function numbersCard(theme, { config, career }) {
  const { labels } = config;
  const card = new Card({ width: 630, height: 400, duration: 12, theme, title: labels.numbers });
  card.heading(labels.numbers, { note: labels.logScale });

  const azureYears = Math.floor(career.azureMonths / 12);
  const values = [
    { n: career.years, shown: `${career.years}+`, label: labels.years },
    { n: azureYears, shown: `${azureYears}+`, label: labels.azureYears },
    { n: config.certifications.length, label: labels.certifications },
    { n: config.stack.length, label: labels.expertise },
    { n: config.awards.length, label: labels.awards },
  ];
  const max = Math.max(...values.map((v) => v.n));
  const levels = 10;
  const block = 18;
  const pitch = 21;
  const base = 318;
  values.forEach((value, t) => {
    const centre = 28 + (574 / values.length) * (t + 0.5);
    const left = centre - (block + pitch) / 2;
    // Log scale, so a tower of 2 stays visible next to a tower of 16.
    const height = value.n ? Math.max(1, Math.round((levels * Math.log1p(value.n)) / Math.log1p(max))) : 0;
    const start = 0.3 + t * 0.25;
    for (let row = 0; row < height; row++) {
      const fill = ramp([theme.squares[4], theme.squares[3], theme.squares[2]], height > 1 ? row / (height - 1) : 0);
      const cls = card.anim('drop', start + row * 0.08);
      for (const side of [0, 1]) {
        card.add(card.rect(left + side * pitch, base - (row + 1) * pitch + 3, block, block, { rx: 4, fill, cls }));
      }
    }
    const number = { size: 30, weight: 700, anchor: 'middle', cls: card.anim('rise', start + height * 0.08 + 0.35) };
    card.add(card.text(centre, base - height * pitch - 10, value.shown ?? String(value.n), number));
    for (const side of [0, 1]) card.add(card.rect(left + side * pitch, base + 6, block, 5, { rx: 2, fill: theme.empty }));
    wrap(value.label, 112, 15).forEach((line, k) => {
      const style = { size: 15, fill: theme.muted, anchor: 'middle', cls: card.anim('fade', start + 0.2) };
      card.add(card.text(centre, base + 36 + k * 20, line, style));
    });
  });
  return card;
}

export function timeCard(theme, { config, career }) {
  const { labels } = config;
  const card = new Card({ width: 630, height: 400, duration: 12, theme, title: labels.timeByPlatform });
  card.heading(labels.timeByPlatform);

  const pitch = 28;
  const place = (k) => [28 + (k % 10) * pitch, 84 + Math.floor(k / 10) * pitch];
  for (let k = 0; k < 100; k++) card.add(card.rect(...place(k), 24, 24, { rx: 5, fill: theme.empty }));

  // One square per 1% of career time, oldest group first.
  const squares = career.groups.flatMap((g) => Array(g.share).fill(g.name));
  const step = 0.03;
  squares.forEach((name, k) => {
    const style = { rx: 5, fill: colourFor(theme, career, name), cls: card.anim('pop', 0.3 + k * step) };
    card.add(card.rect(...place(k), 24, 24, style));
  });

  const x = 334;
  const width = 630 - 16 - x - 28;
  const entries = career.groups.map((group) => ({ group, names: wrap(group.name, width, 17) }));
  const heights = entries.map((e) => e.names.length * 22 + 24);
  const gap = Math.min(30, (276 - heights.reduce((a, b) => a + b, 0)) / Math.max(1, entries.length - 1));
  let y = 84 + (276 - heights.reduce((a, b) => a + b, 0) - gap * (entries.length - 1)) / 2;
  let filled = 0;
  entries.forEach(({ group, names }, i) => {
    const at = 0.3 + filled * step;
    filled += group.share;
    const detail = `${group.share}% · ${formatDuration(group.months)}`;
    card.add(
      `<g class="${card.anim('slide', at)}">`,
      card.rect(x, y + 2, 18, 18, { rx: 4, fill: colourFor(theme, career, group.name) }),
      names.map((line, k) => card.text(x + 28, y + 17 + k * 22, line, { size: 17, weight: 700 })),
      card.text(x + 28, y + 17 + names.length * 22, detail, { size: 16, fill: theme.muted }),
      '</g>',
    );
    y += heights[i] + gap;
  });
  return card;
}

export function careerGraphCard(theme, { config, career, today }) {
  const { labels } = config;
  const rows = weekRows(career, today);
  const x0 = 86;
  const y0 = 112;
  const pitch = 16;
  const legendY = y0 + rows.length * pitch + 30;
  const panelX = x0 + WEEKS * pitch + 24;
  const card = new Card({
    width: 1280,
    height: Math.max(legendY + 24, 348),
    duration: 14,
    theme,
    title: labels.careerGraph,
  });
  card.heading(labels.careerGraph, { note: labels.careerGraphNote });

  MONTHS.forEach((month, i) => {
    const column = weekOfYear(new Date(Date.UTC(today.getUTCFullYear(), i, 1)));
    card.add(card.text(x0 + column * pitch, y0 - 10, month, { size: 15, fill: theme.muted }));
  });

  const cell = (r, c, extra) => card.rect(x0 + c * pitch, y0 + r * pitch, 13, 13, { rx: 3, ...extra });
  const history = new Map(); // build time -> fill -> squares popping together
  const azure = [];
  rows.forEach(({ year, cells }, r) => {
    card.add(card.text(x0 - 12, y0 + r * pitch + 11.5, String(year), { size: 15, fill: theme.muted, anchor: 'end' }));
    cells.forEach((week, c) => {
      if (!week) return;
      const colour = colourFor(theme, career, week.entry.group);
      const onAzure = week.month >= career.azureStart;
      if (onAzure) azure.push({ r, c, colour });
      // Azure weeks start faint and are lit one at a time afterwards.
      const fill = onAzure ? mix(theme.card, colour, 0.3) : colour;
      const at = Math.round((0.3 + c * 0.012 + r * 0.05) * 25) / 25;
      if (!history.has(at)) history.set(at, new Map());
      const fills = history.get(at);
      fills.set(fill, [...(fills.get(fill) ?? []), [x0 + c * pitch, y0 + r * pitch]]);
    });
  });
  for (const [at, fills] of history) {
    const paths = [...fills].map(([fill, points]) => card.squares(points, { size: 13, radius: 3, fill }));
    card.add(card.popGroup(paths, { at, radius: 3 }));
  }
  const lights = card.sequence(azure.length, { start: 2.2, step: 0.012 });
  card.add(`<g class="${lights.group}">`);
  azure.forEach(({ r, c, colour }, k) => card.add(cell(r, c, { fill: colour, ...lights.item(k) })));
  card.add('</g>');

  let legendX = x0;
  for (const group of career.groups) {
    card.add(
      card.rect(legendX, legendY - 12, 13, 13, { rx: 3, fill: colourFor(theme, career, group.name) }),
      card.text(legendX + 20, legendY, group.name, { size: 15, fill: theme.muted }),
    );
    legendX += 20 + textWidth(group.name, 15) + 30;
  }

  const { currentRole } = career;
  const range = (from) => `${monthLabel(from)} – ${until(currentRole, labels)}`;
  const stats = [
    [labels.totalExperience, career.totalMonths, range(career.firstMonth)],
    [labels.azureTime, career.azureMonths, range(career.azureStart)],
    [labels.currentRole, currentRole.months, range(currentRole.startMonth)],
  ];
  stats.forEach(([label, months, dates], k) => {
    const y = 90 + k * 80;
    const x = panelX + 20;
    card.add(
      `<g class="${card.anim('rise', 0.6 + k * 0.4)}">`,
      [4, 3, 2].map((level, i) => card.rect(panelX, y + 8 + i * 22, 8, 18, { rx: 2, fill: theme.squares[level] })),
      card.text(x, y + 18, label, { size: 16, fill: theme.muted }),
      card.text(x, y + 50, formatDuration(months), { size: 30, weight: 700 }),
      card.text(x, y + 71, dates, { size: 15, fill: theme.muted }),
      '</g>',
    );
  });
  return card;
}
