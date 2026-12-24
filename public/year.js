import { rng } from './game.js';

/** A believable made-up year ending today: busy spells, holidays, quieter weekends. */
export function madeUpYear(seed = Date.now(), today = new Date()) {
  const rand = rng(seed), days = [];
  const end = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  let start = end - 364 * 864e5;
  start -= new Date(start).getUTCDay() * 864e5;
  let mood = 0.6;
  for (let t = start; t <= end; t += 864e5) {
    const wd = new Date(t).getUTCDay();
    if (wd === 0) mood = rand() < 0.14 ? 0.03 : Math.min(0.85, Math.max(0.2, mood + (rand() - 0.5) * 0.6));
    const on = rand() < mood * (wd === 0 || wd === 6 ? 0.45 : 1);
    const count = on ? 1 + Math.floor(rand() ** 2.2 * 16) : 0;
    days.push({ date: new Date(t).toISOString().slice(0, 10), count, level: count ? Math.min(4, 1 + Math.floor(count / 4)) : 0 });
  }
  return days;
}
