// About tab panels: when a panel comes into view its timeline line draws down and any numbers
// count up (elements with data-count). Leaving view resets it, so switching tabs replays it.
const COUNT_MS = 1200;

export function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count);
    const decimals = Number(el.dataset.dec) || 0;
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / COUNT_MS, 1);
      el.textContent =
        (to * (1 - (1 - p) ** 3)) // ease-out
          .toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function initTimeline() {
  const panels = [...document.querySelectorAll('.tab-panel')];
  if (!panels.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        const panel = e.target;
        if (e.isIntersecting) {
          panel.classList.add('seen');
          if (!reduce) countUp(panel);
        } else {
          panel.classList.remove('seen');
        }
      }),
    { threshold: 0.35 },
  );
  panels.forEach((p) => io.observe(p));
}
