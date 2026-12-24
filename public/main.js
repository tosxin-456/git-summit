import { buildLevel, newClimb, step, autopilot, STEP, GAP, RISE } from './game.js';
import { madeUpYear } from './year.js';
import { createWorld, FLAT } from './world.js';
import { logo, graph, picture, monthOf, GREENS, ORANGE } from './draw.js';
import { loadFlags, saveFlag, flagLink, flagFromLink, better, SAMPLES } from './flags.js';
import { play, wake, toggleMute, wind } from './sound.js';

const $ = id => document.getElementById(id);
const cv = $('stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set(), touches = new Map();
let phase = 'home', year = null, name = '', fake = false, level, s = null, flags = [], t = 0, frameDt = 1 / 60, weather = 0, thunder = 3, world = null, end = null, sparks = [], left = 0, seenWeek = -1, verdict = '', detail = '', mine = null;

const setPhase = p => { phase = p; document.body.dataset.phase = p; keys.clear(); touches.clear(); };
let demoSeed = 12, opening = 1, skipOpening = false;
const begin = () => { opening = 1; skipOpening = true; document.activeElement?.blur(); setPhase('climb'); };
const demo = () => { level = buildLevel(madeUpYear(demoSeed++)); s = newClimb(level); end = null; flags = SAMPLES; sparks = []; left = 0; weather = 0; show(true); };
const label = () => fake ? 'You' : '@' + name;
const show = (all = false) => world?.setLevel(level, all ? flags : flags.filter(f => f.name.toLowerCase() !== name.toLowerCase()), label());

function start() {
  wake();
  level = buildLevel(year); s = newClimb(level); end = null; sparks = []; left = 0; weather = 0; seenWeek = -1;
  // Your own best is kept aside to compare with at the end.
  flags = [...loadFlags(), ...(fake ? SAMPLES : [])];
  $('storm').textContent = level.storm ? `Storm ahead: ${monthOf(level.storm.month)}, your busiest month` : '';
  shown = -1; show(); hud(); ropes(); $('pop').classList.remove('go');
  opening = calm.matches || skipOpening ? 1 : 0; rumbled = false; if (opening < 1) sheet(); setPhase(opening < 1 ? 'intro' : 'climb');
}

// The words around the flat graph in the opening; the graph itself is the 3D scene seen from straight above.
let rumbled = false;
function sheet() {
  const n = level.n, all = year.reduce((a, d) => a + d.count, 0), day = d => `${monthOf(d).slice(0, 3)} ${Number(d.slice(8))}, ${d.slice(0, 4)}`;
  $('opening').style.setProperty('--n', n); $('opening').classList.remove('gone');
  $('who').textContent = fake ? 'A made-up year' : '@' + name; $('total').textContent = `${all.toLocaleString('en')} contributions`;
  $('span').textContent = `${day(year[0].date)} to ${day(year.at(-1).date)}`; $('climbs').textContent = `${n} weeks, ${(n + 1) * RISE} m to climb`;
  let was = '', last = -9; $('months').replaceChildren(...level.weeks.flatMap((w, i) => {
    const m = w.at(-1).date.slice(0, 7); if (m === was) return []; was = m; if (i - last < 3 || i > n - 2) return []; last = i;
    const e = document.createElement('span'); e.textContent = monthOf(m).slice(0, 3); e.style.left = i / n * 100 + '%'; return [e];
  }));
}

async function load(user) {
  $('go').disabled = true; $('msg').textContent = `Finding ${user}'s year…`;
  try {
    const res = await fetch('/api/calendar?user=' + encodeURIComponent(user)), data = await res.json();
    if (!res.ok) { $('msg').textContent = data.error; return; }
    year = data.days; name = user; fake = false; $('msg').textContent = ''; start();
  } catch { $('msg').textContent = "Couldn't reach the server. Check your connection and try again."; }
  finally { $('go').disabled = false; }
}

$('form').onsubmit = e => {
  e.preventDefault(); wake();
  const u = $('user').value.trim().replace(/^@/, '');
  if (!u) { $('msg').textContent = 'Type a GitHub username first.'; $('user').focus(); } else { $('user').blur(); load(u); }
};
$('fake').onclick = () => { year = madeUpYear(); name = 'you'; fake = true; start(); };
$('again').onclick = start; $('skip').onclick = begin; // the opening plays once per visit to the title
const home = () => { skipOpening = false; setPhase('home'); demo(); };
$('other').onclick = $('quit').onclick = home;
const pause = () => { if (phase === 'climb') { setPhase('paused'); $('resume').focus(); } };
$('pause').onclick = pause;
$('resume').onclick = () => { wake(); document.activeElement?.blur(); setPhase('climb'); };
const mute = () => { $('mute').textContent = toggleMute() ? 'Sound off' : 'Sound on'; };
$('mute').onclick = () => { mute(); $('mute').blur(); };

const DIRS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
addEventListener('keydown', e => {
  if (phase === 'climb' && DIRS[e.code]) { keys.add(e.code); e.preventDefault(); }
  if (e.repeat) return;
  if ((e.code === 'KeyP' || e.code === 'Escape')) { if (phase === 'climb') pause(); else if (phase === 'paused') $('resume').click(); }
  if (phase === 'intro' && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); begin(); return; }
  if (e.code === 'KeyM' && phase !== 'home') mute();
});
addEventListener('keyup', e => keys.delete(e.code));
const press = e => touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
cv.addEventListener('pointerdown', e => { if (phase === 'climb') press(e); });
cv.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) press(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => touches.delete(e.pointerId));
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const dir = () => Math.sign([...keys].reduce((a, k) => a + DIRS[k], 0) + [...touches.values()].reduce((a, b) => a + b, 0));

