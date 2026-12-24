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
    <div class="s"><b>${f.score}</b><button class="who" aria-expanded="false"><u>${f.votes.length} 票</u></button></div>
    <div class="v" hidden>${f.votes.map(v => `<span>${esc(v.name)} ${v.rank ? `第 ${v.rank}` : '特别提及'} +${v.points}</span>`).join('')}</div></li>`).join('');
}
$('list').addEventListener('click', e => {
  const b = e.target.closest('.who'); if (!b) return;
  const v = b.closest('li').querySelector('.v'); v.hidden = !v.hidden; b.setAttribute('aria-expanded', !v.hidden);
});

// The page holds no data. Firestore rules decide who may read the ballots; sign-in is only offered if reading without it is refused.
let stop = null;
try {
  const [{ initializeApp }, A, F] = await Promise.all([import(V + 'app.js'), import(V + 'auth.js'), import(V + 'firestore.js')]);
  const app = initializeApp(firebaseConfig, 'scores'); // its own app name: leaves the anonymous voting id in this browser alone
  const auth = A.getAuth(app), db = F.getFirestore(app);
  $('in').addEventListener('click', async () => {
    $('msg').textContent = '';
    try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); }
    catch (e) { console.warn(e); if (!/popup-closed|cancelled-popup/.test(e.code)) $('msg').textContent = e.code === 'auth/operation-not-allowed' ? 'Firebase 里还没有开启 Google 登录' : e.code === 'auth/unauthorized-domain' ? 'Firebase 里还没有授权这个域名' : '登录没有成功，再试一次'; }
  });
  $('out').addEventListener('click', () => A.signOut(auth));
  A.onAuthStateChanged(auth, user => {
    stop?.(); $('msg').textContent = ''; $('out').hidden = !user;
    stop = F.onSnapshot(F.collection(db, 'solarisTop10', String(YEAR), 'ballots'), s => { $('gate').hidden = true; render(s.docs.map(d => d.data())); }, e => {
      console.warn(e); $('list').innerHTML = ''; $('n').textContent = ''; $('gate').hidden = false;
      const denied = e.code === 'permission-denied'; $('in').hidden = !denied || !!user;
      $('msg').textContent = !denied ? '读取失败，刷新再试' : user ? '这个账号看不了' : '';
    });
  });
} catch (e) { console.warn(e); $('msg').textContent = '连接不上 Firebase，刷新再试'; }

let bw = 0, bt;
function paint() { const c = $('bg'), w = innerWidth, h = c.clientHeight; if (w === bw) return; bw = w; const d = Math.min(devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d); drawCloset(x, w, h); }
addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(paint, 150); }); paint();
