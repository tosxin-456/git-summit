// The climb itself: no drawing, no clock, no randomness of its own.
// You leap from week to week up a ridge and steer in the air to land on a day with commits.
// Metres: x runs across the seven weekdays, each week is GAP further on and RISE higher.
export const GAP = 11, RISE = 5, LANE = 4.2, EDGE = 15, STEP = 1 / 120, ROPES = 3;
const RUN = 32, GRIP = 230, FORGIVE = 0.7, HOLDS = 3, REACH = 3;
export const colX = col => (col - 3) * LANE;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** days: [{date:'YYYY-MM-DD', count, level 0-4}] in date order -> weeks of days, Sunday first */
export function toWeeks(days) {
  const weeks = [];
  for (const d of days) {
    const col = new Date(d.date + 'T00:00:00Z').getUTCDay();
    if (!weeks.length || col === 0) weeks.push([]);
    weeks.at(-1).push({ ...d, col });
  }
  return weeks;
}

/** Row 0 is the start, rows 1..n are weeks, row n + 1 is the summit. */
export function buildLevel(days) {
  const weeks = toWeeks(days), rows = [[]];
  const rand = rng(days.reduce((s, d) => (Math.imul(s, 31) + d.count + 7) | 0, 17));
  let prev = [{ col: 3 }], blank = false, lastBug = 0, lastRival = 0;
  weeks.forEach((week, i) => {
    const row = i + 1;
    const make = (col, d) => ({ row, col, x: colX(col), half: d ? 1.45 + d.level * 0.15 : 1.7, level: d?.level ?? 0, count: d?.count ?? 0, date: d?.date ?? week[0].date, ghost: !d, bug: false, rival: false, touched: false, landed: -1 });
    // A full row would need no steering, so only a week's busiest days hold weight.
    const active = week.filter(d => d.level > 0).map(d => ({ d, r: rand() })).sort((a, b) => b.d.level - a.d.level || a.r - b.r);
    active.forEach(({ d }, k) => { d.weak = k >= HOLDS; });
    const plats = active.slice(0, HOLDS).map(({ d }) => make(d.col, d));
    if (plats.length || blank) {
      // Ice fills in where the year is quiet, so there is always something within reach.
      for (const p of prev) {
        const near = Math.min(...plats.map(q => Math.abs(q.col - p.col)), 9);
        if (near <= REACH) continue;
        const step = 1 + Math.floor(rand() * 2), side = p.col > 4 ? -1 : p.col < 2 ? 1 : rand() < 0.5 ? -1 : 1;
        plats.push(make(p.col + side * step, null));
      }
      if (active.length >= 4 && row > 6 && row - lastBug >= 4 && plats.length > 1) { plats[Math.floor(rand() * plats.length)].bug = true; lastBug = row; }
      // Other climbers rest on the way up, each with a rope worth stealing: on the hold furthest from the middle of the pack.
      if (row >= 4 && row - lastRival >= 6 && row < weeks.length - 1 && plats.length > 1) {
        const mid = plats.reduce((a, p) => a + p.col, 0) / plats.length, spot = plats.filter(p => !p.bug).sort((a, b) => Math.abs(b.col - mid) - Math.abs(a.col - mid))[0];
        spot.rival = true; lastRival = row;
      }
      prev = plats;
    }
    blank = !plats.length;
    rows.push(plats);
  });
  return { weeks, rows, n: weeks.length, storm: busiest(weeks) };
}

/** The month with the most commits, as the rows it covers. Null for a year with none. */
function busiest(weeks) {
  const sum = {};
  for (const d of weeks.flat()) sum[d.date.slice(0, 7)] = (sum[d.date.slice(0, 7)] ?? 0) + d.count;
  const best = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0];
  if (!sum[best]) return null;
  const hit = weeks.map((w, i) => w.filter(d => d.date.startsWith(best)).length >= Math.min(4, w.length) ? i + 1 : 0).filter(Boolean);
  return hit.length ? { month: best, commits: sum[best], from: hit[0], to: hit.at(-1) } : null;
}

export function newClimb(level) {
  const s = {
    level, t: 0, x: 0, vx: 0, y: 0, d: 0, row: 0, to: 0, u: 0, T: 1, arc: 3, phase: 'rest', wait: 0.7, spring: false,
    saves: ROPES, stolen: 0, combo: 0, best: 0, week: 0, days: 0, commits: 0, spot: { x: 0, row: 0 }, status: 'climbing', events: [],
  };
  s.to = nextRow(s, 1);
  return s;
}

function nextRow(s, hops) {
  const { rows, n } = s.level;
  let r = s.row;
  while (hops-- > 0) { do r++; while (r <= n && !rows[r].length); if (r > n) return n + 1; }
  return r;
}

