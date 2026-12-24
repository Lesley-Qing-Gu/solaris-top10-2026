import { YEAR, DEADLINE, TMDB_KEY, firebaseConfig } from './config.js?v=3';
import { drawCloset } from './closet.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const MAX = { top: 10, men: 3 }, KEY = `solaris-top10-${YEAR}`;

// ---------- state ----------
// films: { key, tmdbId, title, titleZh, originalTitle, director, year, tie }  (tie = shares the rank above)
const TRIES = 3; // one submission plus two edits; each one replaces the last
let st = { name: '', top: [], men: [], sent: false, count: 0, last: null }, aim = 'top', busy = false, fresh = null;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.top) && Array.isArray(s.men)) st = { ...st, ...s }; } catch {}
const copy = x => JSON.parse(JSON.stringify(x)), snap = () => copy({ name: st.name, top: st.top, men: st.men });
if (st.sent && !st.count) { st.count = 1; st.last = snap(); } // ballots sent before edits were possible
const closed = () => Date.now() >= Date.parse(DEADLINE);
if (closed() && st.last && !st.sent) Object.assign(st, copy(st.last), { sent: true }); // too late for an unsent edit: show the ballot that counts
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const ranks = list => { let r = 1; return list.map((f, i) => (i && f.tie) ? r : (r = i + 1)); };

function take(list, i) {
  const a = st[list], [f] = a.splice(i, 1);
  if (list === 'top' && !f.tie && a[i]) a[i].tie = false; // the next one now heads the tied group
  return f;
}
function put(list, i, f) {
  f.tie = list === 'top' && i > 0 && !!st.top[i]?.tie; // dropped inside a tied group → joins it
  st[list].splice(i, 0, f);
}
function move(from, i, to, j) { // j counts positions with the moved film already taken out
  if (from !== to && st[to].length >= MAX[to]) { // full: swap places
    const k = Math.min(j, st[to].length - 1), a = st[from][i], b = st[to][k], t = a.tie;
    st[from][i] = { ...b, tie: from === 'top' && t }; st[to][k] = { ...a, tie: to === 'top' && b.tie };
  } else { const f = take(from, i); put(to, Math.min(j, st[to].length), f); }
  save(); render();
}

