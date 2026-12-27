// Draws every profile card from config.json (light and dark) and writes README.md.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { careerGraphCard, careerLogCard, numbersCard, timeCard } from './lib/career.mjs';
import { analyseCareer, dayLabel, formatDuration, monthLabel, streaks } from './lib/dates.mjs';
import { headerCard } from './lib/header.mjs';
import { portrait } from './lib/portrait.mjs';
import { activityCard, footerCard, highlightCard, highlightLayout, highlightsHeadingCard, linkCard } from './lib/sections.mjs';
import { buildTheme, createFontLoader, esc, seededRandom } from './lib/svg.mjs';
import { credentialsCard, stackCard } from './lib/tiles.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MODES = ['light', 'dark'];
const DAY = 86_400_000;

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Placeholder days for the activity card when nothing has been fetched; the card says "Sample data".
function sampleActivity(today, rand) {
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const start = end - (52 * 7 + today.getUTCDay()) * DAY;
  const busy = start + Math.floor(rand() * 40 * 7) * DAY;
  const days = [];
  for (let t = start; t <= end; t += DAY) {
    const weekend = [0, 6].includes(new Date(t).getUTCDay());
    const active = (t >= busy && t < busy + 19 * DAY) || t > end - 5 * DAY || rand() < (weekend ? 0.2 : 0.62);
    const level = active ? 1 + Math.floor(rand() ** 2 * 4) : 0;
    days.push({ date: new Date(t).toISOString().slice(0, 10), count: level && level * 2 - 1, level });
  }
  return { sample: true, total: days.reduce((sum, d) => sum + d.count, 0), days };
}

async function readActivity(config, profile, today) {
  if (config.githubActivity !== true) return null;
  try {
    const data = JSON.parse(await readFile(path.join(profile, 'data', 'github.json'), 'utf8'));
    if (data.username === config.username && data.days?.length) return data;
  } catch {
    // Nothing fetched yet: fall through to sample data.
  }
  return sampleActivity(today, seededRandom(`${config.username}:activity`));
}

// The page, row by row. Each card has a file name, README width, alt text and a draw(theme) function.
function layout({ config, career, photo, activity, today, warn }) {
  const { labels, footer } = config;
  const rand = (key) => seededRandom(`${config.username}:${key}`);
  const card = (name, alt, draw, { width = '100%', link } = {}) => ({ name, alt, draw, width, link });
  const list = (items) => items.join(', ');
  const until = (e) => (e.current ? labels.present : monthLabel(e.endMonth));
  const newestFirst = [...career.chronological].reverse();
  const { currentRole } = career;

  const credentials = [
    `${labels.credentials}: ${list(config.certifications.map((c) => `${c.code} ${c.name}`))}.`,
    `Awards: ${list((config.awards ?? []).map((a) => `${a.name} ${a.year}`))}.`,
    config.education && `Education: ${config.education.degree}, ${config.education.school}, ${config.education.year}.`,
  ].filter(Boolean).join(' ');

  const linkedIn = config.links.find((l) => l.label === config.highlightsLink)?.url;
  const height = Math.max(0, ...config.highlights.map((h) => highlightLayout(h).height));
  const highlights = config.highlights.map((highlight, i) =>
    card(
      `highlight-${i + 1}-${slug(highlight.title)}`,
      `${highlight.title}. ${highlight.sentence} Focus: ${highlight.focus}. Tags: ${list(highlight.tags ?? [])}.`,
      (theme) => highlightCard(theme, { highlight, height, rand: rand(`highlight:${highlight.title}`) }),
      { width: '49%', link: highlight.link ?? linkedIn },
    ),
  );
  // Link buttons share a row, up to five: 23% wide for four, 19% for five.
  const linksPerRow = Math.min(Math.max(config.links.length, 4), 5);
  const links = config.links.map((link) =>
    card(`link-${slug(link.label)}`, link.label, (theme) => linkCard(theme, { link, warn }),
      { width: `${Math.floor(95 / linksPerRow)}%`, link: link.url }),
  );
  const pairs = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

  return [
    [card('header', `${config.fullName}. ${config.role}. ${config.tagline}. ${config.location}. Portrait drawn in squares.`,
      (theme) => headerCard(theme, { config, photo, rand: rand('header') }))],
    [card('career-log',
      `${labels.careerLog}: ${newestFirst.map((e) => `${monthLabel(e.startMonth)} to ${until(e)}, ${e.title}, ${e.team}. ${e.message}`).join('; ')}.`,
      (theme) => careerLogCard(theme, { config, career }))],
    [card('stack', `${labels.stack}: ${list(config.stack.map((s) => s.name))}.`,
      (theme) => stackCard(theme, { config, warn }))],
    [card('credentials', credentials, (theme) => credentialsCard(theme, { config }))],
    [
      card('career-numbers',
        `${labels.numbers}: ${career.years}+ ${labels.years}, ${Math.floor(career.azureMonths / 12)}+ ${labels.azureYears}, ` +
          `${config.certifications.length} ${labels.certifications}, ${config.stack.length} ${labels.expertise}, ${config.awards.length} ${labels.awards}.`,
        (theme) => numbersCard(theme, { config, career }), { width: '49%' }),
      card('time-by-platform',
        `${labels.timeByPlatform}: ${list(career.groups.map((g) => `${g.name} ${g.share}% (${formatDuration(g.months)})`))}.`,
        (theme) => timeCard(theme, { config, career }), { width: '49%' }),
    ],
    [card('career-graph',
      `${labels.careerGraph}, ${labels.careerGraphNote}, ${monthLabel(career.firstMonth)} to ${monthLabel(career.now)}. ` +
        `${labels.totalExperience}: ${formatDuration(career.totalMonths)}. ` +
        `${labels.azureTime}: ${formatDuration(career.azureMonths)} since ${monthLabel(career.azureStart)}. ` +
        `${labels.currentRole}: ${formatDuration(currentRole.months)} since ${monthLabel(currentRole.startMonth)}.`,
      (theme) => careerGraphCard(theme, { config, career, today }))],
    activity && [card('github-activity', activityAlt(labels, activity, today),
      (theme) => activityCard(theme, { config, activity, today }))],
    [card('highlights', labels.highlights,
      (theme) => highlightsHeadingCard(theme, { config, rand: rand('highlights') }))],
    ...pairs(highlights, 2),
    ...pairs(links, linksPerRow),
    [card('footer', `${footer.command}: ${list(footer.pillars)}. ${footer.result.replaceAll('{count}', footer.pillars.length)}`,
      (theme) => footerCard(theme, { config }))],
  ].filter(Boolean);
}

