import { rng } from './game.js';

export const GREENS = ['#4b4d78', '#2f9e55', '#46c46b', '#7be38b', '#d2ff9e'];
export const INK = '#1b1c3a', CREAM = '#fff4df', ORANGE = '#ff7a3d';
const FLAG_COLORS = ['#ffd166', '#6ec6ff', '#ff8fb1', '#c7a6ff', '#8ff0d0', '#ffb27a'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthOf = date => MONTHS[Number(date.slice(5, 7)) - 1];
export const FONT = '"Avenir Next","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif';
export const flagColor = name => FLAG_COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % FLAG_COLORS.length];

export function box(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
const GLYPHS = { G: ['0111', '1000', '1011', '1001', '0111'], I: ['1', '1', '1', '1', '1'], T: ['111', '010', '010', '010', '010'], S: ['111', '100', '111', '001', '111'], M: ['10001', '11011', '10101', '10001', '10001'], U: ['1001', '1001', '1001', '1001', '0110'], P: ['1110', '1001', '1110', '1000', '1000'] };
export function logo(canvas) {
  const cols = [], r = rng(4);
  for (const ch of 'GIT SUMMIT') {
    if (ch === ' ') { cols.push('00000', '00000'); continue; }
    for (let x = 0; x < GLYPHS[ch][0].length; x++) cols.push(GLYPHS[ch].map(l => l[x]).join(''));
    cols.push('00000');
  }
  cols.pop();
  const n = 30; canvas.width = cols.length * n; canvas.height = 5 * n;
  const c = canvas.getContext('2d');
  cols.forEach((col, x) => [...col].forEach((on, y) => { c.fillStyle = on === '1' ? GREENS[2 + Math.floor(r() * 3)] : '#ffffff14'; box(c, x * n + 2, y * n + 2, n - 4, n - 4, 6); }));
}

/** The year as GitHub draws it; days you landed on turn orange. */
export function graph(c, level, x, y, cell, gap, week) {
  const hit = new Set(level.rows.flat().filter(p => p.touched).map(p => p.date));
  level.weeks.forEach((wk, i) => wk.forEach(d => {
    c.fillStyle = hit.has(d.date) ? ORANGE : d.level ? GREENS[d.level] : '#ffffff22';
    c.fillRect(x + i * cell, y + d.col * cell, cell - gap, cell - gap);
  }));
  if (week) { c.fillStyle = CREAM; c.fillRect(x + week * cell - gap, y - gap, Math.max(1, gap), 7 * cell + gap); }
}

/** A card to post: the view you ended on, over your year. */
export function picture({ level, shot, verdict, detail, week }) {
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 900;
  const c = cv.getContext('2d'), k = Math.max(1200 / shot.width, 620 / shot.height), w = shot.width * k, h = shot.height * k;
  c.drawImage(shot, (1200 - w) / 2, Math.min(0, Math.max(620 - h, 290 - h * 0.4)), w, h);
  c.fillStyle = '#14152d'; c.fillRect(0, 620, 1200, 280);
  graph(c, level, 610, 690, 10.2, 2, week);
  c.fillStyle = CREAM; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = `800 44px ${FONT}`; c.fillText(verdict, 50, 715, 530);
  c.font = `500 23px ${FONT}`; c.fillText(detail, 50, 760, 530);
  c.font = `700 21px ${FONT}`; c.fillStyle = ORANGE; c.fillText('Git Summit: climb your commits', 50, 845);
  return cv;
}
