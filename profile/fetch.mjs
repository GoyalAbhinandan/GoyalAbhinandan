// Reads the public contribution calendar for the optional activity card.
// Does nothing unless config.json has "githubActivity": true and GITHUB_TOKEN is set.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const profile = import.meta.dirname;
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

async function fetchActivity() {
  const config = JSON.parse(await readFile(path.join(profile, 'config.json'), 'utf8'));
  if (config.githubActivity !== true) return console.log('githubActivity is false: nothing to fetch.');
  const token = process.env.GITHUB_TOKEN;
  if (!token) return console.log('No GITHUB_TOKEN: skipping the GitHub activity card.');

  try {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
      body: JSON.stringify({ query: QUERY, variables: { login: config.username } }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.json();
    const calendar = body.data?.user?.contributionsCollection?.contributionCalendar;
    if (!response.ok || !calendar) {
      const reason = body.errors?.[0]?.message ?? body.message ?? `HTTP ${response.status}`;
      return console.log(`No contribution data from GitHub (${reason}): skipping the activity card.`);
    }
    const days = calendar.weeks
      .flatMap((week) => week.contributionDays)
      .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 }));
    await mkdir(path.join(profile, 'data'), { recursive: true });
    await writeFile(
      path.join(profile, 'data', 'github.json'),
      `${JSON.stringify({ username: config.username, total: calendar.totalContributions, days })}\n`,
    );
    console.log(`Saved ${days.length} days of public contributions.`);
  } catch (error) {
    console.log(`Could not read GitHub activity (${error.message}): skipping the activity card.`);
  }
}

await fetchActivity();
