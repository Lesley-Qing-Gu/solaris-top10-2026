import { YEAR, firebaseConfig } from './config.js';
import { drawCloset } from './closet.js';
import { tally } from './scoring.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const V = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';

function render(ballots) {
  $('n').textContent = `${ballots.length} 张选票`;
  $('list').innerHTML = tally(ballots).map(f => `<li><div class="r">${f.place}</div>
    <div class="f"><div class="t">${esc(f.title)}</div>${f.titleZh && f.titleZh !== f.title ? `<div class="z">${esc(f.titleZh)}</div>` : ''}
      <div class="d"><span>${esc(f.director)}</span><span>${esc(f.year)}</span></div></div>
    <div class="s"><b>${f.score}</b><span>${f.votes} 票</span></div></li>`).join('');
}

// Reads the nameless copies only; ballots with names stay closed to the public.
const fail = e => { console.warn(e); $('msg').textContent = '读取失败，刷新再试'; $('msg').hidden = false; };
try {
  const [{ initializeApp }, F] = await Promise.all([import(V + 'app.js'), import(V + 'firestore.js')]);
  const db = F.getFirestore(initializeApp(firebaseConfig, 'scores'));
  F.onSnapshot(F.collection(db, 'solarisTop10', String(YEAR), 'tally'), s => { $('msg').hidden = true; render(s.docs.map(d => d.data())); }, fail);
} catch (e) { fail(e); }

let bw = 0, bt;
function paint() { const c = $('bg'), w = innerWidth, h = c.clientHeight; if (w === bw) return; bw = w; const d = Math.min(devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d); drawCloset(x, w, h); }
addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(paint, 150); }); paint();
