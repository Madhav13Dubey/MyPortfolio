// Numbers that count up from zero: every element with data-count (and data-dec, data-suffix).
const COUNT_MS = 1200;

/** onStep(text, done) hears about every number shown. */
export function countUp(root, onStep) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count);
    const decimals = Number(el.dataset.dec) || 0;
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(Math.max(0, now - start) / COUNT_MS, 1); // a frame can begin before start
      el.textContent =
        (to * (1 - (1 - p) ** 3)) // ease-out
          .toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }) + suffix;
      onStep?.(el.textContent, p === 1);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
