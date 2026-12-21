// Opening night, shown once per visit: a dark stage, a spotlight that sweeps in and lands on the
// character, then the velvet curtain parts (the top pulls first, the hem trails) and reveals the
// page. A click, key press or scroll opens it straight away. The `welcomed` class is set once the
// page is fully clear. The character and caption are animated in effects.css, on the same clock.
// (The inline script in index.html pre-marks the page as welcomed for repeat visits and reduced motion.)
const HOLD_MS = 2500; // spotlight sweep plus a moment to look
const OPEN_MS = 1700;
const VELVET = { dark: [74, 20, 14], mid: [139, 44, 28], lit: [186, 68, 42] };
const TRIM = '#d9a82b';
const STEPS = 12; // points along each strip's edge
const SHADES = 9; // flat strips per fold
// layers of one swag, from the hem up: side depth, middle depth, tone (0 dark to 1 lit)
const SWAG = [
  [0.62, 1.5, 0.55],
  [0.5, 1.12, 0.1],
  [0.44, 0.96, 0.75],
  [0.33, 0.62, 0.2],
  [0.27, 0.46, 0.6],
  [0.16, 0.16, 0.05],
];

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const easeOut = (v) => 1 - (1 - v) ** 3;
const between = (v, a, b) => clamp((v - a) / (b - a));