function burst(x, y, z, color, n, up = 5) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) { const a = i / n * 6.28, v = 2.5 + i % 3 * 1.6; sparks.push({ x, y, z, vx: Math.cos(a) * v, vy: up * (0.5 + i % 4 * 0.2), vz: Math.sin(a) * v, life: 0.7, color }); }
}

let shown = -1;
function ropes() {
  if (shown === s.saves) return; shown = s.saves;
  $('ropes').innerHTML = [0, 1, 2].map(i => `<i class="${i < s.saves ? 'on' : ''}"></i>`).join('');
  $('ropes').setAttribute('aria-label', `${s.saves} of 3 ropes left`); $('ropes').classList.toggle('last', !s.saves);
}
function pop(text) { const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }

function hud() {
  if (seenWeek === s.week) return;
  seenWeek = s.week;
  $('month').textContent = monthOf(level.weeks[Math.max(0, s.week - 1)].at(-1).date);
  $('week').textContent = `Week ${s.week} of ${level.n}`;
  const g = $('graph'), k = 5 * 3; g.width = level.weeks.length * k; g.height = 7 * k;
  graph(g.getContext('2d'), level, 0, 0, k, 3, s.week);
}

function finish() {
  const summit = s.status === 'summit';
  mine = { name, week: s.week, t: s.t, summit };
  end = { t: 0, from: { x: s.x, y: s.y, d: s.d }, x: s.x, y: s.y, d: s.d, pose: 'air', plant: 0, planted: false };
  setPhase('ending');
  const month = monthOf(level.weeks[Math.max(0, s.week - 1)].at(-1).date);
  verdict = summit ? 'You reached today!' : s.week ? `You fell in ${month}` : 'You fell at the first leap';
  detail = `${s.week} of ${level.n} weeks, ${s.commits.toLocaleString('en')} commits climbed, ${s.t.toFixed(1)} seconds${s.stolen ? `, ${s.stolen} ${s.stolen === 1 ? 'rope' : 'ropes'} stolen` : ''}`;
  const others = flags.filter(f => f.name.toLowerCase() !== name.toLowerCase());
  const old = flags.find(f => f.name.toLowerCase() === name.toLowerCase());
  const next = others.filter(f => better(f, mine)).sort((a, b) => a.week - b.week || b.t - a.t)[0];
  const passed = others.filter(f => better(mine, f)).sort((a, b) => b.week - a.week || a.t - b.t)[0];
  const gap = next && next.week - mine.week;
  $('verdict').textContent = verdict; $('detail').textContent = detail; $('shared').textContent = '';
  $('rival').textContent = next ? (gap ? `@${next.name} is ${gap} ${gap === 1 ? 'week' : 'weeks'} above you.` : `@${next.name} got here faster.`)
    : passed ? `You passed @${passed.name}!` : old && better(mine, old) ? 'Your highest flag yet.' : '';
  $('share').hidden = $('save').hidden = !s.week; $('share').hidden ||= fake;
  if (!fake && s.week) saveFlag(mine);
}

// After the climb: get to the last hold you stood on, plant the flag, wave.
function ending(dt) {
  end.t += dt;
  const k = Math.min(1, end.t / (s.status === 'summit' ? 0.35 : 1)), e = k * k * (3 - 2 * k), y = s.spot.row * RISE, d = s.spot.row * GAP;
  end.x = end.from.x + (s.spot.x - end.from.x) * e;
  end.y = end.from.y + (y - end.from.y) * e + (s.status === 'summit' ? 0 : Math.sin(k * Math.PI) * 2.5);
  end.d = end.from.d + (d - end.from.d) * e;
  if (k < 1) return;
  end.at ??= end.t; end.pose = 'wave'; end.plant = end.t - end.at + 0.001;
  if (!end.planted && end.plant > 0.3) {
    end.planted = true; play.flag(); burst(end.x - 1, y + 0.2, -d, '#ffffff', 14, 4);
    if (s.status === 'summit') for (const q of [ORANGE, ...GREENS.slice(1)]) burst(end.x + (Math.random() - 0.5) * 6, y + 4, -d, q, 16, 9);
  }
  if (phase === 'ending' && end.plant > 1.9) { setPhase('result'); $('again').focus({ preventScroll: true }); }
}

