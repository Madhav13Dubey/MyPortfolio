// The resume as a sheet of paper on a canvas over the page: it prints out of a button with a curl,
// gets a stamp, folds into a real paper dart (corners in, in again, wings out) and flies off to the
// top right, where browsers show downloads. Loaded only when a visitor goes for the resume.
import pageUrl from '../assets/images/profile/resume-page.webp';

const PAPER = '#fffdf7';
const INK = '#1b1a17';
const CLAY = '#ee8a66';
const STAMP = '#c0492a';
const DROPS = ['#f6d860', CLAY, '#7fc0a9', '#b8d3e3', '#f6d860', STAMP, '#7fc0a9', CLAY, '#b8d3e3'];
const GAP = 7; // the menu button sits inside a bar, so its page starts a little lower

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2);
const rad = (deg) => (deg * Math.PI) / 180;
const run = (ms, draw) =>
  new Promise((done) => {
    const from = performance.now();
    requestAnimationFrame(function step(now) {
      const q = clamp((now - from) / ms);
      draw(q, now);
      if (q < 1) requestAnimationFrame(step);
      else done();
    });
  });

/* ---------- the sheet: 1 wide, TALL high, described by its right half; y runs down from the nose ---------- */
const TALL = 1.294;
const HALF = 0.5;
const KEEL = 0.15;
const CUT = HALF * Math.tan(rad(22.5)); // the second crease also runs through the folded corner
const INNER_CORNER = [
  [0, 0],
  [HALF, 0],
  [HALF, CUT],
];
const OUTER_CORNER = [
  [0, 0],
  [HALF, CUT],
  [HALF, HALF],
];
const SIDE = [
  [0, 0],
  [HALF, HALF],
  [HALF, HALF / Math.tan(rad(22.5))],
];
const MIDDLE = [
  [0, 0],
  [KEEL, TALL],
  [0, TALL],
];
const WING = [
  [0, 0],
  [HALF, HALF / Math.tan(rad(22.5))],
  [HALF, TALL],
  [KEEL, TALL],
];

// turns a point about a crease through the nose, `deg` off the middle line
function fold([x, y, z], deg, angle) {
  const ax = Math.sin(rad(deg));
  const ay = Math.cos(rad(deg));
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const along = (ax * x + ay * y) * (1 - c);
  return [
    x * c - ay * z * s + ax * along,
    y * c + ax * z * s + ay * along,
    z * c + (ay * x - ax * y) * s,
  ];
}
function spin(v, i, j, angle) {
  const out = [...v];
  out[i] = v[i] * Math.cos(angle) - v[j] * Math.sin(angle);
  out[j] = v[i] * Math.sin(angle) + v[j] * Math.cos(angle);
  return out;
}

/** The faces of the sheet, back to front. first, second and wings run from 0 to 1. */
function facesOf({ first, second, wings }) {
  const corner = first * Math.PI;
  const side = second * Math.PI;
  const open = wings * 1.25;
  const swing = Math.atan(KEEL / TALL) - Math.atan((KEEL * Math.cos(open)) / TALL);
  const printed = wings === 0; // once folded, only the blank back shows
  const layers = [
    // the keel sinks behind the wings
    [
      MIDDLE,
      ([x, y]) => {
        const reach = (KEEL * y) / TALL;
        return [x * Math.cos(open), y, -(reach - x) * Math.sin(open)];
      },
    ],
    [WING, (v) => spin(v, 0, 1, swing)],
  ];
  if (printed) {
    const flaps = [
      [INNER_CORNER, (v) => fold(v, 45, corner)],
      [OUTER_CORNER, (v) => fold(fold(v, 45, corner), 22.5, side)],
    ];
    const sideFlap = [SIDE, (v) => fold(v, 22.5, side)];
    layers.push(...(second > 0.5 ? [...flaps, sideFlap] : [sideFlap, ...flaps]));
  }
  return layers.flatMap(([shape, move]) =>
    [1, -1].map((mirror) => ({
      mirror,
      printed,
      on: shape.map(([x, y]) => [x * mirror, y]), // where it is on the picture
      at: shape.map(([x, y]) => {
        const [a, b, c] = move([x, y, 0]);
        return [a * mirror, b, c];
      }),
    })),
  );
}

