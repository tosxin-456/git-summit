const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));

export const validName = n => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(n);

/** Reads GitHub's public contribution calendar page into [{date, count, level}]. */
export function parseCalendar(html) {
  const counts = {};
  for (const [, tag, text] of html.matchAll(/<tool-tip([^>]*)>([^<]*)<\/tool-tip>/g)) {
    const n = text.trim().match(/^([\d,]+) contribution/);
    counts[attrs(tag).for] = n ? Number(n[1].replaceAll(',', '')) : 0;
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const a = attrs(tag), level = Number(a['data-level']);
    days.push({ date: a['data-date'], level, count: counts[a.id] ?? level });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

export async function fetchCalendar(name, get = fetch) {
  if (!validName(name)) return { status: 400, body: { error: "That doesn't look like a GitHub username." } };
  try {
    const res = await get(`https://github.com/users/${name}/contributions`, {
      headers: { 'User-Agent': 'git-summit-game', Accept: 'text/html' }, signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return { status: 404, body: { error: `No one on GitHub is called ${name}.` } };
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const days = parseCalendar(await res.text());
    if (days.length < 300) throw new Error(`Only ${days.length} days found`);
    return { status: 200, body: { name, days } };
  } catch (e) {
    console.error('calendar:', e.message);
    return { status: 502, body: { error: "GitHub isn't answering right now. Try again in a moment." } };
  }
}
