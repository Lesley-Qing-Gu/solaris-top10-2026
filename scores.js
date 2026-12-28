import { YEAR, DEADLINE, TMDB_KEY, firebaseConfig } from './config.js';
import { loadBallots, drawTrend } from './trend.js';
import { drawCloset } from './closet.js';
import { drawPixels } from './pixel.js';
import { tally, forVoter } from './scoring.js?v=3';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const V = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';

// Results are hidden from HIDE until voting closes, then open with the top ten and its posters.
const HIDE = Date.parse('2026-12-28T23:30:00+08:00'), OPEN = Date.parse(DEADLINE);
const phase = () => Date.now() < HIDE ? 'live' : Date.now() < OPEN ? 'hidden' : 'final';

const posters = new Map();
function poster(id) {
  if (!posters.has(id)) posters.set(id, fetch(`https://api.themoviedb.org/3/movie/${id}?api_key=${TMDB_KEY}`).then(r => r.ok ? r.json() : {}).then(d => d.poster_path || null).catch(() => { posters.delete(id); return null; }));
  return posters.get(id);
}

let tt;
async function trend() {
  try { $('th').hidden = !drawTrend($('trend'), await loadBallots(firebaseConfig.projectId, YEAR, OPEN)); } catch (e) { console.warn(e); }
}

let topKey = '';
function renderTop(films) {
  const top = films.filter(f => f.place <= 10), key = JSON.stringify(top.map(f => [f.place, f.tmdbId, f.title]));
  if (key === topKey) return; // unchanged, so don't reload the posters
  topKey = key;
  $('top').innerHTML = top.map((f, i) => `<article class="c${i ? '' : ' one'}"><div class="po"><span>${esc(f.titleZh || f.title)}</span></div>
    <div class="in"><div class="k">${f.place}</div><div class="x"><div class="t">${esc(f.title)}</div>${f.titleZh && f.titleZh !== f.title ? `<div class="z">${esc(f.titleZh)}</div>` : ''}<div class="dr">${esc(f.director)}</div></div></div></article>`).join('');
  [...$('top').children].forEach(async (el, i) => {
    const p = top[i].tmdbId && await poster(top[i].tmdbId);
    if (!p) return;
    const img = new Image(); img.crossOrigin = 'anonymous'; // needed to read its pixels
    img.onload = () => { const c = document.createElement('canvas'); drawPixels(c, img, i ? 116 : 166); el.firstElementChild.append(c); };
    img.onerror = () => { const plain = new Image(); plain.alt = ''; plain.src = `https://image.tmdb.org/t/p/w500${p}`; plain.onload = () => el.firstElementChild.append(plain); }; // the poster as it is
    img.src = `https://image.tmdb.org/t/p/w500${p}?px`; // own address, so a copy cached without read permission is never used
  });
  $('top').hidden = $('lh').hidden = !top.length;
}

function render(ballots) {
  const films = tally(ballots);
  if (phase() === 'final') { renderTop(films); clearTimeout(tt); tt = setTimeout(trend, 400); }
  $('n').textContent = `${ballots.length} 张选票`;
  $('list').innerHTML = films.map(f => `<li><div class="r">${f.place}</div>
    <div class="f"><div class="t">${esc(f.title)}</div>${f.titleZh && f.titleZh !== f.title ? `<div class="z">${esc(f.titleZh)}</div>` : ''}
      <div class="d"><span>${esc(f.director)}</span><span>${esc(f.year)}</span></div></div>
    <div class="s"><b${String(f.score).length > 4 ? ' class="w"' : ''}>${f.score}</b><span>${f.votes} 票</span></div></li>`).join('');
  const row = f => `<div class="p"><b>${f.rank ?? ''}</b><div><span class="pt">${esc(f.title)}</span>${f.titleZh && f.titleZh !== f.title ? ` <span class="z">${esc(f.titleZh)}</span>` : ''}<div class="pd">${esc(f.director)}</div></div></div>`;
  const named = ballots.filter(b => b.name).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  $('eh').hidden = !named.length;
  $('eds').innerHTML = named.map(b => `<article><h3>${esc(b.name)}</h3>${[...b.films].sort((x, y) => x.rank - y.rank).map(forVoter).map(row).join('')}${b.mentions.length ? `<h4>特别提及</h4>${b.mentions.map(forVoter).map(row).join('')}` : ''}</article>`).join('');
}

// Reads the public copies only (name, films, mentions).
const fail = e => { console.warn(e); $('msg').textContent = '读取失败，刷新再试'; $('msg').hidden = false; };
async function load() {
  try {
    const [{ initializeApp }, F] = await Promise.all([import(V + 'app.js'), import(V + 'firestore.js')]);
    const db = F.getFirestore(initializeApp(firebaseConfig, 'scores'));
    F.onSnapshot(F.collection(db, 'solarisTop10', String(YEAR), 'tally'), s => { $('msg').hidden = true; render(s.docs.map(d => d.data())); }, fail);
  } catch (e) { fail(e); }
}

const start = phase();
if (start !== 'live') document.querySelector('h1').textContent = '2026 年度十佳';
if (start === 'hidden') {
  $('wait').hidden = false;
  const tick = () => { const s = Math.max(0, Math.ceil((OPEN - Date.now()) / 1000)); $('left').textContent = `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  tick(); setInterval(tick, 1000);
} else load();
// a page left open switches by itself
setInterval(() => { if (phase() !== start) location.reload(); }, 1000);

let bw = 0, bt;
function paint() { const c = $('bg'), w = innerWidth, h = c.clientHeight; if (w === bw) return; bw = w; const d = Math.min(devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d); drawCloset(x, w, h); }
addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(paint, 150); }); paint();
