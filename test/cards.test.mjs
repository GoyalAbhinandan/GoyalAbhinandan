import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { analyseCareer, streaks } from '../profile/lib/dates.mjs';
import { render } from '../profile/render.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TODAY = new Date('2026-12-27T12:00:00Z');
const config = JSON.parse(await readFile(path.join(ROOT, 'profile', 'config.json'), 'utf8'));
let tmp;

// A scratch copy of the project with the activity card switched on.
before(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), 'profile-cards-'));
  await mkdir(path.join(tmp, 'profile'));
  await cp(path.join(ROOT, 'profile', 'photo.jpg'), path.join(tmp, 'profile', 'photo.jpg'));
  await cp(path.join(ROOT, 'profile', 'fetch.mjs'), path.join(tmp, 'profile', 'fetch.mjs'));
  await writeFile(path.join(tmp, 'profile', 'config.json'), JSON.stringify({ ...config, githubActivity: true }));
});
after(() => rm(tmp, { recursive: true, force: true }));

const card = (name) => readFile(path.join(tmp, 'profile', 'cards', name), 'utf8');

test('durations, shares and counts come from the dates', () => {
  const career = analyseCareer(config.career, TODAY, config.azureSince);
  assert.equal(career.totalMonths, 130); // Feb 2016 to Dec 2026
  assert.equal(career.azureMonths, 72);
  assert.equal(career.currentRole.months, 7);
  assert.deepEqual(career.groups.map((g) => [g.name, g.months, g.share]), [
    ['Windows Server infrastructure', 58, 45],
    ['Azure IaaS and PaaS', 65, 50],
    ['Azure architecture reviews', 7, 5],
  ]);
});

test('streaks carry their dates, and a broken streak has none', () => {
  const days = [1, 1, 1, 0, 1, 0, 0].map((count, i) => ({ date: `2026-12-${21 + i}`, count }));
  assert.deepEqual(streaks(days, TODAY), {
    longest: { length: 3, start: '2026-12-21', end: '2026-12-23' },
    current: { length: 0 },
  });
});

test('every card is valid, self-contained SVG and is shown in the README', async () => {
  await render({ root: tmp, today: TODAY, log: () => {} });
  const readme = await readFile(path.join(tmp, 'README.md'), 'utf8');
  const files = await readdir(path.join(tmp, 'profile', 'cards'));
  for (const file of files) {
    const svg = await card(file);
    await sharp(Buffer.from(svg)).stats(); // throws on malformed XML
    assert.doesNotMatch(svg, /<script|<image|href=|url\((?!#|data:)|@import/, file);
    assert.match(svg, /@font-face\{[^}]*url\(data:font\/woff2;base64,/, file);
    assert.match(svg, /prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}\}/, file);
    assert.ok(readme.includes(`profile/cards/${file}`), `${file} is not in the README`);
  }
  for (const [, alt] of readme.matchAll(/<img [^>]*alt="([^"]*)"/g)) assert.ok(alt.length > 0);
  const website = config.links.find((l) => l.label === config.headerLink);
  if (website) assert.ok(readme.split('</p>')[1].includes(`href="${website.url}"`), 'the website link sits under the header');
  const linkRows = readme.split('</p>').filter((row) => row.includes('profile/cards/link-'));
  assert.equal(linkRows.length, Math.ceil(config.links.length / 5), 'up to five link buttons share a row');
  assert.match(await card('github-activity-light.svg'), />Sample data</);
});

test('fetched activity replaces the sample data', async () => {
  const days = Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, count: 2, level: 1 }));
  await mkdir(path.join(tmp, 'profile', 'data'), { recursive: true });
  await writeFile(path.join(tmp, 'profile', 'data', 'github.json'), JSON.stringify({ username: config.username, total: 60, days }));
  await render({ root: tmp, today: TODAY, log: () => {} });
  const svg = await card('github-activity-dark.svg');
  assert.doesNotMatch(svg, /Sample data/);
  assert.match(svg, />30 days</);
});

test('fetch without a token prints a message and succeeds', async () => {
  const env = { ...process.env };
  delete env.GITHUB_TOKEN;
  const { stdout } = await promisify(execFile)(process.execPath, [path.join(tmp, 'profile', 'fetch.mjs')], { env });
  assert.match(stdout, /No GITHUB_TOKEN/);
});
