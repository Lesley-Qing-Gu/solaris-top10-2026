// ---------- change the scoring method here ----------
// Tied films keep their shared rank, so two films at rank 1 both get 10 and the next one (rank 3) gets 8.
export const pointsForRank = rank => 11 - rank;
export const pointsForMention = 0.5;

// ---------- same film entered under different names ----------
const SAME = [
  { tmdbId: null, title: 'Off Campus Season 1', titleZh: '校园之外第一季', director: 'Silver Tree', also: ['校园之外第一季'] },
  { tmdbId: 1512231, title: 'The Thing in the Coffin', titleZh: '棺中物', director: 'Péter Lichter', also: ['棺中物'] },
  // a series counted as one; each voter's list still names the part they chose
  { tmdbId: 1636410, ids: [1636410, 1528721, 1243479], title: 'Castration Movie', titleZh: '阉割电影', director: 'Louise Weard', year: 2026, also: ['阉割电影', '阉割电影选集1、2、3'], series: true },
];
const same = f => SAME.find(a => f.tmdbId ? a.tmdbId === f.tmdbId || a.ids?.includes(f.tmdbId) : [a.title, ...a.also].map(norm).includes(norm(f.title)));
const as = (f, s) => ({ ...f, tmdbId: s.tmdbId, title: s.title, titleZh: s.titleZh, director: s.director, year: s.year || f.year });
export function unify(f) { const s = same(f); return s ? as(f, s) : f; }
export function forVoter(f) { const s = same(f); return s && !s.series ? as(f, s) : f; }

const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');

// ballots: [{ films: [{ rank, tmdbId, title, … }], mentions: [{ … }] }] → films sorted by score
export function tally(ballots) {
  const films = [], byId = new Map();
  const names = f => [f.title, f.titleZh, f.originalTitle].map(norm).filter(Boolean);
  const find = f => {
    if (f.tmdbId && byId.has(f.tmdbId)) return byId.get(f.tmdbId);
    // a film typed in by hand joins the TMDB entry with the same title and (nearly) the same year
    let e = f.tmdbId ? null : films.find(x => Math.abs((x.year || 0) - (f.year || 0)) <= 1 && names(x).some(n => names(f).includes(n)));
    if (!e) { e = { tmdbId: f.tmdbId || null, title: f.title, titleZh: f.titleZh, originalTitle: f.originalTitle, director: f.director, year: f.year, score: 0, votes: 0 }; films.push(e); if (f.tmdbId) byId.set(f.tmdbId, e); }
    return e;
  };
  const all = [];
  for (const b of ballots) {
    for (const f of b.films || []) all.push([unify(f), pointsForRank(f.rank), 1]);
    for (const f of b.mentions || []) all.push([unify(f), pointsForMention, 1]);
  }
  all.sort((a, b) => !a[0].tmdbId - !b[0].tmdbId); // TMDB entries first, so hand-typed ones can join them
  for (const [f, p, v] of all) { const e = find(f); e.score += p; e.votes += v; }
  films.sort((a, b) => b.score - a.score || b.votes - a.votes || a.title.localeCompare(b.title));
  films.forEach((f, i) => { f.place = i && films[i - 1].score === f.score ? films[i - 1].place : i + 1; });
  return films;
}
