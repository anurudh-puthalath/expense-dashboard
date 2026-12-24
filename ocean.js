// The month calendar as a sea: each day is a glass block, and the water inside shows what was spent.
// Everything is drawn on one canvas behind the day buttons, so 31 cards cost one drawing, not 31.
// It draws about 30 times a second, stops when off screen, and stays still if the device asks for less motion.

const DAY = {
  sky: '#2f8fa3', deep: '#0b3f58', swell: '255,255,255', glass: 'rgba(8,48,66,.50)', edge: 'rgba(222,248,255,.55)', side: '#08384a',
  water: ['#1d7f93', '#0b4a66'], top: '#7fd3dc', line: '#e2fbff',
  gold: ['#ffd166', '#f0a92e'], goldTop: '#fff0c2', goldGlass: '#fbe3a4', goldSide: '#b87a14', goldLine: '#ffffff', ring: '#ffffff',
};
const NIGHT = {
  sky: '#123f55', deep: '#051a2a', swell: '150,215,235', glass: 'rgba(3,20,33,.58)', edge: 'rgba(170,220,235,.34)', side: '#03141f',
  water: ['#176579', '#0a3750'], top: '#4fa9b8', line: '#b9ecf4',
  gold: ['#f5c451', '#cf8d1f'], goldTop: '#ffe6a6', goldGlass: '#ecce86', goldSide: '#7d5310', goldLine: '#fff6dc', ring: '#e6f4f0',
};
const THICK = 6; // how deep the glass blocks look, in px

/** How full a card is, 0 to 1. The daily share sits at 60%; past it the water keeps rising, ever slower. */
export function level(spent, share) {
  if (!(spent > 0)) return 0;
  if (!(share > 0)) return .8;
  return spent <= share ? .08 + .52 * spent / share : .6 + .2 * (1 - share / spent);
}

/**
 * box: the element holding the canvas and the day buttons.
 * days: [{ el, level, over, today, next }]. isDark: tells which palette to use.
 */