function activityAlt(labels, activity, today) {
  const { longest } = streaks(activity.days, today);
  const span = longest.length ? ` (${dayLabel(longest.start)} to ${dayLabel(longest.end)})` : '';
  const sample = activity.sample ? `${labels.sampleData}. ` : '';
  return `${labels.activity}. ${sample}${activity.total} ${labels.totalContributions}. ${labels.longestStreak}: ${longest.length} ${labels.days}${span}.`;
}

function picture({ name, alt, width, link }) {
  const image =
    `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">` +
    `<img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
  return link ? `<a href="${esc(link)}">${image}</a>` : image;
}

// `headerLink` is a plain text link under the header, so it shows without scrolling.
function readme(rows, headerLink) {
  const blocks = rows.map((row) => `<p align="center">\n${row.map(picture).join('\n')}\n</p>`);
  if (headerLink) {
    const { url, text } = headerLink;
    blocks.splice(1, 0, `<p align="center">\n🌐 <a href="${esc(url)}"><strong>${esc(text)}</strong></a>\n</p>`);
  }
  return `<!-- Generated by profile/render.mjs. Edit profile/config.json instead of this file. -->\n\n${blocks.join('\n\n')}\n`;
}

export async function render({ root = ROOT, today = new Date(), log = console.log } = {}) {
  const profile = path.join(root, 'profile');
  const cardsDir = path.join(profile, 'cards');
  const config = JSON.parse(await readFile(path.join(profile, 'config.json'), 'utf8'));

  const warnings = new Set();
  const warn = (message) => {
    if (!warnings.has(message)) log(`Warning: ${message}`);
    warnings.add(message);
  };

  const career = analyseCareer(config.career, today, config.azureSince);
  config.tagline = config.tagline.replaceAll('{years}', career.years);
  const photo = await portrait(path.join(profile, config.photo ?? 'photo.jpg'), { crop: config.photoCrop, warn });
  if (photo.silhouette) log(`profile/${config.photo ?? 'photo.jpg'} is missing: drew a neutral silhouette in the header instead.`);
  const activity = await readActivity(config, profile, today);
  if (activity?.sample) log('No GitHub activity data: the activity card shows labelled sample data.');

  const fonts = createFontLoader();
  const themes = MODES.map((mode) => buildTheme(config.colors, mode));
  const rows = layout({ config, career, photo, activity, today, warn });

  await mkdir(cardsDir, { recursive: true });
  const written = new Set();
  for (const item of rows.flat()) {
    for (const theme of themes) {
      const file = `${item.name}-${theme.mode}.svg`;
      await writeFile(path.join(cardsDir, file), await item.draw(theme).toSVG(fonts));
      written.add(file);
    }
  }
  // Drop cards that are no longer part of the page (removed highlight, activity switched off, ...).
  for (const file of await readdir(cardsDir)) {
    if (file.endsWith('.svg') && !written.has(file)) await rm(path.join(cardsDir, file));
  }
  const target = config.links.find((l) => l.label === config.headerLink);
  await writeFile(path.join(root, 'README.md'),
    readme(rows, target && { url: target.url, text: config.labels.headerLink ?? target.label }));
  log(`Rendered ${written.size} cards and README.md.`);
  return { files: [...written] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await render({ today: process.env.RENDER_DATE ? new Date(process.env.RENDER_DATE) : new Date() });
}
