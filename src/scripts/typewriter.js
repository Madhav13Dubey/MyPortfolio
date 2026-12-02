// Hero heading as a rotating typewriter: each line types out in the same spot, holds, is deleted,
// and the next one follows, forever. The real heading stays in the HTML (and in aria-label) for
// screen readers, search engines and anyone without JavaScript. Reduced motion keeps it as it is.
const LINES = [
  "Hey, I'm Madhav Dubey.",
  'From Jammu & Kashmir - The City of Temples',
  'BIT Mesra Alumnus | SDE 1 @ Truvis.ai',
  'Technology and Coding Enthusiast',
];
const NAME = 'Madhav Dubey.'; // gets the hand-drawn underline once the first line is complete
const TYPE_MS = 70;
const ERASE_MS = 32;
const HOLD_MS = 2200;
const GAP_MS = 500;
const SCRIBBLE =
  '<svg viewBox="0 0 200 12" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path pathLength="1" d="M3 7 C 25 1, 40 12, 62 6 S 100 2, 120 7 S 165 11, 197 4" /></svg>';

export function initTypewriter() {
  const h1 = document.querySelector('.hero-text h1');
  const dots = [...document.querySelectorAll('.type-dots i')];
  if (!h1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  h1.setAttribute('aria-label', LINES[0]);
  h1.classList.add('typing');
  h1.closest('.hero-text').classList.add('typing');
  const stage = document.createElement('span');
  stage.setAttribute('aria-hidden', 'true');
  h1.replaceChildren(stage);

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function paint(text, line) {
    let html = esc(text);
    const at = line === 0 ? text.indexOf('Madhav') : -1;
    if (at > -1) {
      html = `${esc(text.slice(0, at))}<span class="scribble">${esc(text.slice(at))}${
        text.endsWith(NAME) ? SCRIBBLE : ''
      }</span>`;
    }
    stage.innerHTML = `${html}<i class="caret"></i>`;
    dots.forEach((d, k) => d.classList.toggle('on', k === line));
  }

  let line = 0;
  let n = 0;
  let erasing = false;
  function tick() {
    const text = LINES[line];
    if (!erasing) {
      n += 1;
      paint(text.slice(0, n), line);
      if (n >= text.length) {
        erasing = true;
        return setTimeout(tick, HOLD_MS);
      }
      return setTimeout(tick, TYPE_MS);
    }
    n -= 1;
    paint(text.slice(0, Math.max(n, 0)), line);
    if (n <= 0) {
      erasing = false;
      line = (line + 1) % LINES.length;
      return setTimeout(tick, GAP_MS);
    }
    return setTimeout(tick, ERASE_MS);
  }

  // wait until the welcome screen has gone
  const root = document.documentElement;
  if (root.classList.contains('welcomed')) {
    setTimeout(tick, 500);
  } else {
    const watch = new MutationObserver(() => {
      if (!root.classList.contains('welcomed')) return;
      watch.disconnect();
      setTimeout(tick, 900);
    });
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  }
}
