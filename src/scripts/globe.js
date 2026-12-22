// The globe beside the contact card: where the visitor is, where Madhav is, and the route between
// them, which fills in with the card and is flown by a paper plane once the message is sent.
// The visitor's place is a guess from the time zone of their device, and they can pretend to be
// anywhere. Nothing is looked up or sent.
import { LAND } from './land.js';

const RADIUS = 0.4; // of the canvas width; the rest is room for the route
const EARTH_KM = 6371;

const HOME = 'Asia/Kolkata';
const INDIA = [23, 78];
const DELHI = [28.6, 77.2]; // stands in for "somewhere else in India"
const RAD = Math.PI / 180;

// places to pretend to be in: [name, latitude, longitude]
const PLACES = {
  'Asia/Kolkata': ['India', ...DELHI],
  'Europe/London': ['London', 51.5, 0],
  'Europe/Berlin': ['Berlin', 52.5, 13.4],
  'America/New_York': ['New York', 40.7, -74],
  'America/Los_Angeles': ['California', 36, -120],
  'America/Sao_Paulo': ['São Paulo', -23.5, -46.6],
  'Africa/Nairobi': ['Nairobi', -1.3, 36.8],
  'Asia/Dubai': ['Dubai', 25, 55],
  'Asia/Singapore': ['Singapore', 1.3, 103.8],
  'Asia/Tokyo': ['Tokyo', 35.7, 139.7],
  'Australia/Sydney': ['Sydney', -33.9, 151],
};
// each stamp gives the route its colour: [light theme, dark theme]
const ROUTES = {
  job: ['#2f5d50', '#7fc0a9'],
  project: ['#8a6400', '#f6d860'],
  question: ['#25597f', '#b8d3e3'],
  hi: ['#c0492a', '#ee8a66'],
};
const LATITUDES = { Europe: 49, America: 35, Asia: 28, Africa: 4, Australia: -28, Pacific: -14 };

const clockIn = (zone, now) => Date.parse(now.toLocaleString('en-US', { timeZone: zone }));

// minutes the visitor's clock is ahead of (or, if negative, behind) the one in India
export const minutesFromHome = (zone, now = new Date()) =>
  Math.round((clockIn(zone, now) - clockIn(HOME, now)) / 6e4);

export function placeOf(zone, now = new Date()) {
  if (PLACES[zone]) {
    const [name, lat, lon] = PLACES[zone];
    return { name, lat, lon };
  }
  const [area, ...rest] = zone.split('/');
  const name = rest.length ? rest.at(-1).replaceAll('_', ' ') : ''; // "UTC" is not a place
  const lon = ((clockIn(zone, now) - clockIn('UTC', now)) / 36e5) * 15;
  return { name, lat: LATITUDES[area] ?? 20, lon };
}

