// The navbar's liquid parts, all on small springs:
// - the highlight is a drop: it runs to a link and drags a thinning trail that catches up with it.
//   A second copy of the labels, clipped to the drop, makes the text change colour at its edge
// - the bar's outline ripples from the point where the drop lands
// - on small screens, where the links sit in a menu, the bar melts into a capsule naming the section
// The loop only runs while something is moving. Reduced motion jumps straight to the end states.
const LANDS_MS = 230; // click to ripple
const RIPPLE_S = 1.6;
const CAPSULE_MS = 1650; // how long the capsule stays
const CAPSULE_SIDES = 78; // room for the monogram and the right-hand padding

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const spring = (stiffness, damping) => ({
  x: 0,
  v: 0,
  to: 0,
  step(dt) {
    this.v += (stiffness * (this.to - this.x) - damping * this.v) * dt;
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

function capsule(x, y, w, h) {
  const rx = Math.min(w, h) / 2;
  const arc = `A${rx},${h / 2} 0 0 1 `;
  return `M${x + rx},${y}H${x + w - rx}${arc}${x + w - rx},${y + h}H${x + rx}${arc}${x + rx},${y}Z`;
}

// the drop between l and r, plus the blob at `tail` and the neck joining them, h tall at rest
function dropShape(l, r, tail, h, extra) {
  const w = r - l;
  if (w < 1) return '';
  let d = capsule(l, -extra / 2, w, h + extra);
  const behind = tail - (l + r) / 2;
  const blob = (h / 2) * (0.92 - Math.abs(behind) / 360);
  if (Math.abs(behind) < w * 0.35 || blob < 1.5) return d;
  const mid = h / 2;
  const round = `a${blob},${blob} 0 1 1 `;
  d += `M${tail - blob},${mid}${round}${blob * 2},0${round}${-blob * 2},0Z`;
  const end = (l + r) / 2 + Math.sign(behind) * (w / 2 - h * 0.42);
  const neck = blob * (1 - Math.abs(tail - end) / 185);
  if (neck > 0.8) {
    // always drawn clockwise, so it merges with the other shapes instead of cutting a hole
    const k = end > tail ? -1 : 1;
    const half = k * h * 0.46;
    const mx = (tail + end) / 2;
    d +=
      `M${tail},${mid + k * blob}Q${mx},${mid + k * neck} ${end},${mid + half}` +
      `V${mid - half}Q${mx},${mid - k * neck} ${tail},${mid - k * blob}Z`;
  }
  return d;
}

export function createLiquid(bar) {
  const outline = bar.querySelectorAll('.liquid path');
  const list = bar.querySelector('.links');
  const drop = list.querySelector('.drop path');
  const message = bar.querySelector('.message');
  const logo = bar.querySelector('.logo');
  const others = [...bar.querySelectorAll('.here, .resume, .menu-btn')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // the labels again, in the colour they have on the drop
  const labels = document.createElement('div');
  labels.className = 'labels';
  labels.setAttribute('aria-hidden', 'true');
  list.querySelectorAll('a').forEach((a) => {
    const b = document.createElement('b');
    b.textContent = a.textContent;
    labels.append(b);
  });
  list.append(labels);

  const left = spring(420, 30);
  const right = spring(420, 30);
  const tail = spring(70, 15);
  const squash = spring(420, 11); // extra height of the bar as the drop lands
  const melt = spring(150, 15.5); // 0 bar, 1 capsule
  const springs = [left, right, tail, squash, melt];
  let link = null; // highlighted link
  let ripple = RIPPLE_S; // seconds since the last splash
  let splashAt = 0;
  let running = false;
  let last = 0;
  let landing = 0;
  let closing = 0;

  const inBar = (el) => el && el.offsetWidth > 0 && getComputedStyle(labels).display !== 'none';

  // targets that depend on layout, re-read whenever the bar changes size
  function aim() {
    if (inBar(link)) {
      left.to = link.offsetLeft;
      right.to = left.to + link.offsetWidth;
    } else {
      left.to = right.to = (left.to + right.to) / 2;
    }
    tail.to = (left.to + right.to) / 2;
  }

  // the bar as a capsule whose straight edges carry the ripple
  function barShape(x, y, w, h) {
    const r = h / 2;
    const strength = 6.5 * Math.exp(-ripple * 3.1);
    if (ripple >= RIPPLE_S || reduced.matches) return capsule(x, y, w, h);
    const lift = (px) => {
      const d = Math.abs(px - splashAt);
      const ends = clamp(Math.min(px - x - r, x + w - r - px) / 26, 0, 1); // still at the round ends
      const front = Math.exp(-(((d - ripple * 430) / 150) ** 2) * 0.6);
      return ends * strength * front * Math.sin(d / 21 - ripple * 17);
    };
    const xs = [];
    for (let px = x + r; px < x + w - r; px += 6) xs.push(px);
    const point = (px, py) => `L${px.toFixed(1)},${py.toFixed(2)}`;
    const top = xs.map((px) => point(px, y - lift(px))).join('');
    const bottom = xs
      .reverse()
      .map((px) => point(px, y + h + lift(px)))
      .join('');
    const arc = `A${r},${r} 0 0 1 `;
    return (
      `M${x + r},${y}${top}L${x + w - r},${y}${arc}${x + w - r},${y + h}` +
      `${bottom}L${x + r},${y + h}${arc}${x + r},${y}Z`
    );
  }

  function paint() {
    const full = bar.offsetWidth;
    const m = melt.x;
    const small = m ? Math.min(full, message.scrollWidth + CAPSULE_SIDES) : full;
    const w = full + (small - full) * m;
    const x = (full - w) / 2;
    const h = bar.offsetHeight + squash.x - Math.sin(clamp(m, 0, 1) * Math.PI) * 5;
    const shape = barShape(x, (bar.offsetHeight - h) / 2, w, h);
    outline.forEach((p) => p.setAttribute('d', shape));

    bar.classList.toggle('melted', m > 0.004);
    logo.style.transform = m ? `translateX(${x}px)` : '';
    others.forEach((el) => {
      const inward = el.classList.contains('here') ? x : -x;
      el.style.opacity = m ? clamp(1 - m * 4, 0, 1) : '';
      el.style.transform = m ? `translateX(${inward}px)` : '';
    });
    message.style.opacity = clamp((m - 0.55) * 2.4, 0, 1);

    const shown = getComputedStyle(labels).display !== 'none';
    const d = shown ? dropShape(left.x, right.x, tail.x, list.offsetHeight, squash.x * 0.8) : '';
    drop.setAttribute('d', d);
    labels.style.clipPath = d ? `path('${d}')` : 'inset(100%)';
  }

  function frame(now) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    ripple += dt;
    for (let i = 0; i < 4; i++) springs.forEach((s) => s.step(dt / 4));
    running = ripple < RIPPLE_S || !springs.every((s) => s.resting(s === melt ? 0.002 : 0.1));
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
  function splash(x, force) {
    splashAt = x;
    ripple = 0;
    squash.v += force;
    wake();
  }

  new ResizeObserver(() => {
    paint(); // the outline must never lag behind the bar itself
    wake();
  }).observe(bar);

  return {
    highlight(next) {
      if (next === link) return;
      const from = inBar(link);
      link = next;
      if (!from && inBar(next)) {
        left.x = right.x = tail.x = next.offsetLeft + next.offsetWidth / 2; // grow from its middle
      }
      wake();
    },
    // a link was chosen
    pick(next) {
      clearTimeout(landing);
      if (inBar(next)) {
        landing = setTimeout(() => {
          splash(list.offsetLeft + next.offsetLeft + next.offsetWidth / 2, 42);
        }, LANDS_MS);
        return;
      }
      const [title, note] = message.querySelectorAll('b, span');
      title.textContent = next.textContent;
      note.textContent = next.dataset.note;
      melt.to = 1;
      splash(bar.offsetWidth / 2, 22);
      clearTimeout(closing);
      closing = setTimeout(() => {
        melt.to = 0;
        splash(bar.offsetWidth / 2, 0);
      }, CAPSULE_MS);
    },
  };
}