/* ---------- drawing ---------- */
function createSheet(img) {
  const canvas = document.createElement('canvas');
  canvas.className = 'paper';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const g = canvas.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio);
  const { naturalWidth: iw, naturalHeight: ih } = img;
  const trace = (points, close = true) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  };

  function clear() {
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.lineJoin = 'round';
    g.clearRect(0, 0, innerWidth, innerHeight);
  }

  // the part that is out of the button, bent towards the reader; it straightens as it finishes
  function print({ cx, y, w, h, up }, p, t) {
    const rows = 44;
    const out = p * h;
    const step = out / rows;
    if (out < 1) return;
    const sway = 0.13 * Math.sin(t / 230) * Math.min(1, (1 - p) * 5);
    const curl = 1.15 * Math.sqrt(1 - p) + sway;
    let down = 0;
    let near = 0;
    const left = [];
    const right = [];
    const row = () => {
      const scale = 700 / (700 - near);
      return [(w * scale) / 2, y + (up ? -1 : 1) * down * scale];
    };
    for (let i = 0; i <= rows; i++) {
      const [half, y0] = row();
      left.push([cx - half, y0]);
      right.unshift([cx + half, y0]);
      if (i === rows) break;
      const d = i * step;
      const angle = curl * (d / h) * 1.5;
      down += Math.cos(angle) * step;
      near += Math.sin(angle) * step;
      const y1 = row()[1];
      const from = up ? Math.max(0, out - d - step) : h - out + d; // the top leads when it prints up
      const box = [cx - half, Math.min(y0, y1), half * 2];
      g.drawImage(img, 0, (from / h) * ih, iw, (step / h) * ih, ...box, Math.abs(y1 - y0) + 0.7);
      g.fillStyle = `rgba(27, 26, 23, ${clamp(Math.sin(angle) * 0.34, 0, 0.4)})`;
      g.fillRect(...box, Math.abs(y1 - y0) + 0.2);
    }
    trace([...left, ...right], false);
    g.strokeStyle = INK;
    g.lineWidth = 1.4;
    g.stroke();
    if (p === 1) return;
    const head = cx + Math.sin(t / 95) * (w / 2 - 14); // the print head runs along the slot
    g.fillStyle = CLAY;
    g.lineWidth = 1.2;
    g.fillRect(head - 13, y - (up ? 7 : 0), 26, 7);
    g.strokeRect(head - 13, y - (up ? 7 : 0), 26, 7);
  }

  function stamp({ cx, y, w, h, up }, k) {
    const scale = lerp(2.8, 1, k) * (w / 200);
    g.save();
    g.translate(cx + w * 0.17, y + h * (up ? -0.28 : 0.72));
    g.rotate(-0.21);
    g.scale(scale, scale);
    g.globalAlpha = k;
    g.fillStyle = PAPER;
    g.strokeStyle = STAMP;
    g.lineWidth = 4;
    g.fillRect(-46, -20, 92, 40);
    g.strokeRect(-46, -20, 92, 40);
    g.fillStyle = STAMP;
    g.font = '700 25px Poppins, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('100%', 0, 1.5);
    g.restore();
  }

  // colour drops that jump off the button
  function drops({ left, top, width, height }, q) {
    const reach = 1 - (1 - q) ** 3;
    DROPS.forEach((colour, i) => {
      const a = (i / DROPS.length) * Math.PI * 2 + 0.3;
      const x = left + width / 2 + Math.cos(a) * (width / 2 + reach * 26);
      const y = top + height / 2 + Math.sin(a) * (height / 2 + reach * 34);
      g.globalAlpha = 1 - q * q;
      g.fillStyle = colour;
      g.beginPath();
      g.arc(x, y, 5 - q * 3, 0, 7);
      g.fill();
    });
    g.globalAlpha = 1;
  }

  // puts a flat piece of the picture on a piece of the screen, one triangle at a time
  function wrap(at, on) {
    for (let i = 1; i < at.length - 1; i++) {
      const [[x0, y0], [x1, y1], [x2, y2]] = [at[0], at[i], at[i + 1]];
      const [[u0, v0], [u1, v1], [u2, v2]] = [on[0], on[i], on[i + 1]].map(([x, y]) => [
        (x + HALF) * iw,
        (y / TALL) * ih,
      ]);
      const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
      const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det;
      const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / det;
      const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / det;
      const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / det;
      g.save();
      trace([at[0], at[i], at[i + 1]]);
      g.clip();
      g.transform(a, b, c, d, x0 - a * u0 - c * v0, y0 - b * u0 - d * v0);
      g.drawImage(img, 0, 0);
      g.restore();
    }
  }

  function dart(folds, { x, y, size, head = 0, roll = 0, pitch = 0 }) {
    for (const { mirror, printed, on, at } of facesOf(folds)) {
      const solid = at.map(([a, b, c]) =>
        spin(spin([a, b - TALL / 2, c], 0, 2, roll), 1, 2, pitch),
      );
      const flat = solid.map(([a, b, c]) => {
        const scale = (size * 3) / (3 - c);
        const [sx, sy] = spin([a * scale, b * scale], 0, 1, head);
        return [x + sx, y + sy];
      });
      // which way it faces decides picture or blank back, and how much light it gets
      const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = solid;
      const normal = [
        (by - ay) * (cz - az) - (bz - az) * (cy - ay),
        (bz - az) * (cx - ax) - (bx - ax) * (cz - az),
        (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
      ].map((n, _, all) => n / (Math.hypot(...all) || 1));
      const front = normal[2] * mirror > 0;
      const lean = normal[0] * Math.sign(normal[2] || 1);
      const shade =
        0.42 * (1 - Math.abs(normal[2])) + 0.22 * lean + (mirror > 0 && !printed) * 0.07;
      trace(flat);
      g.fillStyle = PAPER;
      g.fill();
      if (printed && front) wrap(flat, on);
      trace(flat);
      g.fillStyle = `rgba(150, 62, 34, ${clamp(shade, 0, 0.5)})`;
      g.fill();
      g.globalAlpha = printed ? 0.5 : 0.9;
      g.strokeStyle = INK;
      g.lineWidth = 1.1;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  return { canvas, g, clear, print, stamp, drops, dart };
}

/* ---------- the flight: one loop, then out at the top right ---------- */
function flightPath(x, y) {
  const r = Math.min(78, innerWidth * 0.15);
  const lx = clamp(x + (innerWidth - x) * 0.4, r + 60, innerWidth - r - 24);
  const ly = clamp(y - 70, 2 * r + 70, Math.max(2 * r + 70, innerHeight - 120));
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    `M${x},${y}C${x},${y - 170} ${lx - 190},${ly} ${lx},${ly}` +
      `a${r},${r} 0 1 0 0,${-2 * r}a${r},${r} 0 1 0 0,${2 * r}` +
      `C${lx + 150},${ly} ${innerWidth - 60},${ly - 40} ${innerWidth - 50},-90`,
  );
  const length = path.getTotalLength();
  return { length, at: (d) => path.getPointAtLength(clamp(d, 0, length)) };
}

/** Resolves to (btn, inMenu) => { print(p, t), fly(), remove() }. */
export async function loadPaper() {
  const img = new Image();
  img.src = pageUrl;
  await img.decode();
  return (btn, inMenu) => {
    const sheet = createSheet(img);
    const gap = inMenu ? GAP : 0;
    // the page hangs below the button, or stands on it when there is no room below
    const start = btn.getBoundingClientRect();
    const below = innerHeight - start.bottom - gap - 18;
    const up = below < 190 && start.top > below;
    const h = clamp(up ? start.top - 8 : below, 120, innerWidth < 600 ? 230 : 280);
    const w = h / TALL;
    const place = () => {
      const r = btn.getBoundingClientRect(); // read again: the visitor may scroll
      const cx = clamp(r.left + r.width / 2, w / 2 + 14, innerWidth - w / 2 - 14);
      return { cx, y: up ? r.top : r.bottom + gap, w, h, up };
    };

    return {
      print(p, t) {
        sheet.clear();
        sheet.print(place(), p, t);
        btn.style.translate = `0 ${Math.sin(t / 24) * 0.5 * Math.min(1, (1 - p) * 8)}px`;
      },
      async fly() {
        btn.style.translate = '';
        const thump = { translate: ['0 0', '0 0', '0 4px', '0 -1px', '0 0'] };
        btn.animate(thump, { duration: 480 });
        await run(720, (q) => {
          sheet.clear();
          sheet.print(place(), 1, 0);
          sheet.stamp(place(), clamp(q * 3.2) ** 2);
          sheet.drops(btn.getBoundingClientRect(), q);
        });

        const { cx: x, y: edge } = place();
        const y = edge + (up ? -h / 2 : h / 2);
        await run(1250, (q) => {
          const folds = {
            first: ease(clamp(q / 0.36)),
            second: ease(clamp((q - 0.33) / 0.33)),
            wings: ease(clamp((q - 0.7) / 0.3)),
          };
          sheet.clear();
          sheet.dart(folds, {
            x,
            y,
            size: w * lerp(1, 0.62, ease(q)),
            pitch: Math.sin(q * Math.PI) * -0.45,
            roll: Math.sin(q * Math.PI * 2) * 0.28,
          });
        });

        const { length, at } = flightPath(x, y);
        const accent = getComputedStyle(btn).getPropertyValue('--accent');
        const trail = [];
        const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
        await run(2000, (q, now) => {
          const back = q < 0.1 ? Math.sin((q / 0.1) * Math.PI) * 10 : 0; // leans back before it goes
          const t = q < 0.1 ? 0 : ease(((q - 0.1) / 0.9) * 0.62) / ease(0.62);
          const d = length * t;
          const here = at(d);
          const turn = angle(here, at(d + 26)) - angle(at(d - 26), here);
          const bank = Math.atan2(Math.sin(turn), Math.cos(turn)) * 1.5;
          while (trail.length * 13 < d - 34) trail.push([at(trail.length * 13), now]);
          sheet.clear();
          sheet.g.fillStyle = accent;
          trail.slice(3).forEach(([dot, born]) => {
            const age = clamp((now - born) / 900);
            sheet.g.globalAlpha = 1 - age;
            sheet.g.beginPath();
            sheet.g.arc(dot.x, dot.y, 2.6 - age * 1.3, 0, 7);
            sheet.g.fill();
          });
          sheet.g.globalAlpha = 1;
          sheet.dart(
            { first: 1, second: 1, wings: 1 },
            {
              x: here.x,
              y: here.y + back,
              size: w * lerp(0.62, 0.3, t),
              head: t > 0 && t < 1 ? angle(here, at(d + 2)) + Math.PI / 2 : 0,
              roll: clamp(bank, -0.95, 0.95) + Math.sin(q * 16) * 0.12,
              pitch: -0.25,
            },
          );
        });
      },
      remove() {
        btn.style.translate = '';
        sheet.canvas.remove();
      },
    };
  };
}
