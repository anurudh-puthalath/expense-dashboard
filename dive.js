// The change between the two views: water rises over the page, the page changes while it is covered, and the
// water carries on out of the top. Coming back up, it falls instead. Only transforms move, so it stays smooth.
const still = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: true };
let stop = null;

/** box: the overlay. down: diving, not surfacing. change: redraws the page. parts: what to fade with less motion. */
export function dive(box, down, change, parts) {
  if (stop) { stop(); change(); return; } // tapped again halfway: skip to the end
  if (still.matches) { change(); parts.forEach(p => p.animate({ opacity: [0, 1] }, 220)); return; }
  const water = box.firstElementChild, from = down ? 100 : -100, at = y => `translateY(${y}%)`, runs = [];
  const play = (el, frames, ms, easing) => { const a = el.animate(frames, { duration: ms, easing, fill: 'forwards' }); runs.push(a); return a.finished; };
  let live = true;
  stop = () => { live = false; stop = null; box.hidden = true; runs.forEach(a => a.cancel()); };
  box.hidden = false;
  box.querySelectorAll('.lip').forEach((l, i) => { const f = i ? 'scaleY(-1) ' : ''; play(l, { transform: [f + 'translateX(0)', f + 'translateX(-50%)'] }, 1500, 'linear').catch(() => {}); });
  play(water, { transform: [at(from), at(0)] }, 520, 'cubic-bezier(.45,.05,.35,1)')
    .then(() => { if (!live) return; change(); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })
    .then(() => live && play(water, { transform: [at(0), at(-from)] }, 620, 'cubic-bezier(.5,0,.3,1)'))
    .then(() => live && stop())
    .catch(() => {}); // cancelled
}