function leap(s) {
  const span = s.to - s.row, pace = 0.86 - 0.2 * s.row / s.level.n;
  s.T = pace * (0.55 + 0.45 * span) * (s.spring ? 0.86 : 1);
  s.arc = 2.6 + span * 0.7 + (s.spring ? 3.5 : 0); s.u = 0; s.phase = 'air'; s.from = s.row;
}

/** dir is -1..1. Things worth drawing or hearing are pushed to s.events. */
export function step(s, dir) {
  if (s.status !== 'climbing') return;
  const dt = STEP; s.t += dt;
  if (s.phase === 'fall') {
    const floor = s.to * RISE - 7.4, high = s.y > floor;
    s.fall += dt;
    if (high) { s.y = Math.max(floor, s.y - (8 + s.fall * 34) * dt); s.d += 5 * dt; s.x += s.vx * dt * 0.3; if (s.y === floor) s.events.push({ type: 'thud' }); }
    if (s.fall < (s.saves ? 0.45 : 1.3)) return;
    if (!s.saves) { s.status = 'fell'; s.events.push({ type: 'fell' }); return; }
    // The rope catches you and swings you up to the nearest hold in the week you missed.
    s.saves--; s.phase = 'rope'; s.rope = 0; s.hold = nearest(s, s.to); s.start = { x: s.x, y: s.y, d: s.d };
    s.events.push({ type: 'save' }); return;
  }
  if (s.phase === 'rope') {
    s.rope += dt / 0.75;
    const k = Math.min(1, s.rope), e = k * k * (3 - 2 * k);
    s.x = s.start.x + (s.hold.x - s.start.x) * e; s.y = s.start.y + (s.to * RISE - s.start.y) * e + Math.sin(k * Math.PI) * 2.5; s.d = s.start.d + (s.to * GAP - s.start.d) * e;
    if (k === 1) { s.vx = 0; land(s, s.hold, true); }
    return;
  }
  const want = dir * RUN, dv = GRIP * dt;
  s.vx += Math.max(-dv, Math.min(dv, want - s.vx));
  s.x += s.vx * dt;
  if (Math.abs(s.x) > EDGE) { s.x = Math.sign(s.x) * EDGE; s.vx = 0; }
  if (s.phase === 'rest') { if ((s.wait -= dt) <= 0) leap(s); return; }
  s.u = Math.min(1, s.u + dt / s.T);
  s.d = (s.from + (s.to - s.from) * s.u) * GAP;
  s.y = (s.from + (s.to - s.from) * s.u) * RISE + 4 * s.u * (1 - s.u) * s.arc;
  if (s.u < 1) return;
  if (s.to > s.level.n) {
    s.row = s.to; s.week = s.level.n; s.spot = { x: s.x, row: s.to }; s.status = 'summit'; s.events.push({ type: 'summit' }); return;
  }
  const p = nearest(s, s.to);
  if (Math.abs(p.x - s.x) <= p.half + FORGIVE) land(s, p, false);
  else { s.phase = 'fall'; s.fall = 0; s.combo = 0; s.events.push({ type: 'miss' }); }
}

export const nearest = (s, row, ok = () => true) => {
  const all = s.level.rows[row], some = all.filter(ok);
  return (some.length ? some : all).reduce((a, b) => Math.abs(b.x - s.x) < Math.abs(a.x - s.x) ? b : a);
};

function land(s, p, roped) {
  s.row = s.week = p.row; s.y = p.row * RISE; s.d = p.row * GAP; s.phase = 'rest'; s.wait = 0.07; p.landed = s.t;
  s.x = Math.max(p.x - p.half * 0.8, Math.min(p.x + p.half * 0.8, s.x)); s.spot = { x: s.x, row: p.row };
  if (!p.ghost) { p.touched = true; s.days++; s.commits += p.count; }
  s.combo = roped ? 0 : s.combo + 1; s.best = Math.max(s.best, s.combo);
  s.events.push({ type: 'land', level: p.level, x: p.x, row: p.row });
  if (p.bug) { p.bug = false; s.wait = 0.55; s.combo = 0; s.events.push({ type: 'bug', x: p.x, row: p.row }); }
  if (p.rival) { p.rival = false; p.robbed = s.t; s.stolen++; const full = s.saves === ROPES; if (!full) s.saves++; s.events.push({ type: 'steal', full, x: p.x, row: p.row }); }
  s.spring = p.level === 4 && !roped;
  s.to = nextRow(s, s.spring ? 2 : 1);
}

/** Steers for the title screen and the tests. */
export function autopilot(s) {
  if (s.to > s.level.n || s.phase === 'fall' || s.phase === 'rope') return 0;
  const d = nearest(s, s.to, p => !p.bug).x - s.x;
  return Math.abs(d) < 0.7 ? 0 : Math.sign(d);
}
