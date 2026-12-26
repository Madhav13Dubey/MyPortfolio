// The ID badge at the end of the About film: a card on a strap that can be grabbed, thrown and turned
// over. The strap is a chain of points (Verlet) drawn on a canvas; the card is HTML turned in 3D.
import { countUp } from './count-up.js';

const LINKS = 13;
const [WIDTH, HEIGHT] = [290, 424]; // of the card, before scaling
const RING = 20; // from the end of the strap to the card
const GRAVITY = 3400;
const STRAP_TEXT = 'TRUVIS.AI';

const limit = (v, most) => Math.max(-most, Math.min(most, v));

export function createBadge(stage) {
  const root = stage.querySelector('.badge-room');
  const canvas = stage.querySelector('.badge-strap');
  const card = stage.querySelector('.badge');
  const front = card.querySelector('.badge-front');
  const note = front.querySelector('.badge-note');
  const qualities = [...front.querySelectorAll('.badge-qualities li')];
  const descriptions = [...stage.querySelectorAll('#aboutQualities .fact-more')];
  const flip = stage.querySelector('#badgeFlip');
  const pen = canvas.getContext('2d');

  let strap = []; // LINKS + 1 points, from the ceiling down
  let foot = null; // the bottom of the card
  let place = null; // { x, top, scale }: where it hangs at rest
  let link = 0; // length of one
  let [turn, turnSpeed] = [0, 0];
  let backwards = false;
  let grab = null;
  let hover = { x: 0, y: 0 };
  let opened = null;
  let time = 0;

  const point = (x, y) => ({ x, y, oldX: x, oldY: y });

  /** Finds its place for this screen size and hangs still there. */
  function hang() {
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * density;
    canvas.height = h * density;
    pen.setTransform(density, 0, 0, density, 0, 0);
    const upright = w <= 860 && h > w;
    const scale = upright ? Math.min(0.9, (h - 350) / 470) : Math.min(1.1, (h - 150) / 440);
    place = {
      scale,
      x: upright ? w / 2 : w - Math.max(w * 0.2, 190),
      top: upright ? 96 : Math.max(84, h / 2 - 205 * scale),
    };
    link = (place.top - RING * scale + 8) / LINKS;
    strap = Array.from({ length: LINKS + 1 }, (_, i) => point(place.x, i * link - 8));
    foot = point(place.x, strap[LINKS].y + (HEIGHT - RING) * scale);
    turn = turnSpeed = 0;
    grab = null;
  }

  /** Lets it go with a nudge, front side first. */
  function drop() {
    hang();
    setSide(false);
    foot.oldX -= 1.6;
    turnSpeed = 1.6;
  }

  function setSide(back) {
    backwards = back;
    flip.textContent = back ? 'Turn it back' : 'Turn it over';
  }
  function turnOver() {
    setSide(!backwards);
    turnSpeed += backwards ? 5 : -5;
    if (backwards) countUp(card.querySelector('.badge-back'));
  }
  function open(quality) {
    opened = quality === opened ? null : quality;
    qualities.forEach((q) => q.classList.toggle('now', q === opened));
    front.classList.toggle('open', Boolean(opened));
    if (!opened) return;
    note.textContent = descriptions[qualities.indexOf(opened)].textContent.trim();
    turnSpeed += 1.2;
  }
  flip.addEventListener('click', turnOver);

  /* ---------- grabbing ---------- */
  const at = (e) => {
    const box = stage.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  card.addEventListener('pointerdown', (e) => {
    const { x, y } = at(e);
    const down = (y - strap[LINKS].y) / ((HEIGHT - RING) * place.scale);
    const quality = backwards ? null : e.target.closest('.badge-qualities li');
    grab = { x, y, fromX: x, fromY: y, down: Math.max(0, Math.min(1, down)), far: 0, quality };
    hover = { x: 0, y: 0 };
    card.setPointerCapture(e.pointerId);
    card.classList.add('held');
  });
  card.addEventListener('pointermove', (e) => {
    const { x, y } = at(e);
    if (grab) {
      Object.assign(grab, { x, y });
      grab.far = Math.max(grab.far, Math.hypot(x - grab.fromX, y - grab.fromY));
    } else if (e.pointerType === 'mouse') {
      const { x: endX, y: endY } = strap[LINKS];
      const { scale } = place;
      hover = {
        x: limit((x - endX) / ((WIDTH / 2) * scale), 1),
        y: limit((endY + (RING + HEIGHT / 2) * scale - y) / ((HEIGHT / 2) * scale), 1),
      };
      card.style.setProperty('--light-x', `${50 + hover.x * 50}%`);
      card.style.setProperty('--light-y', `${50 - hover.y * 50}%`);
    }
  });
  card.addEventListener('pointerleave', () => (hover = { x: 0, y: 0 }));
  card.addEventListener('pointerup', () => {
    if (grab && grab.far < 6) {
      if (grab.quality) open(grab.quality);
      else turnOver();
    }
    letGo();
  });
  card.addEventListener('pointercancel', letGo);
  function letGo() {
    grab = null;
    card.classList.remove('held');
  }

  /* ---------- physics ---------- */
  function pullTogether(a, b, length, giveA, giveB, slack) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const far = Math.hypot(dx, dy) || 1;
    if (slack && far < length) return; // a strap can hang loose
    const fix = (far - length) / far / (giveA + giveB);
    a.x += dx * fix * giveA;
    a.y += dy * fix * giveA;
    b.x -= dx * fix * giveB;
    b.y -= dy * fix * giveB;
  }
  function move(dt) {
    const end = strap[LINKS];
    const steps = 8;
    const h = dt / steps;
    for (let step = 0; step < steps; step++) {
      for (const p of [...strap.slice(1), foot]) {
        const keep = 1 - 1.05 * h;
        const [vx, vy] = [(p.x - p.oldX) * keep, (p.y - p.oldY) * keep];
        [p.oldX, p.oldY] = [p.x, p.y];
        p.x += vx;
        p.y += vy + GRAVITY * h * h;
      }
      if (grab) {
        const dx = (grab.x - end.x - (foot.x - end.x) * grab.down) * 0.35;
        const dy = (grab.y - end.y - (foot.y - end.y) * grab.down) * 0.35;
        for (const p of [end, foot]) {
          p.x += dx;
          p.y += dy;
        }
      }
      for (let round = 0; round < 10; round++) {
        for (let i = 0; i < LINKS; i++)
          pullTogether(
            strap[i],
            strap[i + 1],
            link,
            i ? 0.5 : 0,
            i === LINKS - 1 ? 0.25 : 0.5,
            true,
          );
        pullTogether(end, foot, (HEIGHT - RING) * place.scale, 0.35, 0.65);
        [strap[0].x, strap[0].y] = [place.x, -8];
      }
    }
    // it turns towards its side, with the swing, the hand and the cursor
    const to =
      (backwards ? Math.PI : 0) +
      limit(((end.x - end.oldX) / h) * 0.0009, 0.9) +
      (grab ? (grab.x - end.x) * 0.0012 : 0) +
      Math.sin(time * 0.9) * 0.1 +
      hover.x * 0.42;
    turnSpeed += ((to - turn) * 46 - turnSpeed * 5.2) * dt;
    turn += turnSpeed * dt;
  }

  /* ---------- drawing ---------- */
  const twist = (i) => Math.cos((turn * i) / LINKS); // the strap twists with the card, bit by bit
  function side(i) {
    const [a, b] = [strap[Math.max(0, i - 1)], strap[Math.min(LINKS, i + 1)]];
    const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const half = 15 * place.scale * twist(i);
    return [((a.y - b.y) / far) * half, ((b.x - a.x) / far) * half];
  }
  function drawStrap() {
    pen.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
    for (let i = 0; i < LINKS; i++) {
      const [a, b, m, n] = [strap[i], strap[i + 1], side(i), side(i + 1)];
      const shade = 0.55 + 0.45 * Math.abs(twist(i));
      pen.fillStyle = pen.strokeStyle = `rgb(${[192, 73, 42].map((v) => Math.round(v * shade))})`;
      pen.lineWidth = 1.2;
      pen.beginPath();
      pen.moveTo(a.x + m[0], a.y + m[1]);
      pen.lineTo(b.x + n[0], b.y + n[1]);
      pen.lineTo(b.x - n[0], b.y - n[1]);
      pen.lineTo(a.x - m[0], a.y - m[1]);
      pen.closePath();
      pen.stroke();
      pen.fill();
      pen.strokeStyle = '#ffffff55'; // two seams
      for (const s of [-0.7, 0.7]) {
        pen.beginPath();
        pen.moveTo(a.x + m[0] * s, a.y + m[1] * s);
        pen.lineTo(b.x + n[0] * s, b.y + n[1] * s);
        pen.stroke();
      }
    }
  }
  function drawText() {
    const { scale } = place;
    pen.fillStyle = '#fff6ea';
    pen.font = `700 ${10.5 * scale}px Inter, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    [...STRAP_TEXT].reverse().forEach((char, n) => {
      const up = (16 + n * 9.4) * scale; // the last letter sits just above the clip
      const i = LINKS - Math.floor(up / link);
      if (i < 1 || twist(i) < 0.25) return; // past the ceiling, or on the back
      const [a, b] = [strap[i], strap[i - 1]];
      const part = (up % link) / link;
      pen.save();
      pen.translate(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
      pen.rotate(Math.atan2(a.y - b.y, a.x - b.x));
      pen.scale(1, twist(i));
      pen.fillText(char, 0, 0);
      pen.restore();
    });
  }
  function drawClip(lean) {
    const end = strap[LINKS];
    const half = Math.max(5, Math.abs(Math.cos(turn)) * 17);
    pen.save();
    pen.translate(end.x, end.y);
    pen.rotate(lean);
    pen.scale(place.scale, place.scale);
    pen.fillStyle = '#8f897c';
    pen.strokeStyle = '#4b473f';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.roundRect(-half, -9, half * 2, 18, 4);
    pen.fill();
    pen.stroke();
    pen.strokeStyle = '#b8b1a2';
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(0, 8);
    pen.lineTo(0, 24);
    pen.stroke();
    pen.beginPath();
    pen.ellipse(0, 32, Math.max(3, half * 0.62), 11, 0, 0, Math.PI * 2);
    pen.stroke();
    pen.restore();
  }
  function placeCard(lean) {
    const end = strap[LINKS];
    const { scale } = place;
    const x = end.x - Math.sin(lean) * RING * scale - WIDTH / 2;
    const y = end.y + Math.cos(lean) * RING * scale;
    const tip = limit((foot.oldY - foot.y) * 0.01, 0.3) + hover.y * 0.24;
    root.style.perspectiveOrigin = `${end.x}px ${end.y + 210 * scale}px`;
    card.style.transform =
      `translate(${x}px, ${y}px) rotate(${lean}rad) rotateX(${tip}rad) ` +
      `rotateY(${turn}rad) scale(${scale})`;
    // the foil answers the way it is held
    const shine = Math.sin(turn) * 60 + lean * 70;
    const strength = 0.2 + Math.abs(Math.sin(turn)) * 0.8 + Math.abs(turnSpeed) * 0.1;
    card.style.setProperty('--shine', shine.toFixed(1));
    card.style.setProperty('--shine-turn', `${(shine * 2.6 + time * 9).toFixed(1)}deg`);
    card.style.setProperty('--shine-strength', Math.min(0.8, strength).toFixed(2));
  }

  hang();
  return {
    hang,
    drop,
    /** The middle of the card at rest and its height, in px: the points gather exactly there. */
    rest: () => ({
      x: place.x,
      y: place.top + (HEIGHT / 2) * place.scale,
      height: HEIGHT * place.scale,
    }),
    update(dt) {
      time += dt;
      move(dt);
      const end = strap[LINKS];
      const lean = Math.atan2(end.x - foot.x, foot.y - end.y);
      drawStrap();
      drawText();
      drawClip(lean);
      placeCard(lean);
    },
  };
}
