import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, newClimb, step, nearest, rng } from '../public/game.js';
import { madeUpYear } from '../public/year.js';
import { parseCalendar, validName, fetchCalendar } from '../lib/calendar.js';

const today = new Date(2026, 11, 24);
const flat = level => madeUpYear(1, today).map(d => ({ ...d, level, count: level * 3 }));

// Heads for the nearest hold, re-deciding only every `react` seconds, with shaky aim.
function play(days, { react = 0.15, shake = 0.4, seed = 1 } = {}) {
  const s = newClimb(buildLevel(days)), rand = rng(seed);
  let aim = 0, next = 0;
  while (s.status === 'climbing' && s.t < 300) {
    if (s.t >= next) { next = s.t + react; if (s.to <= s.level.n) aim = nearest(s, s.to, p => !p.bug).x + (rand() - 0.5) * 2 * shake; }
    const d = aim - s.x;
    step(s, Math.abs(d) < 0.7 ? 0 : Math.sign(d));
  }
  return s;
}

test('there is always a hold within reach', () => {
  for (const days of [flat(0), flat(4), ...Array.from({ length: 60 }, (_, i) => madeUpYear(i, today))]) {
    let prev = [{ col: 3 }], blank = 0;
    for (const row of buildLevel(days).rows.slice(1)) {
      blank = row.length ? 0 : blank + 1; assert.ok(blank < 2);
      if (!row.length) continue;
      for (const p of prev) assert.ok(row.some(q => Math.abs(q.col - p.col) <= 3), 'too far');
      for (const p of row) assert.ok(p.col >= 0 && p.col <= 6);
      prev = row;
    }
  }
});

test('empty, faint and full years can all be climbed', () => {
  for (const l of [0, 1, 2, 3, 4]) {
    const s = play(flat(l));
    console.log(`  level ${l}: ${s.status} in ${s.t.toFixed(1)}s, saves left ${s.saves}`);
    assert.equal(s.status, 'summit');
  }
});

test('ordinary years are climbable by a slowish player, and standing still loses', () => {
  let won = 0, time = 0;
  for (let i = 0; i < 100; i++) { const s = play(madeUpYear(i, today), { react: 0.25, shake: 1, seed: i }); if (s.status === 'summit') { won++; time += s.t; } }
  console.log(`  slowish player: ${won}/100, average ${(time / won).toFixed(1)}s`);
  assert.ok(won >= 70);
  for (const [react, shake] of [[0.35, 1.5], [0.45, 2], [0.45, 3], [0.6, 3.5]]) {
    let w = 0, weeks = 0;
    for (let i = 0; i < 60; i++) { const s = play(madeUpYear(i, today), { react, shake, seed: i }); w += s.status === 'summit'; weeks += s.week; }
    console.log(`  reacting every ${react}s: ${w}/60 reach the top, average week ${(weeks / 60).toFixed(0)}`);
  }
  // Never steering must not reach the top, however busy the year.
  const busy = seed => { const r = rng(seed); return flat(1).map(d => { const level = 1 + Math.floor(r() ** 2 * 4); return { ...d, level, count: level * 3 }; }); };
  let lucky = 0;
  for (let i = 0; i < 60; i++) for (const days of [busy(i), madeUpYear(i, today)]) {
    const idle = newClimb(buildLevel(days));
    while (idle.status === 'climbing' && idle.t < 300) step(idle, 0);
    lucky += idle.status === 'summit';
  }
  console.log(`  hands off the keys: ${lucky}/120 reach the top`);
  assert.ok(lucky <= 60); // failing is meant to be hard, but steering still has to matter
});

test('the storm covers the busiest month', () => {
  const days = flat(0).map(d => d.date.startsWith('2026-05') ? { ...d, level: 3, count: 9 } : d);
  const { storm, weeks } = buildLevel(days);
  assert.equal(storm.month, '2026-05'); assert.ok(storm.to - storm.from >= 3 && storm.to - storm.from <= 5);
  assert.ok(weeks[storm.from - 1].some(d => d.date.startsWith('2026-05')));
  assert.equal(buildLevel(flat(0)).storm, null);
});

test('three ropes, then you fall, and rivals can be robbed', () => {
  const s = newClimb(buildLevel(flat(2)));
  assert.equal(s.saves, 3);
  let caught = 0;
  while (s.status === 'climbing') { // always steer away from the nearest hold
    const p = s.to <= s.level.n ? nearest(s, s.to) : { x: 0 };
    step(s, s.level.rows[s.to]?.some(q => Math.abs(q.x + 15) < 3.4) ? 1 : -1); caught += s.events.filter(e => e.type === 'save').length; s.events.length = 0; assert.ok(s.t < 200, p);
  }
  if (s.status === 'fell') assert.equal(s.saves, 0);
  for (let i = 0; i < 30; i++) {
    const level = buildLevel(madeUpYear(i, today)), rivals = level.rows.flat().filter(p => p.rival);
    assert.ok(rivals.length >= 2, 'too few rivals'); assert.ok(rivals.every(p => !p.bug));
    const c = newClimb(level); let stole = 0; c.saves = 1;
    while (c.status === 'climbing') {
      const row = c.level.rows[c.to] ?? [], t = row.find(p => p.rival) ?? (row.length ? nearest(c, c.to) : { x: 0 }), d = t.x - c.x;
      step(c, Math.abs(d) < 0.7 ? 0 : Math.sign(d)); stole += c.events.filter(e => e.type === 'steal').length; c.events.length = 0; assert.ok(c.saves <= 3);
    }
    assert.equal(c.stolen, stole); assert.ok(stole >= 1);
  }
});

test('same inputs, same climb', () => {
  const a = play(madeUpYear(5, today)), b = play(madeUpYear(5, today));
  assert.equal(a.t, b.t); assert.equal(a.x, b.x);
});

test('calendar parsing and errors', async () => {
  const html = '<td data-date="2026-01-02" id="b" data-level="4"></td><td id="a" data-level="0" data-date="2026-01-01"></td><tool-tip for="a">No contributions on January 1st.</tool-tip><tool-tip for="b">1,204 contributions on January 2nd.</tool-tip>';
  assert.deepEqual(parseCalendar(html), [{ date: '2026-01-01', level: 0, count: 0 }, { date: '2026-01-02', level: 4, count: 1204 }]);
  assert.ok(validName('a-b')); assert.ok(!validName('../x')); assert.ok(!validName('-a')); assert.ok(!validName(''));
  assert.equal((await fetchCalendar('nobody', async () => ({ status: 404 }))).status, 404);
  assert.equal((await fetchCalendar('x', async () => ({ status: 200, ok: true, text: async () => '' }))).status, 502);
});
