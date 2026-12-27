export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A month index is year * 12 + month (0-based), so durations are plain subtraction.
export function monthIndex(value) {
  if (value instanceof Date) return value.getUTCFullYear() * 12 + value.getUTCMonth();
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!match) throw new Error(`Invalid month "${value}" in config.json (use YYYY-MM)`);
  return Number(match[1]) * 12 + Number(match[2]) - 1;
}

export const monthLabel = (month) => `${MONTHS[month % 12]} ${Math.floor(month / 12)}`;

export function formatDuration(months) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} yr`, (rest || !years) && `${rest} mo`].filter(Boolean).join(' ');
}

// Whole-number shares that always add up to `total` (largest remainder method).
export function largestRemainder(values, total = 100) {
  const sum = values.reduce((a, b) => a + b, 0);
  if (!sum) return values.map(() => 0);
  const shares = values.map((v) => Math.floor((v * total) / sum));
  const byRemainder = values
    .map((_, i) => i)
    .sort((a, b) => ((values[b] * total) % sum) - ((values[a] * total) % sum) || a - b);
  const missing = total - shares.reduce((a, b) => a + b, 0);
  for (let k = 0; k < missing; k++) shares[byRemainder[k]]++;
  return shares;
}

export function analyseCareer(career, today, azureSince) {
  if (!career?.length) throw new Error('config.json: "career" needs at least one entry');
  const now = monthIndex(today);
  const entries = career.map((entry) => {
    const startMonth = monthIndex(entry.start);
    const current = entry.end === 'present';
    const endMonth = current ? Math.max(now, startMonth) : monthIndex(entry.end);
    if (endMonth < startMonth) throw new Error(`config.json: "${entry.message}" ends before it starts`);
    return { ...entry, startMonth, endMonth, months: endMonth - startMonth, current };
  });
  const chronological = [...entries].sort((a, b) => a.startMonth - b.startMonth);
  const firstMonth = chronological[0].startMonth;

  const groups = [];
  for (const entry of chronological) {
    let group = groups.find((g) => g.name === entry.group);
    if (!group) groups.push((group = { name: entry.group, months: 0 }));
    group.months += entry.months;
  }
  largestRemainder(groups.map((g) => g.months)).forEach((share, i) => {
    groups[i].share = share;
  });

  const totalMonths = groups.reduce((sum, g) => sum + g.months, 0);
  return {
    now,
    entries,
    chronological,
    groups,
    firstMonth,
    totalMonths,
    years: Math.floor(totalMonths / 12),
    azureStart: monthIndex(azureSince),
    azureMonths: now - monthIndex(azureSince),
    currentRole: entries.find((e) => e.current) ?? chronological.at(-1),
  };
}

export const WEEKS = 52;

// Week w of a year starts 7w days after 1 January; the last one also takes 31 December.
// Only weeks from the first career month up to today get a role.
export function weekRows(analysis, today) {
  const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const rows = [];
  for (let year = Math.floor(analysis.firstMonth / 12); year <= today.getUTCFullYear(); year++) {
    const cells = [];
    for (let week = 0; week < WEEKS; week++) {
      let cell = null;
      if (Date.UTC(year, 0, 1 + 7 * week) <= todayMs) {
        const month = monthIndex(new Date(Math.min(Date.UTC(year, 0, 4 + 7 * week), todayMs)));
        const entry = analysis.chronological.findLast((e) => e.startMonth <= month);
        if (entry && (entry.current || month < entry.endMonth)) cell = { entry, month };
      }
      cells.push(cell);
    }
    rows.push({ year, cells });
  }
  return rows;
}

export const weekOfYear = (date) =>
  Math.min(WEEKS - 1, Math.floor((date - Date.UTC(date.getUTCFullYear(), 0, 1)) / (7 * 86_400_000)));

export const dayLabel = (iso) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}`;

const run = (days, from, to) =>
  to > from ? { length: to - from, start: days[from].date, end: days[to - 1].date } : { length: 0 };

export function streaks(days, today) {
  const todayIso = today.toISOString().slice(0, 10);
  const past = days.filter((d) => d.date <= todayIso).sort((a, b) => a.date.localeCompare(b.date));
  let longest = run(past, 0, 0);
  let from = 0;
  past.forEach((day, i) => {
    if (day.count === 0) from = i + 1;
    else if (i + 1 - from > longest.length) longest = run(past, from, i + 1);
  });
  // A quiet "today" does not break the streak until the day is over.
  let end = past.length;
  if (end && past[end - 1].date === todayIso && past[end - 1].count === 0) end--;
  let start = end;
  while (start > 0 && past[start - 1].count > 0) start--;
  return { current: run(past, start, end), longest };
}