export function ocean(box, days, isDark, pour) {
  const canvas = box.querySelector('canvas'), g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const cards = days.map((d, i) => ({ ...d, i, lift: 0, over_: false, splash: 0 }));
  let W = 0, H = 0, raf = 0, last = 0, seen = false, begun = 0;

  function measure() {
    W = box.clientWidth; H = box.clientHeight;
    if (!W) return;
    const r = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * r; canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    for (const c of cards) { c.x = c.el.offsetLeft; c.y = c.el.offsetTop; c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; }
    paint(performance.now());
  }

  const box_ = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function fade(y0, y1, a, b) { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, a); f.addColorStop(1, b); return f; }

  function sea(p, t) {
    g.fillStyle = fade(0, H, p.sky, p.deep); g.fillRect(0, 0, W, H);
    for (let n = 0; n < 6; n++) { // rows of swell, larger as they come closer
      const y0 = H * (.06 + n * .17), a = 3 + n * 1.7, k = .022 - n * .0022, v = t * (.45 + n * .07) * (n % 2 ? 1 : -1);
      g.beginPath(); g.moveTo(-8, H + 4);
      for (let x = -8; x <= W + 16; x += 8) g.lineTo(x, y0 + Math.sin(x * k + v + n * 2) * a + Math.sin(x * k * 2.3 - v * 1.4) * a * .4);
      g.lineTo(W + 16, H + 4); g.closePath();
      g.fillStyle = `rgba(${p.swell},.018)`; g.fill();
      g.strokeStyle = `rgba(${p.swell},.16)`; g.lineWidth = 1; g.stroke();
    }
  }

  function wave(c, base, amp, t, phase) {
    for (let x = -2; x <= c.w + 4; x += 3) {
      const y = base + Math.sin(x * .11 + t * 1.9 + phase) * amp + Math.sin(x * .21 - t * 2.6 + phase * 1.7) * amp * .45;
      x < 0 ? g.moveTo(c.x + x, c.y + y) : g.lineTo(c.x + x, c.y + y);
    }
  }

  function card(p, c, t, rise) {
    const r = 10, up = c.lift * 5;
    g.save(); g.translate(0, -up);
    if (c.next) { // still to come: an empty outline
      box_(c.x + .75, c.y + .75, c.w - 1.5, c.h - 1.5, r); g.fillStyle = 'rgba(0,0,0,.10)'; g.fill();
      g.strokeStyle = p.edge; g.globalAlpha = .45; g.lineWidth = 1; g.stroke(); g.restore(); return;
    }
    // shadow on the sea, then the side of the block, then its front
    box_(c.x + 3, c.y + THICK + 5 + up, c.w - 2, c.h, r + 2); g.fillStyle = 'rgba(0,18,30,.28)'; g.fill();
    box_(c.x, c.y + THICK, c.w, c.h, r); g.fillStyle = c.over ? p.goldSide : p.side; g.fill();
    box_(c.x, c.y, c.w, c.h, r); g.fillStyle = c.over ? p.goldGlass : p.glass; g.fill();
    g.save(); box_(c.x, c.y, c.w, c.h, r); g.clip();
    if (c.level > 0) {
      const amp = 1.5 + c.splash * 3.5, base = c.h * (1 - c.level * rise), ph = c.i * 1.3;
      // the far edge of the water, then the near edge: the band between them is its surface
      g.beginPath(); wave(c, base - 3, amp * .8, t * .9, ph + 2); g.lineTo(c.x + c.w + 4, c.y + c.h); g.lineTo(c.x - 2, c.y + c.h); g.closePath();
      g.fillStyle = c.over ? p.goldTop : p.top; g.fill();
      g.beginPath(); wave(c, base + 2, amp, t, ph); g.lineTo(c.x + c.w + 4, c.y + c.h); g.lineTo(c.x - 2, c.y + c.h); g.closePath();
      g.fillStyle = fade(c.y + base, c.y + c.h, ...(c.over ? p.gold : p.water)); g.fill();
      g.beginPath(); wave(c, base + 2, amp, t, ph); g.strokeStyle = c.over ? p.goldLine : p.line; g.lineWidth = 1.6; g.stroke();
    }
    // light falling across the glass
    g.beginPath(); g.moveTo(c.x + c.w * .62, c.y); g.lineTo(c.x + c.w * .86, c.y); g.lineTo(c.x + c.w * .5, c.y + c.h); g.lineTo(c.x + c.w * .26, c.y + c.h); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();
    g.restore();
    box_(c.x + .75, c.y + .75, c.w - 1.5, c.h - 1.5, r - .5); g.strokeStyle = fade(c.y, c.y + c.h, p.edge, 'rgba(255,255,255,.08)'); g.lineWidth = 1.5; g.stroke();
    if (c.today) { box_(c.x - 2.5, c.y - 2.5, c.w + 5, c.h + THICK + 5, r + 3); g.strokeStyle = p.ring; g.lineWidth = 2; g.stroke(); }
    g.restore();
  }

  function paint(now) {
    const p = isDark() ? NIGHT : DAY, t = still.matches ? 1.2 : now / 1000;
    begun ||= now;
    sea(p, t);
    for (const c of cards) {
      const to = c.over_ ? 1 : 0;
      c.lift = still.matches ? to : Math.abs(to - c.lift) < .01 ? to : c.lift + (to - c.lift) * .3;
      c.splash *= .93;
      const s = still.matches || !pour ? 1 : Math.max(0, Math.min(1, (now - begun - c.i * 22) / 900));
      card(p, c, t, 1 - (1 - s) ** 3);
      c.el.style.transform = c.lift ? `translateY(${(-5 * c.lift).toFixed(1)}px)` : '';
    }
  }

  function loop(now) {
    raf = 0;
    if (!box.isConnected || !seen || document.hidden) return;
    if (now - last > 30) { last = now; paint(now); }
    if (!still.matches) raf = requestAnimationFrame(loop);
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(loop); };

  const stop = new AbortController(), on = { signal: stop.signal };
  cards.filter(c => !c.next).forEach(c => {
    const enter = () => { c.over_ = true; c.splash = 1; run(); }, leave = () => { c.over_ = false; run(); };
    c.el.addEventListener('pointerenter', enter, on); c.el.addEventListener('pointerleave', leave, on);
    c.el.addEventListener('focus', enter, on); c.el.addEventListener('blur', leave, on);
  });
  document.addEventListener('visibilitychange', run, on);
  still.addEventListener('change', run, on);
  const size = new ResizeObserver(measure), view = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) run(); });
  size.observe(box); view.observe(box);
  return { repaint: run, stop() { stop.abort(); size.disconnect(); view.disconnect(); cancelAnimationFrame(raf); } };
}
