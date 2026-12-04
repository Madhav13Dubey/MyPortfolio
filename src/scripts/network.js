// Background for the hero and the contact section: a still network of small nodes. Nothing moves until the pointer enters the hero;
// then the field tilts in 3D toward it and nearby nodes come forward, take the palette colours and
// link up. Nodes fade out behind the content named in `protect` so it stays readable.
// Touch screens: a finger does what the mouse does, and a soft point drifts across by itself when
// nothing is touching. Reduced motion gets one still, faint drawing.
const PALETTE = [
  [192, 73, 42], // terracotta
  [217, 168, 43], // mustard
  [47, 93, 80], // forest
  [74, 129, 166], // sky
];
const REST = { light: [176, 168, 150], dark: [112, 106, 94] };
const AREA_PER_NODE = 1560; // px² per node (the "denser" preview)
const FOCAL = 700;
const REACH = 170; // px around the pointer that wakes nodes
const LINK = 95; // max px between two linked nodes
const FADE = 46; // px over which nodes fade in around protected content
const MIN_VISIBLE = 0.1;

// small seeded generator so the layout is the same on every visit
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function initNetwork(hostId, protect) {
  const hero = document.getElementById(hostId);
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'net-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(hover: none)'); // phones and tablets: no cursor to follow

  let W = 0;
  let H = 0;
  let nodes = [];
  let zones = [];
  let tx = 0;
  let ty = 0;
  let sx = 0;
  let sy = 0;
  let target = 0;
  let power = 0;
  let running = false;
  let hovering = false; // mouse over the section
  let touching = false; // finger on the section
  let visible = false; // section on screen

  function measure() {
    const dpr = devicePixelRatio || 1;
    const box = hero.getBoundingClientRect();
    W = document.documentElement.clientWidth;
    H = Math.round(box.height);
    canvas.style.left = `${-box.left}px`;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rand = rng(7);
    const n = Math.round((W * H) / AREA_PER_NODE);
    nodes = Array.from({ length: n }, () => ({
      x: (rand() - 0.5) * W * 1.05,
      y: (rand() - 0.5) * H * 1.05,
      z: (rand() - 0.5) * 160,
      c: Math.floor(rand() * PALETTE.length),
    }));
    readZones();
  }

  // rectangles (in canvas space) that nodes stay away from
  function readZones() {
    const o = canvas.getBoundingClientRect();
    const pad = 14;
    zones = [...hero.querySelectorAll(protect)].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        l: r.left - o.left - pad,
        r: r.right - o.left + pad,
        t: r.top - o.top - pad,
        b: r.bottom - o.top + pad,
      };
    });
  }

  function visibility(x, y) {
    let d = Infinity;
    for (const z of zones) {
      const dx = Math.max(z.l - x, 0, x - z.r);
      const dy = Math.max(z.t - y, 0, y - z.b);
      d = Math.min(d, Math.hypot(dx, dy));
    }
    return MIN_VISIBLE + (1 - MIN_VISIBLE) * Math.min(1, d / FADE);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const dark = document.documentElement.dataset.theme === 'dark';
    const rest = dark ? REST.dark : REST.light;
    const ry = ((sx - W / 2) / (W / 2)) * 0.28 * power;
    const rx = -((sy - H / 2) / (H / 2)) * 0.28 * power;
    const [cy, sy_, cx, sx_] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx)];
    const pts = nodes.map((n) => {
      const near = Math.max(0, 1 - Math.hypot(n.x + W / 2 - sx, n.y + H / 2 - sy) / REACH);
      const z = n.z * 0.4 + near * near * 150 * power;
      const x1 = n.x * cy + z * sy_;
      const z1 = -n.x * sy_ + z * cy;
      const y1 = n.y * cx - z1 * sx_;
      const s = FOCAL / (FOCAL - (n.y * sx_ + z1 * cx));
      const x = W / 2 + x1 * s;
      const y = H / 2 + y1 * s;
      return { x, y, s, lit: near * power, c: n.c, v: visibility(x, y) };
    });
    const awake = pts.filter((p) => p.lit > 0.05);
    for (let i = 0; i < awake.length; i++) {
      for (let j = i + 1; j < awake.length; j++) {
        const a = awake[i];
        const b = awake[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d >= LINK) continue;
        const [r, g, bl] = PALETTE[a.c];
        const alpha = (1 - d / LINK) * Math.min(a.lit, b.lit) * Math.min(a.v, b.v) * 1.1;
        ctx.strokeStyle = `rgba(${r},${g},${bl},${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    for (const p of pts) {
      const t = Math.min(1, p.lit * 1.4);
      const col = PALETTE[p.c].map((v, k) => Math.round(rest[k] + (v - rest[k]) * t));
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${p.v.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1.4 + p.lit * 2.6) * p.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // On touch screens with nothing touching them, a soft point drifts across the section so the effect
  // is visible without any interaction. A finger takes over from it; a mouse never uses it.
  const drifting = () => coarse.matches && !touching && !hovering && visible;

  // runs while the pointer or a finger is on the section, while it drifts, and while it settles back
  function loop(now) {
    if (drifting()) {
      tx = W * (0.5 + 0.38 * Math.sin(now / 2600));
      ty = H * (0.5 + 0.32 * Math.sin(now / 1900 + 1));
      if (!target) {
        sx = tx;
        sy = ty;
      }
    }
    target = touching || hovering || drifting() ? 1 : 0;
    power += (target - power) * 0.08;
    if (target) {
      sx += (tx - sx) * 0.12;
      sy += (ty - sy) * 0.12;
    }
    readZones();
    draw();
    if (target || power > 0.002) {
      requestAnimationFrame(loop);
    } else {
      power = 0;
      running = false;
      draw();
    }
  }
  const start = () => {
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  };

  const setup = () => {
    measure();
    draw();
  };
  setup();
  // content that fades in on scroll moves a little, so measure again once it has arrived
  new IntersectionObserver(([e]) => e.isIntersecting && setTimeout(setup, 1000)).observe(hero);
  addEventListener('load', setup);
  addEventListener('resize', setup);
  document.fonts?.ready.then(setup);

  if (reduced.matches) return; // reduced motion: one still drawing, nothing reacts

  const aim = (x, y) => {
    const r = canvas.getBoundingClientRect();
    tx = x - r.left;
    ty = y - r.top;
    if (!target) {
      sx = tx;
      sy = ty;
    }
  };
  // mouse and pen
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    hovering = true;
    aim(e.clientX, e.clientY);
    start();
  });
  hero.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    hovering = false;
    start();
  });
  // fingers (passive, so scrolling is never blocked)
  const touch = (e) => {
    touching = true;
    aim(e.touches[0].clientX, e.touches[0].clientY);
    start();
  };
  hero.addEventListener('touchstart', touch, { passive: true });
  hero.addEventListener('touchmove', touch, { passive: true });
  const lift = () => {
    touching = false;
    start();
  };
  hero.addEventListener('touchend', lift);
  hero.addEventListener('touchcancel', lift);
  // the drift only runs while the section is on screen
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      start();
    },
    { threshold: 0.05 },
  ).observe(hero);
}