// ---------- tickets ----------
function bars(key) { // widths derived from the film, so each ticket keeps its own barcode
  let h = 2166136261; for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = []; let x = 0;
  while (x < 100) { h = Math.imul(h ^ (h >>> 13), 1540483477) + 11 | 0; const w = 1 + ((h >>> 4) & 1) + ((h >>> 9) % 5 === 0 ? 1 : 0), g = 1 + ((h >>> 14) % 4 === 0 ? 1 : 0); if (x + w > 100) break; out.push([x, w]); x += w + g; }
  return out;
}
const barSvg = k => `<svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">${bars(k).map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="10"/>`).join('')}</svg>`;
const X = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11"/></svg>';
const PLUS = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1v16M1 9h16"/></svg>';
const DOTS = '<svg viewBox="0 0 10 22" aria-hidden="true"><circle cx="2" cy="3" r="1.6"/><circle cx="8" cy="3" r="1.6"/><circle cx="2" cy="11" r="1.6"/><circle cx="8" cy="11" r="1.6"/><circle cx="2" cy="19" r="1.6"/><circle cx="8" cy="19" r="1.6"/></svg>';

function ticket(f, i, list, rank) {
  const ed = !st.sent;
  return `<li class="${f.tie && i ? 'tied' : ''}${fresh === f.key ? ' new' : ''}" data-list="${list}" data-i="${i}">
    ${ed && list === 'top' && i ? `<button class="tie" data-tie="${i}" aria-pressed="${!!f.tie}" aria-label="${esc(f.title)} 与上一部并列">并列</button>` : ''}
    <article class="t">
      <button class="grip" data-key="${esc(f.key)}" aria-label="移动 ${esc(f.title)}，用上下方向键" ${ed ? '' : 'tabindex="-1"'}>${DOTS}</button>
      <div class="main"><div class="ti ${CJK.test(f.title) ? 'cjk' : ''}">${esc(f.title)}</div>${f.titleZh && f.titleZh !== f.title ? `<div class="zh">${esc(f.titleZh)}</div>` : ''}<div class="gap"></div>
        <div class="me"><span>${esc(f.director)}</span><span>${esc(f.year || '')}</span></div></div>
      <div class="stub"><div class="band"><img src="logo.svg" alt=""></div>${list === 'top' ? `<div class="no">${rank}</div>` : ''}${barSvg(f.key)}</div>
      ${ed ? `<button class="x" data-del="${i}" aria-label="移除 ${esc(f.title)}">${X}</button>` : ''}
    </article></li>`;
}
function render() {
  const rk = ranks(st.top), ed = !st.sent;
  if (aim === 'top' && st.top.length >= 10) aim = 'men';
  if (aim === 'men' && st.men.length >= 3 && st.top.length < 10) aim = 'top';
  const slots = list => !ed ? '' : Array.from({ length: MAX[list] - st[list].length }, (_, k) => `<li><button class="slot ${aim === list && !k ? 'aim' : ''}" data-aim="${list}" aria-label="${list === 'top' ? `添加第 ${st.top.length + k + 1} 部` : '添加特别提及'}">${PLUS}<b>${list === 'top' ? st.top.length + k + 1 : ''}</b></button></li>`).join('');
  $('top').innerHTML = st.top.map((f, i) => ticket(f, i, 'top', rk[i])).join('') + slots('top');
  $('men').innerHTML = st.men.map((f, i) => ticket(f, i, 'men')).join('') + slots('men');
  $('mh').hidden = !ed && !st.men.length;
  $('app').className = 'wrap ' + (ed ? 'edit' : 'lock');
  $('search').hidden = !ed; $('name').readOnly = !ed;
  fresh = null; buttons();
}
function buttons() {
  const n = st.top.length, b = $('submit');
  const left = TRIES - st.count;
  b.textContent = st.sent ? (left > 0 ? `修改（剩 ${left} 次）` : '已提交') : busy ? '提交中…' : n < 10 ? `${n} / 10` : st.count ? '提交修改' : '提交';
  b.disabled = st.sent ? left <= 0 : busy || n < 10;
  if (closed()) { b.textContent = '投票已截止'; b.disabled = true; }
  $('undo').hidden = st.sent || busy || !st.last;
  $('save').disabled = !n;
}
const say = t => { $('msg').textContent = t || ''; };
const needName = () => { if (st.name.trim()) return false; $('name').focus(); $('name').scrollIntoView({ block: 'center' }); say('先写上名字'); return true; };

$('name').value = st.name;
$('name').addEventListener('input', e => { st.name = e.target.value; say(''); save(); });
$('lists').addEventListener('click', e => {
  if (st.sent || busy) return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.aim) { aim = b.dataset.aim; render(); $('q').focus(); }
  else if (b.dataset.tie) { const f = st.top[+b.dataset.tie]; f.tie = !f.tie; save(); render(); document.querySelector(`[data-tie="${b.dataset.tie}"]`)?.focus({ preventScroll: true }); }
  else if (b.dataset.del) { const li = b.closest('li'); aim = li.dataset.list; take(li.dataset.list, +b.dataset.del); save(); render(); }
});
$('lists').addEventListener('keydown', e => {
  const g = e.target.closest('.grip'); if (!g || st.sent || busy || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const li = g.closest('li'), l = li.dataset.list, i = +li.dataset.i, d = e.key === 'ArrowUp' ? -1 : 1, k = g.dataset.key;
  if (l === 'top' && d > 0 && i === st.top.length - 1) move('top', i, 'men', 0);
  else if (l === 'men' && d < 0 && i === 0) move('men', 0, 'top', st.top.length);
  else if (st[l][i + d]) move(l, i, l, i + d);
  [...document.querySelectorAll('.grip')].find(x => x.dataset.key === k)?.focus();
});

// ---------- drag ----------
let dr = null;
$('lists').addEventListener('pointerdown', e => {
  if (st.sent || busy || dr || e.button) return;
  const t = e.target.closest('.t'); if (!t || e.target.closest('.x')) return;
  if (e.pointerType !== 'mouse' && !e.target.closest('.grip')) return; // touch: the grip drags, the rest scrolls
  const li = t.closest('li'), r = t.getBoundingClientRect();
  dr = { id: e.pointerId, li, t, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, on: false };
});
addEventListener('pointermove', e => {
  if (!dr || e.pointerId !== dr.id) return;
  dr.cx = e.clientX; dr.cy = e.clientY;
  if (!dr.on) {
    if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 5) return;
    dr.on = true; dr.g = dr.t.cloneNode(true); dr.g.classList.add('ghost'); dr.g.style.width = dr.w + 'px';
    const holder = document.createElement('div'); if (dr.li.dataset.list === 'men') holder.className = 'm';
    holder.append(dr.g); document.body.append(holder); dr.holder = holder;
    dr.ins = document.createElement('div'); dr.ins.className = 'ins'; $('lists').append(dr.ins);
    dr.t.classList.add('drag'); document.body.classList.add('dragging');
    const tick = () => { if (!dr?.on) return; const v = dr.cy < 90 ? dr.cy - 90 : dr.cy > innerHeight - 90 ? dr.cy - innerHeight + 90 : 0; if (v) { scrollBy(0, v * .18); aimDrop(); } requestAnimationFrame(tick); }; tick();
  }
  dr.g.style.left = dr.cx - dr.dx + 'px'; dr.g.style.top = dr.cy - dr.dy + 'px'; aimDrop();
});
function aimDrop() {
  const list = dr.cy > $('mh').getBoundingClientRect().top + 10 ? 'men' : 'top', ol = $(list), base = $('lists').getBoundingClientRect().top;
  const items = [...ol.querySelectorAll('li[data-i]')].filter(l => l !== dr.li);
  let j = items.findIndex(l => { const r = l.getBoundingClientRect(); return dr.cy < r.top + r.height / 2; }); if (j < 0) j = items.length;
  const at = items[j] ? items[j].querySelector('.t').getBoundingClientRect().top - (items[j].classList.contains('tied') ? 0 : j ? 6 : 3)
    : items.length ? items[items.length - 1].getBoundingClientRect().bottom + 6 : ol.getBoundingClientRect().top;
  dr.to = list; dr.j = j; dr.ins.style.top = at - base - 2 + 'px';
}
function endDrag(ok) {
  const d = dr; dr = null; if (!d?.on) return;
  d.holder.remove(); d.ins.remove(); d.t.classList.remove('drag'); document.body.classList.remove('dragging');
  const l = d.li.dataset.list, i = +d.li.dataset.i;
  if (ok && !(l === d.to && i === d.j)) move(l, i, d.to, d.j);
}
addEventListener('pointerup', e => { if (dr && e.pointerId === dr.id) endDrag(true); });
addEventListener('pointercancel', e => { if (dr && e.pointerId === dr.id) endDrag(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && dr) endDrag(false); });

// ---------- TMDB ----------
const v4 = TMDB_KEY.startsWith('eyJ'), cache = new Map();
async function tmdb(path, params, signal) {
  const u = new URL('https://api.themoviedb.org/3' + path); for (const k in params) u.searchParams.set(k, params[k]);
  if (!v4) u.searchParams.set('api_key', TMDB_KEY);
  if (cache.has(u.href)) return cache.get(u.href);
  const r = await fetch(u, { signal, headers: v4 ? { Authorization: 'Bearer ' + TMDB_KEY } : {} });
  if (!r.ok) throw Object.assign(new Error('tmdb'), { status: r.status });
  const j = await r.json(); cache.set(u.href, j); return j;
}
async function find(query, signal) {
  // this year's and last year's releases first, then everything else
  const by = extra => tmdb('/search/movie', { query, language: 'zh-CN', include_adult: 'false', ...extra }, signal).then(r => r.results);
  const [now, last, any] = await Promise.all([by({ primary_release_year: YEAR }), by({ primary_release_year: YEAR - 1 }), by({})]);
  const list = [...new Map([...now.slice(0, 3), ...last.slice(0, 3), ...any].map(m => [m.id, m])).values()].slice(0, 9);
  return Promise.all(list.map(async m => {
    const d = await tmdb('/movie/' + m.id, { language: 'en-US', append_to_response: 'credits' }, signal);
    const chinese = ['zh', 'cn'].includes(d.original_language), orig = d.original_title;
    const titleZh = CJK.test(m.title) && (chinese || m.title !== orig) ? m.title : chinese ? orig : '';
    return { key: 't' + m.id, tmdbId: m.id, title: d.title || orig, titleZh, originalTitle: orig, year: +(d.release_date || '').slice(0, 4) || null,
      director: (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name).join(' & ').slice(0, 200), poster: m.poster_path };
  }));
}

const q = $('q'), res = $('res'); let found = [], cur = 0, timer, ctl, mode = '';
const open = v => { res.hidden = !v; q.setAttribute('aria-expanded', v); };
const has = k => st.top.some(f => f.key === k) || st.men.some(f => f.key === k);
const manRow = () => `<button class="opt man" data-man><b>＋ 手动添加「${esc(q.value.trim())}」</b></button>`;
function show(note) {
  mode = 'list';
  res.innerHTML = (note ? `<p class="note">${note}</p>` : '') + found.map((f, i) => `<button class="opt" data-n="${i}" ${has(f.key) ? 'disabled' : ''}>${f.poster ? `<img src="https://image.tmdb.org/t/p/w92${esc(f.poster)}" alt="" loading="lazy">` : '<i></i>'}<div><b>${esc(f.title)}</b>${f.titleZh && f.titleZh !== f.title ? `<span>${esc(f.titleZh)}</span>` : ''}<span>${esc([f.director, f.year].filter(Boolean).join(', '))}</span></div></button>`).join('') + manRow();
  open(true); cur = 0; mark();
}
const opts = () => [...res.querySelectorAll('.opt:not([disabled])')];
const mark = () => opts().forEach((o, i) => { o.classList.toggle('on', i === cur); if (i === cur) o.scrollIntoView({ block: 'nearest' }); });
q.addEventListener('input', () => {
  clearTimeout(timer); ctl?.abort(); const s = q.value.trim(); if (!s) { open(false); return; }
  if (!TMDB_KEY) { found = []; show('config.js 里还没有填 TMDB key'); return; }
  timer = setTimeout(async () => {
    const c = ctl = new AbortController();
    try { const r = await find(s, c.signal); if (c !== ctl || c.signal.aborted) return; found = r; show(r.length ? '' : '没有找到'); }
    catch (e) { if (c.signal.aborted) return; found = []; show(e.status === 401 ? 'TMDB key 无效' : 'TMDB 连接不上，稍后再试'); }
  }, 280);
});
q.addEventListener('focus', () => { if (q.value.trim() && res.innerHTML) open(true); });
q.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if (e.key === 'Escape') open(false);
  if (res.hidden || mode !== 'list') return;
  const n = opts().length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; mark(); }
  if (e.key === 'Enter') { e.preventDefault(); opts()[cur]?.click(); }
});
document.addEventListener('pointerdown', e => { if (!$('search').contains(e.target)) open(false); });
res.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.n) { const { poster, ...f } = found[+b.dataset.n]; add(f); }
  else if ('man' in b.dataset) {
    mode = 'man';
    res.innerHTML = `<form class="manual"><input name="t" maxlength="200" required placeholder="片名" aria-label="片名" value="${esc(q.value.trim())}"><div><input name="d" maxlength="200" required placeholder="导演" aria-label="导演"><input name="y" inputmode="numeric" pattern="(18|19|20)[0-9]{2}" required placeholder="年份" aria-label="年份"></div><button class="btn">添加</button></form>`;
    res.querySelector('[name=d]').focus();
  }
});
res.addEventListener('submit', e => {
  e.preventDefault(); const d = new FormData(e.target), t = d.get('t').trim(), dir = d.get('d').trim(), y = +d.get('y'); if (!t || !dir) return;
  const key = `m${t.toLowerCase()}|${y}`; if (has(key)) { open(false); return; }
  add({ key, tmdbId: null, title: t, titleZh: CJK.test(t) ? t : '', originalTitle: t, director: dir, year: y });
});
function add(f) {
  if (busy) return;
  if (st[aim].length >= MAX[aim]) { open(false); say('已经满了，先移除一部'); return; }
  st[aim].push({ ...f, tie: false }); fresh = f.key; const to = aim;
  q.value = ''; open(false); res.innerHTML = ''; say(''); save(); render();
  $(to).querySelectorAll('li[data-i]')[st[to].length - 1]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (matchMedia('(hover:hover)').matches) q.focus({ preventScroll: true });
}

// ---------- submit: one ballot per anonymous browser id, replaced on each edit; a name belongs to one browser ----------
let fb = null;
async function firebase() {
  if (fb) return fb;
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [{ initializeApp }, A, F] = await Promise.all([import(V + 'app.js'), import(V + 'auth.js'), import(V + 'firestore.js')]);
  const app = initializeApp(firebaseConfig);
  return fb = { A, F, auth: A.getAuth(app), db: F.getFirestore(app) };
}
const tallyDoc = (F, db, uid) => F.doc(db, 'solarisTop10', String(YEAR), 'tally', uid);
// ballots sent before the results page existed get a copy on the next visit, without the name: it was not announced as public then
async function backfill() {
  if (!st.last || st.pub) return;
  try {
    const { F, auth, db } = await firebase(); await auth.authStateReady(); const u = auth.currentUser; if (!u) return;
    const b = await F.getDoc(F.doc(db, 'solarisTop10', String(YEAR), 'ballots', u.uid)); if (!b.exists()) return;
    const { films, mentions } = b.data(); await F.setDoc(tallyDoc(F, db, u.uid), { films, mentions }); st.pub = true; save();
  } catch (e) { console.warn(e); }
}
const plain = f => ({ tmdbId: f.tmdbId, title: f.title.slice(0, 200), titleZh: f.titleZh || '', originalTitle: f.originalTitle || '', director: f.director || '', year: f.year });
const lock = count => { st.sent = true; st.count = count; st.last = snap(); busy = false; say(''); save(); render(); };
const nameKey = n => 'n:' + n.trim().normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').replaceAll('/', '|');
function adopt(d) { // no submissions left: show the ballot that counts
  const back = (f, i, a) => ({ ...f, key: f.tmdbId ? 't' + f.tmdbId : `m${f.title.toLowerCase()}|${f.year}`, tie: !!(i && f.rank && a[i - 1].rank === f.rank) });
  st = { name: d.name, top: d.films.map(back), men: d.mentions.map(back) }; $('name').value = st.name; lock(d.count || 1);
}
$('submit').addEventListener('click', () => {
  if (st.sent) { st.sent = false; save(); render(); return; } // back to editing, starting from the last submission
  if (needName()) return;
  const after = TRIES - st.count - 1;
  $('askp').textContent = after > 0 ? `${st.count ? '会覆盖上次提交，' : ''}之后还能改 ${after} 次` : '最后一次，提交后不能再改';
  $('ask').showModal();
});
$('undo').addEventListener('click', () => { Object.assign(st, copy(st.last), { sent: true }); $('name').value = st.name; say(''); save(); render(); });
$('go').addEventListener('click', async () => {
  $('ask').close(); if (busy || st.sent) return;
  if (closed()) { buttons(); return; }
  busy = true; say(''); buttons(); $('name').readOnly = true; $('search').inert = true;
  const slow = setTimeout(() => say('网络有点慢，还在提交，先别关页面'), 9000);
  try {
    const { A, F, auth, db } = await firebase();
    await auth.authStateReady();
    const user = auth.currentUser || (await A.signInAnonymously(auth)).user, ref = F.doc(db, 'solarisTop10', String(YEAR), 'ballots', user.uid);
    const key = nameKey(st.name), names = k => F.doc(db, 'solarisTop10', String(YEAR), 'names', k), rk = ranks(st.top);
    const count = await F.runTransaction(db, async tx => {
      const old = await tx.get(ref);
      // the rules refuse this read when the name belongs to someone else
      const owner = await tx.get(names(key)).catch(e => { throw e?.code === 'permission-denied' ? Object.assign(new Error('name taken'), { code: 'name-taken' }) : e; });
      const d = old.exists() ? old.data() : null, n = d ? (d.count || 1) + 1 : 1;
      if (n > TRIES) throw Object.assign(new Error('no tries left'), { code: 'used-up', ballot: d });
      if (!owner.exists()) tx.set(names(key), { uid: user.uid });
      if (d?.nameKey && d.nameKey !== key) tx.delete(names(d.nameKey));
      const picks = { films: st.top.map((f, i) => ({ rank: rk[i], ...plain(f) })), mentions: st.men.map(plain) };
      tx.set(ref, { name: st.name.trim(), nameKey: key, count: n, ...picks, createdAt: F.serverTimestamp() });
      tx.set(tallyDoc(F, db, user.uid), { name: st.name.trim(), ...picks }); // the public results page reads this copy
      return n;
    });
    st.pub = true; lock(count); picture();
  } catch (e) {
    console.warn(e); busy = false;
    if (e?.code === 'used-up') { adopt(e.ballot); say('3 次都用完了，这是最后提交的版本'); return; }
    render();
    if (e?.code === 'name-taken') { say('这个名字已经有人用了；如果是你，请用上次提交的浏览器'); $('name').focus(); return; }
    say(closed() ? '投票已截止，这次没有提交' : e?.code === 'permission-denied' ? '没有写入权限（Firestore 规则还没更新）' : '没有提交成功，检查网络后再试');
  } finally { clearTimeout(slow); $('search').inert = false; }
});
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

// ---------- picture (1080 × 1440, drawn at 2×) ----------
const logo = new Image(); logo.src = 'logo.svg';
function tint(color) { const c = document.createElement('canvas'); c.width = 1250; c.height = 436; const x = c.getContext('2d'); x.drawImage(logo, 0, 0, 1250, 436); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 1250, 436); return c; }
const CN = 'FusionPixel, monospace';
const bold = (c, t, x, y, size) => { c.fillText(t, x, y); c.fillText(t, x + size / 24, y); }; // half a font pixel wider
function lines(c, text, w, max) {
  const parts = CJK.test(text) ? [...text] : text.split(/(?<=\s)/), out = ['']; 
  for (const p of parts) { if (c.measureText((out[out.length - 1] + p).trimEnd()).width > w && out[out.length - 1]) out.push(''); out[out.length - 1] += p; }
  const fits = out.length <= max && out.every(l => c.measureText(l.trimEnd()).width <= w);
  return { fits, out: out.slice(0, max).map((l, i) => i === max - 1 && out.length > max ? clip(c, l + '……', w) : clip(c, l.trimEnd(), w)) };
}
function clip(c, s, w) { if (c.measureText(s).width <= w) return s; while (s && c.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; }
function dash(c, x0, y0, x1, y1, col = '#9db6c8') { c.save(); c.strokeStyle = col; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore(); }
function drawTicket(c, f, x, y, w, h, rank, marks) {
  const men = rank == null, sw = men ? 0 : 112, pad = 16, ink = '#12304a';
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 32; c.shadowOffsetY = 10;
  const g = c.createLinearGradient(x, y, x + w, y + h * .4);
  (men ? [[0, '#9fc0d8'], [.5, '#d9e8f3'], [1, '#a8c7dd']] : [[0, '#fdfeff'], [.45, '#eaf4fb'], [1, '#fafcfd']]).forEach(s => g.addColorStop(...s));
  c.fillStyle = g; c.fillRect(x, y, w, h); c.restore();
  const tw = w - sw - pad * 2, foot = 38; c.textBaseline = 'top'; c.textAlign = 'left';
  const zh = f.titleZh && f.titleZh !== f.title, room = h - foot - 16 - (zh ? 24 : 0);
  let size = men ? 24 : 31, L;
  for (; size > 15; size--) { c.font = `400 ${size}px ${CN}`; L = lines(c, f.title, tw, Math.max(1, Math.min(men ? 2 : 3, Math.floor(room / (size * 1.12))))); if (L.fits) break; }
  c.fillStyle = ink; let ty = y + 15; for (const l of L.out) { bold(c, l, x + pad, ty, size); ty += size * 1.12; }
  if (zh) { c.font = `400 17px ${CN}`; c.fillStyle = '#48647c'; c.fillText(clip(c, f.titleZh, tw), x + pad, ty + 4); }
  const fy = y + h - foot; dash(c, x + pad, fy, x + pad + tw, fy, men ? '#6f91aa' : undefined);
  c.fillStyle = ink; c.font = `400 17px ${CN}`; const yr = String(f.year || ''), yw = c.measureText(yr).width;
  c.fillText(clip(c, f.director || '', tw - yw - 12), x + pad, fy + 11); c.textAlign = 'right'; c.fillText(yr, x + pad + tw, fy + 11);
  if (!men) {
    const sx = x + w - sw; dash(c, sx, y, sx, y + h);
    const bx = sx + 10, bw = sw - 20, bg = c.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, '#a9c8de'); bg.addColorStop(.55, '#d9e8f2'); bg.addColorStop(1, '#a9c8de');
    c.fillStyle = bg; c.fillRect(bx, y + 11, bw, 24); c.drawImage(marks.ink, bx + bw / 2 - 26, y + 14, 52, 18);
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `400 78px ${CN}`;
    const m = c.measureText(String(rank)), mid = (y + 35 + y + h - 33) / 2; bold(c, rank, bx + bw / 2 - 1.5, mid + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, 78);
    for (const [a, b] of bars(f.key)) c.fillRect(bx + a * bw / 100, y + h - 32, b * bw / 100, 22);
  }
}
async function compose() {
  const all = [...st.top, ...st.men].map(f => f.title + f.titleZh + f.director).join('') + st.name + '年度十佳特别提及…0123456789';
  await Promise.all([document.fonts.load('400 30px FusionPixel', all), logo.decode()]);
  const W = 1080, H = 1440, S = 2, cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const c = cv.getContext('2d'); c.scale(S, S); c.save(); drawCloset(c, W, H, 11); c.restore();
  const marks = { ink: tint('#12304a') };
  c.fillStyle = '#000'; c.fillRect(0, 0, W, 210);
  c.drawImage(logo, 40, 52, 304, 106);
  const nm = st.name.trim(); c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
  let ns = 58; const nf = () => c.font = `400 ${ns}px ${CN}`; nf(); while (c.measureText(nm).width > 620 && ns > 26) { ns -= 2; nf(); }
  bold(c, nm, W - 43, 106, ns); c.font = `400 32px ${CN}`; c.fillStyle = '#b5d2e6'; c.fillText(`${YEAR} 年度十佳`, W - 40, 156);
  const men = st.men.length, y0 = 238, end = men ? H - 218 : H - 40, gap = 14, h = (end - y0 - gap * 4) / 5, w = (W - 80 - 16) / 2, rk = ranks(st.top);
  st.top.forEach((f, i) => { // columns read 1–5, 6–10; tied tickets stay joined
    const col = i / 5 | 0, r = i % 5, joinUp = r && f.tie, x = 40 + col * (w + 16), y = y0 + r * (h + gap) - (joinUp ? gap : 0);
    drawTicket(c, f, x, y, w, h + (joinUp ? gap : 0), rk[i], marks);
    if (joinUp) { c.lineWidth = 2; dash(c, x, y, x + w, y, '#7e9db4'); c.lineWidth = 1; }
  });
  if (men) {
    c.font = `400 22px ${CN}`; c.textAlign = 'left'; c.textBaseline = 'middle'; const lw = c.measureText('特别提及').width;
    c.fillStyle = '#000'; c.fillRect(40, H - 204, lw + 24, 38); c.fillStyle = '#fff'; c.fillText('特别提及', 52, H - 184);
    const mw = (W - 80 - 16 * 2) / 3; st.men.forEach((f, i) => drawTicket(c, f, 40 + i * (mw + 16), H - 154, mw, 116, null, marks));
  }
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/png'));
}
let shot = null;
async function picture() {
  try {
    const blob = await compose(); if (shot) URL.revokeObjectURL(shot.url);
    shot = { blob, url: URL.createObjectURL(blob), file: `SOLARIS-${YEAR}-Top10-${st.name.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.png` };
    $('pic').src = shot.url; await $('pic').decode(); $('shot').showModal();
  } catch (e) { console.warn(e); say('图片没有生成，再试一次'); }
}
$('save').addEventListener('click', () => { if (!needName()) picture(); });
$('dl').addEventListener('click', async () => {
  const file = new File([shot.blob], shot.file, { type: 'image/png' });
  if (matchMedia('(hover:none)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = shot.url; a.download = shot.file; a.click();
});

// ---------- background ----------
let bw = 0, bh = 0, bt;
function paint() {
  const cv = $('bg'), w = innerWidth, h = cv.clientHeight; if (w === bw && Math.abs(h - bh) < 120) return; bw = w; bh = h;
  const d = Math.min(devicePixelRatio || 1, 2); cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d); drawCloset(c, w, h);
}
addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(paint, 150); });
paint(); render(); backfill();
if (!closed()) setTimeout(buttons, Math.min(Date.parse(DEADLINE) - Date.now() + 500, 2 ** 31 - 1));
