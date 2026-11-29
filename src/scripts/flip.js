// Hero card: flips between the illustration and the real photo every couple of seconds.
// Clicking flips by hand and stops the automatic flipping; reduced motion never auto-flips.
const INTERVAL_MS = 1800;

export function initFlip() {
  const card = document.getElementById('flip');
  if (!card) return;

  const auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null;
  let manual = false;

  const toggle = () => card.classList.toggle('is-flipped');
  const stop = () => {
    clearInterval(timer);
    timer = null;
  };
  const start = () => {
    if (auto && !manual && !timer) timer = setInterval(toggle, INTERVAL_MS);
  };

  start();
  card.addEventListener('click', () => {
    manual = true;
    stop();
    toggle();
  });
  // no point flipping in a background tab
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
}
