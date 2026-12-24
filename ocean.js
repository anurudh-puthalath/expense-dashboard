// The top of the page is a sea, and the month calendar floats on it: each day is a glass block, and the water
// inside shows what was spent. Two canvases: one for the sea, one for all the blocks.
// Drawing stops when off screen, and stays still if the device asks for less motion.

const DAY = {
  sky: '#14608f', deep: '#052f50', crest: '170,222,250', glass: 'rgba(3,32,58,.58)', edge: 'rgba(214,240,255,.55)', side: '#04263f',
  water: ['#2787bd', '#0a4a78'], top: '#8ed3f2', line: '#e6f7ff',
  gold: ['#ffd166', '#f0a92e'], goldTop: '#fff0c2', goldGlass: '#fbe3a4', goldSide: '#b87a14', goldLine: '#ffffff', ring: '#ffffff',
};
const NIGHT = {
  sky: '#0c3d62', deep: '#020f1c', crest: '110,180,225', glass: 'rgba(2,16,30,.6)', edge: 'rgba(160,210,240,.34)', side: '#020d18',
  water: ['#1b6694', '#083354'], top: '#5aa9d0', line: '#c3e6f8',
  gold: ['#f5c451', '#cf8d1f'], goldTop: '#ffe6a6', goldGlass: '#ecce86', goldSide: '#7d5310', goldLine: '#fff6dc', ring: '#e6f1f8',
};
const THICK = 6; // how deep the glass blocks look, in px

/** How full a card is, 0 to 1. The daily share sits at 60%; past it the water keeps rising, ever slower. */
export function level(spent, share) {
  if (!(spent > 0)) return 0;
  if (!(share > 0)) return .8;
  return spent <= share ? .08 + .52 * spent / share : .6 + .2 * (1 - share / spent);
}

const still = media('(prefers-reduced-motion:reduce)');
function media(q) { return globalThis.matchMedia ? matchMedia(q) : { matches: true, addEventListener() {} }; }
const fade = (g, y0, y1, a, b) => { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, a); f.addColorStop(1, b); return f; };

/** Runs paint(now) every `gap` ms while the box is on screen, and measure() when its size changes. */
function animate(box, gap, measure, paint) {
  let raf = 0, last = 0, seen = false;
  const loop = now => {
    raf = 0;
    if (!box.isConnected || !seen || document.hidden) return;
    if (now - last > gap) { last = now; paint(now); }
    if (!still.matches) run();
  };
  const run = () => { raf ||= requestAnimationFrame(loop); };
  const stop = new AbortController(), on = { signal: stop.signal };
  document.addEventListener('visibilitychange', run, on);
  still.addEventListener('change', run, on);
  const size = new ResizeObserver(() => { if (measure()) paint(performance.now()); });
  const view = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) run(); });
  size.observe(box); view.observe(box);
  return { run, on, stop() { stop.abort(); size.disconnect(); view.disconnect(); cancelAnimationFrame(raf); } };
}

function fit(canvas, g, W, H, most) {
  const r = Math.min(most, devicePixelRatio || 1);
  canvas.width = W * r; canvas.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
}

