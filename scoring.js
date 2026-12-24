// ---------- change the scoring method here ----------
// Tied films keep their shared rank, so two films at rank 1 both get 10 and the next one (rank 3) gets 8.
export const pointsForRank = rank => 11 - rank;
export const pointsForMention = 0.5;

const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');

// ballots: [{ name, films: [{ rank, tmdbId, title, … }], mentions: [{ … }] }] → films sorted by score
export function tally(ballots) {
  const films = [], byId = new Map();
  const names = f => [f.title, f.titleZh, f.originalTitle].map(norm).filter(Boolean);
  const find = f => {
    if (f.tmdbId && byId.has(f.tmdbId)) return byId.get(f.tmdbId);
    // a film typed in by hand joins the TMDB entry with the same title and (nearly) the same year
    let e = f.tmdbId ? null : films.find(x => Math.abs((x.year || 0) - (f.year || 0)) <= 1 && names(x).some(n => names(f).includes(n)));
    if (!e) { e = { tmdbId: f.tmdbId || null, title: f.title, titleZh: f.titleZh, originalTitle: f.originalTitle, director: f.director, year: f.year, score: 0, votes: [] }; films.push(e); if (f.tmdbId) byId.set(f.tmdbId, e); }
    return e;
  };
  const all = [];
  for (const b of ballots) {
    for (const f of b.films || []) all.push([f, pointsForRank(f.rank), { name: b.name, rank: f.rank }]);
    for (const f of b.mentions || []) all.push([f, pointsForMention, { name: b.name, rank: null }]);
  }
  all.sort((a, b) => !a[0].tmdbId - !b[0].tmdbId); // TMDB entries first, so hand-typed ones can join them
  for (const [f, p, v] of all) { const e = find(f); e.score += p; e.votes.push({ ...v, points: p }); }
  films.sort((a, b) => b.score - a.score || b.votes.length - a.votes.length || a.title.localeCompare(b.title));
  films.forEach((f, i) => { f.place = i && films[i - 1].score === f.score ? films[i - 1].place : i + 1; f.votes.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)); });
  return films;
}