export function clockGap(minutes) {
  if (!minutes) return 'We share the same clock.';
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const gap = [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
  return `You’re ${gap} ${minutes < 0 ? 'behind' : 'ahead of'} me.`;
}

const vector = (lat, lon) => [
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lonLat = (v) => [Math.atan2(v[0], v[2]), Math.asin(v[1] / Math.hypot(...v))];
const between = (min, x, max) => Math.min(max, Math.max(min, x));
const shortestTurn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// where the sun is overhead (day of the year gives the latitude, the UTC hour the longitude)
export function sunOver(date) {
  const day = (date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
  return [-23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10)), -15 * (hour - 12)];
}

// one vector per land dot, thinned toward the poles so they look evenly spaced
function landDots() {
  const bits = atob(LAND);
  const dots = [];
  let i = 0;
  for (let lat = 89; lat > -60; lat -= 2) {
    const every = 1 / Math.max(0.08, Math.cos(lat * RAD));
    let next = 0;
    for (let column = 0; column < 180; column++, i++) {
      if (column < next - 0.5) continue;
      next += every;
      if ((bits.charCodeAt(i >> 3) >> (i & 7)) & 1) dots.push(vector(lat, column * 2 - 179));
    }
  }
  return dots;
}

// points along the way, t from 0 to 1: the shortest path, or once around the planet for neighbours
function plan(from, to) {
  const angle = Math.acos(between(-1, dot(from, to), 1));
  const lap = angle < 0.12;
  const flat = Math.hypot(from[2], from[0]);
  const east = [from[2] / flat, 0, -from[0] / flat];
  const lift = lap ? 0.2 : 0.08 + angle * 0.11;
  const at = (t) => {
    const ground = from.map((x, i) => {
      if (!lap)
        return (x * Math.sin((1 - t) * angle) + to[i] * Math.sin(t * angle)) / Math.sin(angle);
      const turn = t * 2 * Math.PI;
      return x * Math.cos(turn) + east[i] * Math.sin(turn) + (to[i] - x) * Math.max(0, t * 10 - 9);
    });
    const height = 1 + lift * Math.sin(Math.PI * t);
    return ground.map((x) => x * height);
  };
  return { at, lap, km: Math.round((angle * EARTH_KM) / 100) * 100 };
}

export function initGlobe(box, timeLine) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = box.querySelector('canvas');
  const c = canvas.getContext('2d');
  const [yourTag, myTag] = box.querySelectorAll('.globe-tag');
  const picker = document.getElementById('place');
  const distance = document.getElementById('distance');
  const dots = landDots();
  const end = vector(...INDIA);

  let zone;
  let you;
  let start;
  let trip;
  let base; // where the camera wants to look: [longitude, latitude]
  let look = null; // where it is looking now
  let drag = [0, 0];
  let filled = 0; // how much of the route is solid
  let goal = 0;
  let plane = -1; // 0 to 1 while flying
  let landedAt = -1;
  let size = 0;
  let colours = ROUTES.job;

  const tick = () => {
    const time = new Date().toLocaleTimeString('en-US', {
      timeZone: HOME,
      hour: 'numeric',
      minute: '2-digit',
    });
    const strong = document.createElement('b');
    strong.textContent = time;
    const gap = clockGap(minutesFromHome(zone));
    timeLine.replaceChildren('It’s ', strong, ` for me in India. ${gap}`);
    myTag.textContent = `Madhav, ${time}`;
  };

  function setPlace(next) {
    zone = next;
    you = placeOf(zone);
    start = vector(you.lat, you.lon);
    trip = plan(start, end);
    base = lonLat(trip.lap ? end : start.map((x, i) => x + end[i]));
    base[1] = between(-0.4, base[1] * 0.8, 0.55);
    if (look)
      base[0] = look[0] + shortestTurn(base[0] - look[0]); // turn the short way round
    else look = [base[0] - 1.6, base[1]]; // swings into place on arrival
    drag = [0, 0];
    filled = 0;
    landedAt = -1;
    yourTag.textContent = you.name && !trip.lap ? `You, in ${you.name}` : 'You';
    distance.textContent = trip.lap
      ? 'Next door, so it takes the long way round.'
      : `${trip.km.toLocaleString('en-US')} km to fly.`;
    tick();
  }

  let guess = Intl.DateTimeFormat().resolvedOptions().timeZone || HOME;
  if (guess === 'Asia/Calcutta') guess = HOME;
  picker.replaceChildren(
    ...[...new Set([guess, ...Object.keys(PLACES)])].map(
      (name) => new Option(placeOf(name).name || 'My place', name),
    ),
  );
  setPlace(guess);
  setInterval(tick, 20000);

  const project = (v) => {
    const [cl, sl] = [Math.cos(look[0]), Math.sin(look[0])];
    const [ct, st] = [Math.cos(look[1]), Math.sin(look[1])];
    const depth = v[0] * sl + v[2] * cl;
    const r = size * RADIUS;
    return [
      size / 2 + (v[0] * cl - v[2] * sl) * r,
      size / 2 - (v[1] * ct - depth * st) * r,
      v[1] * st + depth * ct, // toward the viewer
    ];
  };
  const inSight = ([x, y, z]) => z > 0 || Math.hypot(x - size / 2, y - size / 2) > size * RADIUS;

  /* ---------- drawing ---------- */
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const tint = () => colours[Number(isDark())];
  const circle = (x, y, r) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
  };
  function drawRoute(part, solid) {
    const steps = trip.lap ? 160 : 90;
    c.strokeStyle = solid ? tint() : isDark() ? '#f4efe577' : '#1b1a1777';
    c.lineWidth = solid ? 3.5 : 1.5;
    c.setLineDash(solid ? [] : [2, 7]);
    c.beginPath();
    let drawing = false;
    for (let i = 0; i <= steps * part; i++) {
      const p = project(trip.at(i / steps));
      const seen = inSight(p);
      if (seen && drawing) c.lineTo(p[0], p[1]);
      else if (seen) c.moveTo(p[0], p[1]);
      drawing = seen;
    }
    c.stroke();
    c.setLineDash([]);
  }
  function drawPin(point, colour, tag, dy, hide) {
    const [x, y, z] = project(point);
    if (z > 0) {
      c.fillStyle = colour;
      c.strokeStyle = '#1b1a17';
      c.lineWidth = 1.5;
      circle(x, y, 7);
      c.fill();
      c.stroke();
    }
    const left = between(0, x - tag.offsetWidth / 2, size - tag.offsetWidth);
    tag.style.transform = `translate(${left}px, ${y + dy}px)`;
    tag.style.opacity = z > 0.05 && !hide ? 1 : 0;
  }
  function drawRings(now) {
    const [x, y] = project(end);
    for (const delay of [0, 0.35, 0.7]) {
      const k = ((now - landedAt) / 1000 - delay) / 1.3;
      if (k <= 0 || k >= 1) continue;
      c.globalAlpha = 1 - k;
      c.strokeStyle = tint();
      c.lineWidth = 3;
      circle(x, y, 8 + k * 60);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function drawPlane() {
    const here = project(trip.at(plane));
    if (!inSight(here)) return;
    const next = project(trip.at(Math.min(1, plane + 0.012)));
    const last = project(trip.at(Math.max(0, plane - 0.012)));
    c.save();
    c.translate(here[0], here[1]);
    c.rotate(Math.atan2(next[1] - last[1], next[0] - last[0]));
    c.scale(size / 480, size / 480);
    c.lineJoin = 'round';
    c.strokeStyle = '#1b1a17';
    c.lineWidth = 2;
    c.fillStyle = '#fffdf6';
    c.beginPath();
    c.moveTo(24, 0);
    c.lineTo(-20, -17);
    c.lineTo(-11, 0);
    c.lineTo(-20, 17);
    c.closePath();
    c.fill();
    c.moveTo(24, 0);
    c.lineTo(-11, 0);
    c.stroke();
    c.restore();
  }

  function drawBall() {
    const dark = isDark();
    const sun = vector(...sunOver(new Date()));
    const [middle, r] = [size / 2, size * RADIUS];
    c.fillStyle = dark ? '#ee8a66' : '#1b1a17'; // the site's flat shadow
    circle(middle + 10, middle + 10, r);
    c.fill();
    c.fillStyle = dark ? '#1d2b33' : '#cfe0e6';
    c.strokeStyle = dark ? '#f4efe5' : '#1b1a17';
    c.lineWidth = 1.2;
    circle(middle, middle, r);
    c.fill();
    c.stroke();
    // land is bright where the sun is up and dim where it is night
    for (const day of [false, true]) {
      const [light, darker] = day ? ['#2f5d50', '#f6d860'] : ['#7fa597', '#86a3b2'];
      c.fillStyle = dark ? darker : light;
      c.beginPath();
      for (const v of dots) {
        const [x, y, z] = project(v);
        if (z < 0.02 || dot(v, sun) > -0.05 !== day) continue;
        const width = (r / 210) * (0.55 + 1.15 * z);
        c.moveTo(x + width, y);
        c.arc(x, y, width, 0, 7);
      }
      c.fill();
    }
  }
  function draw(now) {
    c.clearRect(0, 0, size, size);
    drawBall();
    c.lineCap = 'round';
    drawRoute(1, false);
    drawRoute(filled, true);
    if (landedAt >= 0) drawRings(now);
    drawPin(start, '#f6d860', yourTag, trip.lap ? 12 : -40, plane >= 0);
    drawPin(end, '#c0492a', myTag, trip.lap ? -42 : 14);
    if (plane >= 0) drawPlane();
  }
  // reduced motion: no loop, just the finished picture whenever something changes
  function settle() {
    [look[0], look[1]] = base;
    filled = goal;
    draw(performance.now());
  }
  new ResizeObserver(() => {
    size = box.clientWidth;
    const sharp = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    c.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (still) settle();
    else draw(performance.now());
  }).observe(box);

  /* ---------- it turns only while it is on screen ---------- */
  let frame = 0;
  function loop(now) {
    if (plane < 0) {
      filled += (goal - filled) * 0.07;
      const sway = Math.sin(now / 5200) * 0.28;
      look[0] += (base[0] + sway + drag[0] - look[0]) * 0.05;
      look[1] += (base[1] + drag[1] - look[1]) * 0.06;
    }
    draw(now);
    frame = requestAnimationFrame(loop);
  }
  if (!still) {
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) frame = requestAnimationFrame(loop);
    }).observe(box);
  }

  picker.addEventListener('change', () => {
    setPlace(picker.value);
    if (still) settle();
  });

  let held = null;
  box.addEventListener('pointerdown', (e) => {
    held = [e.clientX, e.clientY, ...drag];
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', (e) => {
    if (!held) return;
    const r = size * RADIUS;
    drag = [
      held[2] - (e.clientX - held[0]) / r,
      between(-0.9, held[3] + (e.clientY - held[1]) / r, 0.9),
    ];
    if (still) {
      [look[0], look[1]] = [base[0] + drag[0], base[1] + drag[1]];
      draw(performance.now());
    }
  });
  const release = () => (held = null);
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);

  return {
    // what to say once the plane has landed
    story: () =>
      trip.lap || !you.name
        ? 'Your message went all the way around the world to reach me.'
        : `Your message just flew from ${you.name} to me in India.`,
    tint(topic) {
      colours = ROUTES[topic];
      if (still) settle();
    },
    fill(part) {
      goal = part;
      if (still) settle();
    },
    async fly() {
      goal = 1;
      if (still) return settle();
      picker.disabled = true;
      const drawn = filled;
      const flight = trip.lap ? 4600 : 3000;
      const began = performance.now();
      await new Promise((done) => {
        requestAnimationFrame(function step(now) {
          const k = between(0, (now - began) / flight, 1);
          plane = k * k * (3 - 2 * k);
          filled = Math.max(drawn, plane);
          const [lon, lat] = lonLat(trip.at(plane));
          look[0] += shortestTurn(lon - look[0]) * 0.09;
          look[1] += (between(-0.5, lat * 0.7, 0.6) - look[1]) * 0.09;
          if (k < 1) requestAnimationFrame(step);
          else done();
        });
      });
      picker.disabled = false;
      plane = -1;
      drag = [0, 0];
      landedAt = performance.now();
      const [lon, lat] = lonLat(end);
      base = [look[0] + shortestTurn(lon - look[0]), lat * 0.8];
    },
  };
}
