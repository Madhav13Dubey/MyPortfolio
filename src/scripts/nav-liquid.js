// The navbar's liquid parts, all on small springs:
// - the bar's outline, drawn in SVG so its lower edge can swell into a notch naming a section
// - the highlight behind a link, whose front edge runs ahead of its back edge like a droplet
// The loop only runs while something is moving. Reduced motion jumps straight to the end states.
const DEPTH = 58; // px the notch hangs below the bar
const SIDE_PAD = 26; // px on each side of the notch's text
const NOTCH_MS = 2100; // how long the notch stays open
const FRONT = [620, 38]; // stiffness, damping
const BACK = [210, 25];

const spring = (stiffness, damping) => ({
  x: 0,
  v: 0,
  to: 0,
  step(dt, k = stiffness, c = damping) {
    this.v += (k * (this.to - this.x) - c * this.v) * dt;
    this.x += this.v * dt;
  },
  jump() {
    this.x = this.to;
    this.v = 0;
  },
  resting(tolerance) {
    return Math.abs(this.to - this.x) < tolerance && Math.abs(this.v) < tolerance * 10;
  },
});

const capsule = (w, h) => {
  const r = h / 2;
  return `M${r},0H${w - r}A${r},${r} 0 0 1 ${w - r},${h}H${r}A${r},${r} 0 0 1 ${r},0Z`;
};

// hangs from y, centred on x: concave shoulders flowing into a rounded bottom
function notch(x, y, half, depth) {
  const s = Math.min(26, depth / 2);
  const q = Math.min(24, depth / 2);
  const [l, r, top, low] = [x - half, x + half, y - 1, y - 1 + depth];
  const bend = s * 0.35;
  return (
    `M${l - s},${top}C${l - bend},${top} ${l},${top + bend} ${l},${top + s}V${low - q}` +
    `Q${l},${low} ${l + q},${low}H${r - q}Q${r},${low} ${r},${low - q}V${top + s}` +
    `C${r},${top + bend} ${r + bend},${top} ${r + s},${top}Z`
  );
}

export function createLiquid(bar) {
  const shapes = bar.querySelectorAll('.liquid path');
  const tip = bar.querySelector('.tip');
  const glow = bar.querySelector('.glow');
  const list = glow.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const left = spring();
  const right = spring();
  const depth = spring(260, 17);
  const half = spring(300, 22);
  const centre = spring(300, 30);
  const springs = [left, right, depth, half, centre];
  let link = null; // highlighted link
  let owner = null; // link the notch belongs to
  let movingRight = true;
  let closing = 0;
  let running = false;
  let last = 0;

  const isShown = (el) => el && el.offsetWidth > 0 && getComputedStyle(glow).display !== 'none';

  // targets that depend on layout, re-read whenever the bar changes size
  function aim() {
    const lit = isShown(link);
    if (lit) {
      left.to = link.offsetLeft;
      right.to = left.to + link.offsetWidth;
    } else {
      left.to = right.to = (left.to + right.to) / 2;
    }
    const w = bar.offsetWidth;
    const margin = half.to + 26 + bar.offsetHeight / 2; // keep clear of the rounded ends
    const x = isShown(owner) ? list.offsetLeft + owner.offsetLeft + owner.offsetWidth / 2 : w / 2;
    centre.to = margin * 2 > w ? w / 2 : Math.max(margin, Math.min(w - margin, x));
  }

  function paint() {
    const w = bar.offsetWidth;
    const h = bar.offsetHeight;
    const d = Math.max(0, depth.x * DEPTH);
    const outline = capsule(w, h) + (d > 0.6 ? notch(centre.x, h, Math.max(6, half.x), d) : '');
    shapes.forEach((p) => p.setAttribute('d', outline));
    tip.style.opacity = Math.max(0, Math.min(1, (depth.x - 0.55) / 0.35));
    tip.style.transform = `translate(${centre.x - tip.offsetWidth / 2}px, ${h + d - 50}px)`;
    const squeeze = Math.min(3.5, Math.abs(left.v + right.v) / 900);
    glow.style.inset = `${squeeze}px auto ${squeeze}px 0`;
    glow.style.width = `${Math.max(0, right.x - left.x)}px`;
    glow.style.transform = `translateX(${left.x}px)`;
  }

  function frame(now) {
    const dt = Math.min(0.032, (now - last) / 1000) / 4;
    last = now;
    for (let i = 0; i < 4; i++) {
      left.step(dt, ...(movingRight ? BACK : FRONT));
      right.step(dt, ...(movingRight ? FRONT : BACK));
      depth.step(dt);
      half.step(dt);
      centre.step(dt);
    }
    running = !springs.every((s) => s.resting(s === depth ? 0.002 : 0.1));
    if (!running) springs.forEach((s) => s.jump());
    paint();
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    aim();
    if (reduced.matches) {
      springs.forEach((s) => s.jump());
      paint();
    } else if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  new ResizeObserver(() => {
    paint(); // the outline must never lag behind the bar itself
    wake();
  }).observe(bar);
  aim();
  paint();

  return {
    highlight(next) {
      if (next === link) return;
      const from = isShown(link);
      link = next;
      if (isShown(next)) {
        movingRight = next.offsetLeft > left.x;
        if (!from) left.x = right.x = next.offsetLeft + next.offsetWidth / 2; // grow from its middle
      }
      wake();
    },
    pop(next) {
      const [title, note] = tip.children;
      title.textContent = next.textContent;
      note.textContent = next.dataset.note;
      const closed = depth.x < 0.05;
      owner = next;
      half.to = tip.offsetWidth / 2 + SIDE_PAD;
      depth.to = 1;
      aim();
      if (closed) {
        centre.jump();
        half.x = half.to * 0.35;
      }
      clearTimeout(closing);
      closing = setTimeout(() => {
        depth.to = 0;
        wake();
      }, NOTCH_MS);
      wake();
    },
  };
}