function velvet(tone) {
  const [from, to, k] =
    tone < 0.5 ? [VELVET.dark, VELVET.mid, tone * 2] : [VELVET.mid, VELVET.lit, tone * 2 - 1];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * k)).join()})`;
}

export function initSplash() {
  const root = document.documentElement;
  const el = document.getElementById('splash');
  if (!el || root.classList.contains('welcomed')) return;
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let tall = false; // portrait screens

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = el.clientWidth;
    H = el.clientHeight;
    tall = H > W;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // In all of these, t is how far the curtain is open (0 to 1) and ms the time since the lights.
  function drawCloth(t, ms) {
    const folds = tall ? 6 : 11;
    const strips = folds * SHADES;
    for (const right of [false, true]) {
      // x of the point u (0 outer edge, 1 inner edge) at height y
      const edge = (u, y) => {
        const open = ease(clamp(t * 1.35 - 0.35 * (y / H) ** 1.6));
        const sway = u > 0 && u < 1 ? Math.sin(ms / 620 + u * 9) * 2.4 * (y / H) * (1 - open) : 0;
        const x = u * (W / 2 + 2) * (1 - open) - open * 20 + sway;
        return right ? W - x : x;
      };
      const overlap = right ? -0.7 : 0.7; // hides hairline gaps between strips
      for (let i = 0; i < strips; i++) {
        const u = i / strips;
        const light = 0.5 + 0.5 * Math.cos(u * folds * 2 * Math.PI + Math.sin(u * 17) * 0.9);
        ctx.fillStyle = velvet(light ** 1.4);
        ctx.beginPath();
        for (let j = 0; j <= STEPS; j++) ctx.lineTo(edge(u, (H * j) / STEPS), (H * j) / STEPS);
        for (let j = STEPS; j >= 0; j--) {
          ctx.lineTo(edge((i + 1) / strips, (H * j) / STEPS) + overlap, (H * j) / STEPS);
        }
        ctx.fill();
      }
      ctx.strokeStyle = TRIM;
      ctx.lineWidth = Math.max(2.5, W / 330);
      ctx.beginPath();
      for (let j = 0; j <= STEPS; j++) ctx.lineTo(edge(1, (H * j) / STEPS), (H * j) / STEPS);
      ctx.stroke();
    }
  }

  // draped strip along the top with tassels; it lifts away last
  function drawSwags(t) {
    const depth = H * 0.12;
    const count = tall ? 5 : 7;
    const w = W / count;
    const top = -ease(between(t, 0.55, 1)) * depth * 1.7;
    const line = Math.max(2.5, W / 330);
    const [hemSide, hemMiddle] = SWAG[0];
    for (let i = 0; i < count; i++) {
      const x = i * w;
      for (const [side, middle, tone] of SWAG) {
        ctx.fillStyle = velvet(tone);
        ctx.beginPath();
        ctx.moveTo(x, top - 2);
        ctx.lineTo(x, top + depth * side);
        ctx.quadraticCurveTo(x + w / 2, top + depth * middle, x + w + 0.6, top + depth * side);
        ctx.lineTo(x + w + 0.6, top - 2);
        ctx.fill();
      }
      const hem = top + depth * hemSide;
      ctx.strokeStyle = TRIM;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo(x, hem);
      ctx.quadraticCurveTo(x + w / 2, top + depth * hemMiddle, x + w, hem);
      ctx.stroke();
      if (i > 0) {
        ctx.fillStyle = TRIM;
        ctx.beginPath();
        ctx.arc(x, hem, line * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - line, hem, line * 2, depth * 0.34);
      }
    }
  }

  // wooden stage with a pool of light and the character's shadow; it sinks as the curtain opens
  function drawFloor(t, ms) {
    const h = H * (tall ? 0.13 : 0.12);
    const y = H - h + ease(clamp(t / 0.55)) * h * 1.2;
    ctx.fillStyle = '#3a2116';
    ctx.fillRect(0, y, W, h + 2);
    ctx.fillStyle = '#4b2c1d';
    ctx.fillRect(0, y, W, h * 0.12);
    ctx.strokeStyle = '#2a170f';
    ctx.lineWidth = 1.5;
    for (let i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * W * 0.07, y + h * 0.12);
      ctx.lineTo(W / 2 + i * W * 0.12, y + h);
      ctx.stroke();
    }
    const lit = easeOut(between(ms, 1000, 1400)) * (1 - clamp(t / 0.25));
    const pool = (rx, ry, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(W / 2, y + h * 0.43, W * rx, h * ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    pool(tall ? 0.4 : 0.2, 0.36, `rgba(235,190,120,${0.3 * lit})`);
    pool(tall ? 0.24 : 0.11, 0.15, `rgba(20,10,6,${0.6 * lit})`);
  }

  // the dark house with the spotlight cut out of it; the light floods the stage on opening
  function drawLight(t, ms) {
    const from = W * (tall ? -0.05 : 0.06);
    const sweep = ease(between(ms, 250, 1250));
    const x = from + (W / 2 - from) * sweep;
    const y = H * (0.34 + 0.18 * sweep);
    const small = tall ? W * 0.33 : H * 0.2;
    const large = tall ? W * 0.62 : H * 0.5;
    const radius = small + (large - small) * easeOut(between(ms, 1050, 1700));
    const flood = easeOut(clamp(t / 0.5)) * Math.hypot(W, H);
    const on = between(ms, 120, 260);
    const dark = 1 - clamp(t / 0.6);
    for (const [scale, alpha] of [
      [1.16, 0.42],
      [1, 0.5],
    ]) {
      const r = (radius * scale + flood) * on;
      ctx.fillStyle = `rgba(14,9,7,${alpha * dark})`;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill('evenodd');
    }
  }

  let lightsAt = Infinity; // set once the character's picture is ready
  let openAt = Infinity;
  function frame(now) {
    const ms = Math.max(0, now - lightsAt);
    const t = clamp((now - openAt) / OPEN_MS);
    if (t > 0) el.classList.add('open');
    ctx.clearRect(0, 0, W, H);
    if (t < 1) {
      drawCloth(t, now);
      drawSwags(t);
      drawFloor(t, ms);
      drawLight(t, ms);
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

  // lights up when the picture can be seen, but never wait long for it
  const img = el.querySelector('img');
  const wait = new Promise((resolve) => setTimeout(resolve, 1500));
  Promise.race([img.decode().catch(() => {}), wait]).then(() => {
    lightsAt = performance.now();
    openAt = Math.min(openAt, lightsAt + HOLD_MS);
    el.classList.add('lights');
  });
}