/** The sea behind the whole top section. The canvas is the box's first child. */
export function sea(box, isDark) {
  const canvas = box.querySelector('canvas'), g = canvas.getContext('2d', { alpha: false });
  let W = 0, H = 0;
  const a = animate(box, 45, () => {
    W = box.clientWidth; H = box.clientHeight;
    if (W) fit(canvas, g, W, H, 1.5);
    return W;
  }, now => {
    const p = isDark() ? NIGHT : DAY, t = still.matches ? 1.2 : now / 1000;
    g.fillStyle = fade(g, 0, Math.max(H, 420), p.sky, p.deep); g.fillRect(0, 0, W, H);
    // rows of swell, taller and further apart as they come closer
    for (let n = 0, y0 = 30; y0 < H + 20; n++, y0 += 62 + n * 9) {
      const tall = 5 + n * 1.5, k = .013 - Math.min(n, 6) * .0009, v = t * (.38 + (n % 3) * .09) * (n % 2 ? 1 : -1);
      g.beginPath();
      for (let x = -12; x <= W + 24; x += 12) {
        const y = y0 + Math.sin(x * k + v + n * 2.1) * tall + Math.sin(x * k * 2.7 - v * 1.5 + n) * tall * .35;
        x < 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = `rgba(${p.crest},.16)`; g.lineWidth = 1.2; g.stroke();
      g.lineTo(W + 24, y0 + 90); g.lineTo(-12, y0 + 90); g.closePath();
      g.fillStyle = fade(g, y0 - tall, y0 + 80, `rgba(${p.crest},.10)`, `rgba(${p.crest},0)`); g.fill();
    }
  });
  return { repaint: a.run, stop: a.stop };
}

/**
 * box: the element holding the canvas and the day buttons.
 * days: [{ el, level, over, today, next }]. isDark: tells which palette to use.
 */
export function blocks(box, days, isDark, pour) {
  const canvas = box.querySelector('canvas'), g = canvas.getContext('2d');
  const cards = days.map((d, i) => ({ ...d, i, lift: 0, over_: false, splash: 0 }));
  let W = 0, H = 0, begun = 0;

  function measure() {
    W = box.clientWidth; H = box.clientHeight;
    if (!W) return 0;
    fit(canvas, g, W, H, 2);
    for (const c of cards) { c.x = c.el.offsetLeft; c.y = c.el.offsetTop; c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; }
    return W;
  }

  const box_ = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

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
      g.fillStyle = fade(g, c.y + base, c.y + c.h, ...(c.over ? p.gold : p.water)); g.fill();
      g.beginPath(); wave(c, base + 2, amp, t, ph); g.strokeStyle = c.over ? p.goldLine : p.line; g.lineWidth = 1.6; g.stroke();
    }
    // light falling across the glass
    g.beginPath(); g.moveTo(c.x + c.w * .62, c.y); g.lineTo(c.x + c.w * .86, c.y); g.lineTo(c.x + c.w * .5, c.y + c.h); g.lineTo(c.x + c.w * .26, c.y + c.h); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();
    g.restore();
    box_(c.x + .75, c.y + .75, c.w - 1.5, c.h - 1.5, r - .5); g.strokeStyle = fade(g, c.y, c.y + c.h, p.edge, 'rgba(255,255,255,.08)'); g.lineWidth = 1.5; g.stroke();
    if (c.today) { box_(c.x - 2.5, c.y - 2.5, c.w + 5, c.h + THICK + 5, r + 3); g.strokeStyle = p.ring; g.lineWidth = 2; g.stroke(); }
    g.restore();
  }

  function paint(now) {
    const p = isDark() ? NIGHT : DAY, t = still.matches ? 1.2 : now / 1000;
    begun ||= now;
    g.clearRect(0, 0, W, H);
    for (const c of cards) {
      const to = c.over_ ? 1 : 0;
      c.lift = still.matches ? to : Math.abs(to - c.lift) < .01 ? to : c.lift + (to - c.lift) * .3;
      c.splash *= .93;
      const s = still.matches || !pour ? 1 : Math.max(0, Math.min(1, (now - begun - c.i * 22) / 900));
      card(p, c, t, 1 - (1 - s) ** 3);
      c.el.style.transform = c.lift ? `translateY(${(-5 * c.lift).toFixed(1)}px)` : '';
    }
  }

  const a = animate(box, 30, measure, paint);
  cards.filter(c => !c.next).forEach(c => {
    const enter = () => { c.over_ = true; c.splash = 1; a.run(); }, leave = () => { c.over_ = false; a.run(); };
    c.el.addEventListener('pointerenter', enter, a.on); c.el.addEventListener('pointerleave', leave, a.on);
    c.el.addEventListener('focus', enter, a.on); c.el.addEventListener('blur', leave, a.on);
  });
  return { repaint: a.run, stop: a.stop };
}
