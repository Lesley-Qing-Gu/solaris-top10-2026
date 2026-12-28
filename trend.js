// How the top ten changed as ballots came in: a rank chart and a list of who went in and out.
import { tally } from './scoring.js?v=3';

const START = 5; // before the fifth ballot the order is mostly one or two people's lists
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const un = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(un) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, un(x)])) : null;

// Submission times come from the database itself. An edit after voting closed is not a vote, so it falls back to the first submission.
export async function loadBallots(project, year, close) {
  const out = [];
  let page = '';
  do {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/solarisTop10/${year}/tally?pageSize=300${page && `&pageToken=${page}`}`);
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    for (const d of j.documents || []) { const u = Date.parse(d.updateTime); out.push({ time: u <= close ? u : Date.parse(d.createTime), ...un({ mapValue: { fields: d.fields } }) }); }
    page = encodeURIComponent(j.nextPageToken || '');
  } while (page);
  return out.sort((a, b) => a.time - b.time);
}

const cn = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(t).map(x => [x.type, x.value])); return { day: `${p.month}/${p.day}`, clock: `${p.hour}:${p.minute}` }; };

export function drawTrend(box, ballots) {
  if (ballots.length <= START) { box.innerHTML = ''; return false; }
  const id = f => f.tmdbId || f.title, name = f => f.titleZh || f.title;
  const steps = [];
  for (let n = START; n <= ballots.length; n++) steps.push(tally(ballots.slice(0, n)).filter(f => f.place <= 10));
  const last = steps.length - 1, films = new Map();
  steps.forEach((s, i) => s.forEach((f, k) => { const e = films.get(id(f)) || { at: [] }; e.f = f; e.at[i] = k; films.set(id(f), e); }));
  const rows = Math.max(...steps.map(s => s.length));

  const W = 760, L = 38, X1 = 566, T = 52, RH = 30, x = i => L + 8 + (X1 - L - 8) * i / last, y = k => T + RH * k + RH / 2, floor = T + RH * rows + 14;
  const COLOR = ['#ffffff', '#86b8d8', '#f2d06b', '#5b8def', '#6fd3c0', '#b79be8', '#a8d672', '#2fa8e0', '#e9bcdc', '#93a3b5'];
  let grid = '', lines = '', labels = '', day = '';
  for (let k = 0; k < Math.min(10, rows); k++) grid += `<line x1="${L}" x2="${X1}" y1="${y(k)}" y2="${y(k)}" class="g"/><text x="${L - 10}" y="${y(k) + 6}" text-anchor="end" class="a">${k + 1}</text>`;
  let lx = -99;
  steps.forEach((s, i) => { const d = cn(ballots[START - 1 + i].time).day; if (d === day) return; day = d; if (x(i) - lx < 44) return; lx = x(i); grid += `<line x1="${lx}" x2="${lx}" y1="${T - 12}" y2="${floor - 14}" class="d"/><text x="${lx}" y="${T - 20}" text-anchor="middle" class="a">${d}</text>`; });

  const gone = [];
  [...films.values()].forEach(e => {
    const stay = e.at[last] !== undefined, col = stay ? COLOR[e.at[last] % COLOR.length] : '#e8836f';
    let p = '', dots = '', prev;
    for (let i = 0; i <= last; i++) {
      const k = e.at[i];
      if (k !== undefined) {
        if (prev === undefined) { p += `M${x(i)} ${y(k)}`; if (i) dots += `<circle cx="${x(i)}" cy="${y(k)}" r="5"/>`; }
        else { const m = (x(i - 1) + x(i)) / 2; p += `C${m} ${y(prev)} ${m} ${y(k)} ${x(i)} ${y(k)}`; }
      } else if (prev !== undefined) {
        const m = (x(i - 1) + x(i)) / 2; p += `C${m} ${y(prev)} ${x(i)} ${y(prev)} ${x(i)} ${floor}`;
        if (!stay && !e.at.slice(i).some(v => v !== undefined)) gone.push({ i, e });
      }
      prev = k;
    }
    lines += `<g class="l${stay ? '' : ' o'}" style="--c:${col}"><title>${esc(name(e.f))}</title><path d="${p}" class="h"/><path d="${p}"/>${dots}${stay ? `<circle cx="${x(last)}" cy="${y(e.at[last])}" r="5"/>` : ''}</g>`;
    if (stay) { const s = name(e.f), w = [...s].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0); labels += `<text x="${X1 + 12}" y="${y(e.at[last]) + 6}" fill="${col}" class="n">${e.f.place} ${esc(w > 19 ? [...s].slice(0, s.charCodeAt(0) > 0x2e80 ? 9 : 17).join('') + '…' : s)}</text>`; }
  });
  gone.sort((a, b) => a.i - b.i);
  let px = -99, deep = 0;
  const cut = s => { const a = [...s], max = a[0] > '\u2e80' ? 11 : 20; return a.length > max ? a.slice(0, max).join('') + '…' : s; };
  for (const g of gone) {
    const gx = px = Math.max(x(g.i), px + 21), s = cut(name(g.e.f));
    labels += `<path d="M${x(g.i)} ${floor}L${gx} ${floor + 12}" class="q"/><text x="${gx}" y="${floor + 17}" class="v">${esc(s)}</text>`;
    deep = Math.max(deep, [...s].reduce((n, c) => n + (c > '\u2e80' ? 15.5 : 8), 0));
  }
  const H = floor + 26 + deep;

  let log = '';
  for (let i = 1; i <= last; i++) {
    const a = new Set(steps[i - 1].map(id)), b = new Set(steps[i].map(id));
    const ins = steps[i].filter(f => !a.has(id(f))), outs = steps[i - 1].filter(f => !b.has(id(f)));
    if (!ins.length && !outs.length) continue;
    const t = cn(ballots[START - 1 + i].time);
    log += `<li><time>${t.day} ${t.clock}</time><div>${ins.map(f => `<span class="up">↑ ${esc(name(f))}</span>`).join('')}</div><div>${outs.map(f => `<span class="dn">↓ ${esc(name(f))}</span>`).join('')}</div></li>`;
  }
  box.innerHTML = `<div class="ch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="十佳名次变化">${grid}${lines}${labels}</svg></div><ul class="lg">${log}</ul>`;
  const c = box.firstElementChild; c.scrollLeft = c.scrollWidth;
  return true;
}
