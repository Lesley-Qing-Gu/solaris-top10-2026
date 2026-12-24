// A film closet: three walls of disc spines in perspective, drawn from scratch on canvas.
const NAMES = 'STALKER|MIRROR|PLAYTIME|PERSONA|LA JETÉE|SANS SOLEIL|YI YI|TROPICAL MALADY|CLOSE-UP|BEAU TRAVAIL|L’ARGENT|VAGABOND|SATANTANGO|CÉLINE AND JULIE|A BRIGHTER SUMMER DAY|TOKYO STORY|UGETSU|IKIRU|LATE SPRING|GERTRUD|ORDET|PICKPOCKET|MOUCHETTE|L’AVVENTURA|LA NOTTE|RED DESERT|8½|ROMA|PARIS, TEXAS|ALICE IN THE CITIES|NEWS FROM HOME|JEANNE DIELMAN|WANDA|DAISIES|ASHES AND DIAMONDS|THE CRANES ARE FLYING|COME AND SEE|IVAN’S CHILDHOOD|ANDREI RUBLEV|PLATFORM|STILL LIFE|XIAO WU|REBELS OF THE NEON GOD|GOODBYE, DRAGON INN|THE PUPPETMASTER|FLOWERS OF SHANGHAI|SPRING IN A SMALL TOWN|PATHER PANCHALI|CHARULATA|TOUKI BOUKI|BLACK GIRL|MEMORIES OF MURDER|HOUSE|BRANDED TO KILL|TAIPEI STORY|THE TERRORIZERS'.split('|');
const GREY = ['#e9e6df', '#dedbd3', '#cfcdc6', '#f1efe9', '#bdbbb5', '#a3a19c', '#86847f'];
const DARK = ['#1c1b1d', '#262528', '#111113', '#39373a', '#2b2f36'];
const HUE = ['#d8587d', '#e58ea6', '#c5402f', '#de7d3a', '#e3b84b', '#8fae5a', '#3f7f6b', '#4f97a6', '#3a5f95', '#7d6aa6', '#8c3b45', '#b9cfd6'];

export function drawCloset(ctx, W, H, seed = 7) {
  let s = seed >>> 0;
  const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[(R() * a.length) | 0];
  const A = 2.4, Z = 5, f = Math.max(.52 * W, .62 * H), cx = W / 2, cy = H * .47;
  const P = (x, y, z) => [cx + f * x / z, cy + f * y / z];
  const quad = (a, b, c, d, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); ctx.fill(); };
  const base = ctx.getTransform();

  // wall(u, y, depth) → screen. u runs along the wall, depth sticks out into the room.
  function wall(pt, u0, u1) {
    const rows = Math.ceil((H * .55) / (f / Z)) + 1;
    for (let r = -rows; r < rows; r++) {
      quad(pt(u0, r, 0), pt(u1, r, 0), pt(u1, r + 1, 0), pt(u0, r + 1, 0), '#0d0c0c');
      let u = u0, run = 0, runC = null;
      while (u < u1 - .02) {
        if (R() < .012) { u += .06 + R() * .12; continue; }
        const w = Math.min(R() < .12 ? .15 + R() * .12 : .062 + R() * .035, u1 - u);
        if (run <= 0) { const k = R(); runC = k < .46 ? GREY : k < .7 ? DARK : HUE; run = 1 + (R() * 5 | 0); }
        run--;
        const c = pick(runC), h = R() < .1 ? .66 : .74 + R() * .05, top = r + .9 - h, bot = r + .9;
        const a = pt(u, top, 0), b = pt(u + w - .005, top, 0), d = pt(u, bot, 0), e = pt(u + w - .005, bot, 0);
        const maxX = Math.max(a[0], b[0]), minX = Math.min(a[0], b[0]);
        if (maxX > -5 && minX < W + 5) {
          quad(a, b, e, d, c);
          const dark = DARK.includes(c), ink = dark ? 'rgba(240,236,228,.8)' : 'rgba(20,18,18,.72)';
          const q = (y0, y1, col) => quad(pt(u, y0, 0), pt(u + w - .005, y0, 0), pt(u + w - .005, y1, 0), pt(u, y1, 0), col);
          if (R() < .5) q(top + .03, top + .03 + .06 + R() * .05, dark ? pick(HUE) : pick(DARK));
          if (R() < .22) q(bot - .2 - R() * .2, bot, pick(R() < .5 ? HUE : GREY));
          quad(pt(u, top, 0), pt(u + w * .16, top, 0), pt(u + w * .16, bot, 0), pt(u, bot, 0), 'rgba(255,255,255,.13)');
          quad(pt(u + w * .82, top, 0), b, e, pt(u + w * .82, bot, 0), 'rgba(0,0,0,.24)');
          const px = Math.abs(b[0] - a[0]);
          if (px > 6) {
            
            ctx.save();
            // x axis runs down the spine, y axis runs across it
            const U = 100;
            ctx.transform((d[0] - a[0]) / (h * U), (d[1] - a[1]) / (h * U), -(b[0] - a[0]) / (w * U), -(b[1] - a[1]) / (w * U), b[0], b[1]);
            ctx.fillStyle = ink; ctx.font = `600 ${Math.min(5, w * 58)}px Helvetica, Arial, sans-serif`; ctx.textBaseline = 'middle';
            ctx.fillText(pick(NAMES), 17, w * U / 2, 44);
            ctx.restore();
          }
        }
        u += w;
      }
      // light falls off under each shelf
      for (let i = 0; i < 6; i++) quad(pt(u0, r + i * .05, 0), pt(u1, r + i * .05, 0), pt(u1, r + (i + 1) * .05, 0), pt(u0, r + (i + 1) * .05, 0), `rgba(6,5,5,${.72 - i * .12})`);
      // the shelf: visible face plus its top or underside
      const y0 = r + .9, y1 = r + 1, near = .13, edge = y0 > 0 ? y0 : y1;
      quad(pt(u0, edge, 0), pt(u1, edge, 0), pt(u1, edge, near), pt(u0, edge, near), y0 > 0 ? '#5a5048' : '#1f1a17');
      quad(pt(u0, y0, near), pt(u1, y0, near), pt(u1, y1, near), pt(u0, y1, near), '#85786b');
      quad(pt(u0, y0, near), pt(u1, y0, near), pt(u1, y0 + .018, near), pt(u0, y0 + .018, near), '#b3a596');
    }
  }
  ctx.fillStyle = '#0d0c0c'; ctx.fillRect(0, 0, W, H);
  wall((u, y, d) => P(u, y, Z - d), -A, A);
  const nearZ = Math.max(.7, f * A / (W * .62) * .7);
  wall((u, y, d) => P(-A + d, y, u), nearZ, Z);
  wall((u, y, d) => P(A - d, y, Z + nearZ - u), nearZ, Z);
  // corners
  for (const sgn of [-1, 1]) {
    const x = cx + sgn * f * A / Z, w = W * .05, g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - w, 0, w * 2, H);
  }
  ctx.setTransform(base);
  const g = ctx.createRadialGradient(cx, H * .38, 0, cx, H * .45, Math.hypot(W, H) * .6);
  g.addColorStop(0, 'rgba(255,240,215,.07)'); g.addColorStop(.45, 'rgba(10,8,8,.14)'); g.addColorStop(1, 'rgba(6,5,5,.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
