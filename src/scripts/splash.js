// Welcome curtain, shown once per visit: a closed stage curtain with the character in front of it,
// which then parts (the top pulls first, the hem trails) and reveals the page. A click, key press or
// scroll opens it straight away. The `welcomed` class is set once the page is fully clear.
// (The inline script in index.html pre-marks the page as welcomed for repeat visits and reduced motion.)
const HOLD_MS = 1500;
const OPEN_MS = 1700;
const FOLDS = ['#8f321b', '#a93d22', '#c0492a', '#a93d22']; // terracotta, flat tones
const TRIM = '#d9a82b';
const STEPS = 14; // points along each fold's edge

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);

export function initSplash() {
  const root = document.documentElement;
  const el = document.getElementById('splash');
  if (!el || root.classList.contains('welcomed')) return;
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = el.clientWidth;
    H = el.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // t: 0 closed, 1 open. now: ms, for the slight sway of the cloth
  function drape(t, now) {
    const small = W < 500;
    const folds = small ? 7 : 14;
    const half = W / 2 + 2;
    const heights = Array.from({ length: STEPS + 1 }, (_, j) => (H * j) / STEPS);

    for (const right of [false, true]) {
      // x of the point u (0 outer edge, 1 inner edge) at height y
      const edge = (u, y) => {
        const open = ease(clamp(t * 1.35 - 0.35 * (y / H) ** 1.6));
        const sway = u > 0 && u < 1 ? Math.sin(now / 520 + u * 7) * 2.2 * (y / H) * (1 - open) : 0;
        const x = u * half * (1 - open) - open * 20 + sway;
        return right ? W - x : x;
      };
      const overlap = right ? -0.6 : 0.6; // hides hairline gaps between folds
      for (let i = 0; i < folds; i++) {
        ctx.fillStyle = FOLDS[i % FOLDS.length];
        ctx.beginPath();
        heights.forEach((y) => ctx.lineTo(edge(i / folds, y), y));
        [...heights].reverse().forEach((y) => ctx.lineTo(edge((i + 1) / folds, y) + overlap, y));
        ctx.fill();
      }
      ctx.strokeStyle = TRIM;
      ctx.lineWidth = Math.max(3, W / 260);
      ctx.beginPath();
      heights.forEach((y) => ctx.lineTo(edge(1, y), y));
      ctx.stroke();
    }

    // scalloped strip along the top, which lifts away last
    const drop = H * 0.12;
    const count = small ? 5 : 9;
    const w = W / count;
    const top = -ease(clamp((t - 0.55) / 0.45)) * drop * 1.6;
    ctx.lineWidth = Math.max(2.5, W / 320);
    for (let i = 0; i < count; i++) {
      const scallop = new Path2D();
      scallop.moveTo(i * w, top + drop * 0.55);
      scallop.quadraticCurveTo((i + 0.5) * w, top + drop * 1.45, (i + 1) * w, top + drop * 0.55);
      ctx.fillStyle = FOLDS[i % 2 ? 1 : 2];
      ctx.fillRect(i * w, top - 2, w + 0.6, drop * 0.55 + 3);
      ctx.fill(scallop);
      ctx.stroke(scallop);
    }
  }

  let openAt = Infinity; // set once the character's picture is ready
  function frame(now) {
    const t = clamp((now - openAt) / OPEN_MS);
    if (t > 0) el.classList.add('open');
    ctx.clearRect(0, 0, W, H);
    if (t < 1) {
      drape(t, now);
      requestAnimationFrame(frame);
      return;
    }
    removeEventListener('resize', size);
    root.classList.add('welcomed');
    el.remove();
  }

  const open = () => {
    openAt = Math.min(openAt, performance.now());
  };
  el.addEventListener('click', open);
  addEventListener('keydown', open, { once: true });
  addEventListener('wheel', open, { once: true, passive: true });
  addEventListener('touchmove', open, { once: true, passive: true });
  addEventListener('resize', size);

  try {
    sessionStorage.setItem('welcomed', '1');
  } catch {
    /* private mode: it just plays again next visit */
  }
  size();
  requestAnimationFrame(frame);
  el.classList.add('ready');

  // start counting when the picture can be seen, but never wait long for it
  const img = el.querySelector('img');
  const wait = new Promise((resolve) => setTimeout(resolve, 1500));
  Promise.race([img.decode().catch(() => {}), wait]).then(() => {
    openAt = Math.min(openAt, performance.now() + HOLD_MS);
  });
}
