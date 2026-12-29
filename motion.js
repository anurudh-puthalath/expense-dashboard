// Everything that moves when the page changes: cards rise into place, amounts count up, bubbles for a finished list.
// Eased out, never past the mark. With "reduce motion" on, things are simply there.
const still = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: true };
const EASE = 'cubic-bezier(.22,.7,.25,1)';
const out = t => 1 - (1 - t) ** 4;

/** "₹1,23,456" at t from 0 to 1. Anything that isn't a plain amount comes back unchanged. */
export function partway(text, t) {
  const m = /^₹([\d,]+)$/.exec(text);
  if (!m || t >= 1) return text;
  return '₹' + Math.round(+m[1].replace(/,/g, '') * out(Math.max(0, t))).toLocaleString('en-IN');
}

function count(el, wait) {
  const text = el.textContent;
  if (partway(text, 0) === text) return;
  el.style.minWidth = el.offsetWidth + 'px'; // so nothing beside it shifts while it counts
  el.textContent = partway(text, 0);
  const t0 = performance.now() + wait;
  const step = now => {
    if (!el.isConnected) return;
    const t = (now - t0) / 1100;
    el.textContent = partway(text, t);
    if (t < 1) requestAnimationFrame(step); else el.style.minWidth = '';
  };
  requestAnimationFrame(step);
}

let watch = null;
/** Bring these boxes in as they come on screen. counts: a selector for the amounts inside them to count up. */
export function arrive(boxes, counts, wait = 0) {
  watch?.disconnect();
  if (still.matches || document.hidden) return;
  watch = new IntersectionObserver(seen => {
    seen.filter(s => s.isIntersecting).forEach(({ target }, i) => {
      const delay = wait + i * 70;
      watch.unobserve(target);
      target.classList.remove('wait');
      target.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay, easing: EASE, fill: 'backwards' });
      target.querySelectorAll('.fillup').forEach(b => b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 1000, delay: delay + 120, easing: EASE, fill: 'backwards' }));
      target.querySelectorAll('.sweep').forEach(c => c.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1200, delay: delay + 120, easing: EASE, fill: 'backwards' }));
      target.querySelectorAll(counts).forEach(n => count(n, delay));
    });
    wait = 0;
  }, { rootMargin: '0px 0px -6% 0px' });
  boxes.forEach(b => { b.classList.add('wait'); watch.observe(b); });
}

let near = null;
/** Frosting costs a phone real work even below the fold, so only cards on or near the screen get it. */
export function frost(cards) {
  near?.disconnect();
  near = new IntersectionObserver(seen => seen.forEach(s => s.target.classList.toggle('away', !s.isIntersecting)), { rootMargin: '120px 0px' });
  cards.forEach(c => near.observe(c));
}

/** A few bubbles rise out of the box and a ring of light spreads from it. */
export function bubbles(box) {
  if (still.matches) return;
  const layer = document.createElement('div');
  layer.className = 'cheer'; layer.setAttribute('aria-hidden', 'true');
  const add = (cls, style, frames, duration, delay) => { const b = document.createElement('i'); b.className = cls; Object.assign(b.style, style); layer.append(b); return () => b.animate(frames, { duration, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).finished; };
  const runs = [add('ring', {}, [{ opacity: .7, transform: 'scale(.96)' }, { opacity: 0, transform: 'scale(1.06)' }], 1400, 0)];
  for (let i = 0; i < 22; i++) {
    const size = 5 + (i * 7) % 13, drift = ((i * 37) % 50) - 25;
    runs.push(add('bubble', { left: 4 + (i * 41) % 92 + '%', width: size + 'px', height: size + 'px' }, [
      { opacity: 0, transform: 'translate(0,0)' }, { opacity: .9, offset: .2 }, { opacity: 0, transform: `translate(${drift}px,${-150 - (i * 53) % 150}px)` },
    ], 2000 + (i * 131) % 900, i * 45));
  }
  box.append(layer);
  Promise.allSettled(runs.map(r => r())).then(() => layer.remove());
}
