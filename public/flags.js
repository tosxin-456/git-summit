// Flags left on the tower. Yours are kept on this device; a friend's arrives inside the link they send.
const KEY = 'gitsummit.flags';
const okName = n => /^[a-z\d-]{1,39}$/i.test(n);

export function loadFlags() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY)) ?? [];
    return all.filter(f => okName(f.name) && f.week > 0 && f.t > 0);
  } catch { return []; }
}

export const better = (a, b) => !b || a.week > b.week || (a.week === b.week && a.t < b.t);

export function saveFlag(flag) {
  const all = loadFlags(), i = all.findIndex(f => f.name.toLowerCase() === flag.name.toLowerCase());
  if (i < 0) all.push(flag); else if (better(flag, all[i])) all[i] = flag; else return false;
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(-40))); } catch { /* private mode: flag lasts for this visit only */ }
  return true;
}

export const flagLink = f => `${location.origin}${location.pathname}#flag=${f.name}.${f.week}.${Math.round(f.t * 10)}${f.summit ? '.s' : ''}`;

export function flagFromLink(hash) {
  const m = hash.match(/^#flag=([a-z\d-]{1,39})\.(\d{1,2})\.(\d{1,5})(\.s)?$/i);
  if (!m) return null;
  const week = Number(m[2]), t = Number(m[3]) / 10;
  return week >= 1 && week <= 54 && t > 0 ? { name: m[1], week, t, summit: !!m[4] } : null;
}

export const SAMPLES = [
  { name: 'ada', week: 9, t: 8, sample: true },
  { name: 'linus-ish', week: 26, t: 22, sample: true },
  { name: 'grace', week: 44, t: 35, sample: true },
];