function update(dt) {
  t += dt; frameDt = dt;
  if (phase === 'paused') { wind(0); return; }
  if (phase === 'intro') { opening += dt / 9.5; if (opening > FLAT && !rumbled) { rumbled = true; $('opening').classList.add('gone'); play.rise(); } if (opening >= 1) begin(); return; }
  const live = phase === 'climb';
  // The busiest month is a storm. It is weather, not a trap: nothing about the climb changes.
  const q = level.storm, row = (end ? end.d : s.d) / GAP, inside = q && row > q.from - 3 && row < q.to + 1;
  weather += ((inside ? 1 : 0) - weather) * Math.min(1, dt * 1.7); wind(phase === 'home' ? 0 : weather);
  document.body.classList.toggle('stormy', !!inside && live);
  if (weather > 0.6 && (thunder -= dt) < 0) { thunder = 3.5 + Math.random() * 4; if (!calm.matches) world?.strike(); if (phase !== 'home') play.thunder(); }
  if (live || phase === 'home') {
    left += dt;
    while (left >= STEP && s.status === 'climbing') { step(s, live ? dir() : autopilot(s)); left -= STEP; }
    for (const e of s.events) {
      const y = (e.row ?? 0) * RISE, z = -(e.row ?? 0) * GAP;
      if (e.type === 'land') { burst(e.x, y + 0.1, z, '#ffffff', 9, 3); if (e.level === 4) burst(e.x, y + 0.2, z, GREENS[4], 14, 8); if (live) play.bounce(s.combo, e.level); }
      else if (e.type === 'steal') { burst(e.x, y + 2.5, z, '#ff8a1f', 18, 7); if (live) { play.steal(); pop(e.full ? 'Rope stolen! You already carry three' : 'Rope stolen!'); } }
      else if (e.type === 'thud') { burst(s.x, s.y + 0.4, -s.d, '#ffffff', 24, 6); if (live) play.thud(); }
      else if (e.type === 'bug') { burst(e.x, y + 0.6, z, '#ff3355', 16, 7); if (live) play.squash(); }
      else if (live) { play[e.type]?.(); if (e.type === 'save') pop(s.saves ? 'Your rope caught you' : 'That was your last rope'); }
    }
    s.events.length = 0;
    if (live) { ropes(); hud(); }
    if (s.status !== 'climbing') { if (live) finish(); else { demo(); return; } }
  }
  if (end) ending(dt);
  for (const k of sparks) { k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.vy -= 14 * dt; k.life -= dt; }
  sparks = sparks.filter(k => k.life > 0);
}

function draw() {
  world?.render({ w: innerWidth, h: innerHeight, dpr: Math.min(1.75, devicePixelRatio || 1) * sharp, dt: frameDt, t, s, end, home: phase === 'home', intro: phase === 'intro' ? opening : null, sparks, storm: weather, calm: calm.matches });
}

$('share').onclick = async () => {
  const url = flagLink(mine), text = `I planted my flag ${s.week} weeks up my GitHub year. Climb past it:`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text} ${url}`); $('shared').textContent = 'Link copied. Your flag will be on their mountain.'; }
  } catch (e) { if (e.name !== 'AbortError') $('shared').textContent = url; }
};
$('save').onclick = () => {
  draw(); // the picture has to be read in the same frame it is drawn
  picture({ level, shot: cv, verdict, detail, week: s.week }).toBlob(b => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `git-summit-${name}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
};

// The star count is a nicety: if GitHub does not answer, the button still works without it.
fetch('https://api.github.com/repos/tosxin-456/git-summit').then(r => r.ok ? r.json() : null).then(d => { if (d?.stargazers_count) document.querySelectorAll('.star b').forEach(b => { b.textContent = d.stargazers_count.toLocaleString('en'); }); }).catch(() => {});

function arrive() {
  const friend = flagFromLink(location.hash);
  if (!friend) return;
  saveFlag(friend);
  $('tag').textContent = friend.summit ? `@${friend.name} climbed a whole year in ${friend.t} seconds. Your turn.` : `@${friend.name} planted a flag ${friend.week} weeks up. Climb past it.`;
}
addEventListener('hashchange', arrive);

try { world = createWorld(cv); } catch (e) {
  console.error(e); $('go').disabled = $('fake').disabled = true;
  $('msg').textContent = 'This game needs 3D graphics, which this browser has turned off.';
}
logo($('logo')); demo(); arrive();
// Slower machines get fewer pixels instead of fewer frames.
let sharp = 1, times = [], heavy = 0;
function pace(ms) {
  if (document.hidden) return;
  times.push(ms); if (times.length < 45) return;
  const mid = times.sort((a, b) => a - b)[22]; times = []; // the middle frame, so a single hitch changes nothing
  heavy = mid > 21 ? heavy + 1 : 0;
  if (heavy >= 2 && sharp > 0.6) { sharp = Math.max(0.6, sharp * 0.85); heavy = 0; }
}
let last = performance.now();
(function frame(now) { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); pace(now - last); last = now; update(dt); draw(); requestAnimationFrame(frame); })(last);

// Local testing only: drive the climb without waiting for real time.
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.gitup = { get s() { return s; }, get level() { return level; }, get phase() { return phase; }, keys, update, draw, world, get sharp() { return sharp; } };
