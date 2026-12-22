// The globe beside the contact card. The visitor says where they are (country, then state), and
// choosing a place or a stamp draws the line from them to Madhav in Pune. Sending the card flies a
// paper plane along it. Short trips zoom in, so a neighbour's line is as clear as a far one.
// The first country is a guess from the device's time zone. Nothing is looked up or sent.
import worldUrl from '../assets/geo/world.json?url';

const PUNE = [18.52, 73.86];
const HOME_ZONE = 'Asia/Kolkata';
const RADIUS = 0.4; // of the canvas width; the rest is room for the line
const EARTH_KM = 6371;
const RAD = Math.PI / 180;
const [ROWS, COLUMNS, CELL, NORTH] = [288, 720, 0.5, 84]; // the land grid in world.json

// each stamp gives the line its colour: [light theme, dark theme]
const COLOURS = {
  idea: ['#2f5d50', '#7fc0a9'],
  project: ['#8a6400', '#f6d860'],
  question: ['#25597f', '#b8d3e3'],
  hi: ['#c0492a', '#ee8a66'],
};

/* ---------- time ---------- */
const clockIn = (zone, now) => Date.parse(now.toLocaleString('en-US', { timeZone: zone }));

// minutes a zone's clock is ahead of (or, if negative, behind) the one in India
export const minutesFromHome = (zone, now = new Date()) =>
  Math.round((clockIn(zone, now) - clockIn(HOME_ZONE, now)) / 6e4);

export function clockGap(minutes) {
  if (!minutes) return 'We share the same clock.';
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const gap = [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
  return `You’re ${gap} ${minutes < 0 ? 'behind' : 'ahead of'} me.`;
}

const modern = (zone) => (zone === 'Asia/Calcutta' ? HOME_ZONE : zone);
function zonesOf(iso) {
  const region = new Intl.Locale(`und-${iso}`);
  return (region.getTimeZones?.() ?? region.timeZones ?? []).map(modern);
}

/* ---------- places on the ball ---------- */
const between = (min, x, max) => Math.min(max, Math.max(min, x));
const shortestTurn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const vector = (lat, lon) => [
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angleBetween = (a, b) => Math.acos(between(-1, dot(a, b), 1));
const lonLat = (v) => [Math.atan2(v[0], v[2]), Math.asin(v[1] / Math.hypot(...v))];

// where the sun is overhead (day of the year gives the latitude, the UTC hour the longitude)
export function sunOver(date) {
  const day = (date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
  return [-23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10)), -15 * (hour - 12)];
}

// the line from one place to another, t from 0 to 1, and how close to look at it
export function planTrip(from, to) {
  const [start, end] = [vector(...from), vector(...to)];
  const angle = Math.max(angleBetween(start, end), 1e-4);
  const km = angle * EARTH_KM;
  const lift = Math.min(0.08 + angle * 0.11, angle * 0.4);
  // from straight above, a short line would look flat, so it also bows to the north a little
  const [a, b] = [start, end];
  const side = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const bow = 0.24 * angle * Math.max(0, 1 - angle / 0.9) * (side[1] < 0 ? -1 : 1);
  const at = (t) => {
    const arch = Math.sin(Math.PI * t);
    return start.map((x, i) => {
      const along = x * Math.sin((1 - t) * angle) + end[i] * Math.sin(t * angle);
      return ((along + side[i] * bow * arch) / Math.sin(angle)) * (1 + lift * arch);
    });
  };
  return {
    at,
    start,
    end,
    km: km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 100) * 100,
    zoom: between(1, 1.1 / angle, 7),
  };
}

// land dots every `step` grid cells, thinned toward the poles so they look evenly spaced;
// with `near`, only those within `reach` of it
function landDots(land, step, near, reach) {
  const dots = [];
  for (let row = Math.floor(step / 2); row < ROWS; row += step) {
    const lat = NORTH - (row + 0.5) * CELL;
    const every = step / Math.max(0.08, Math.cos(lat * RAD));
    for (let column = step / 2; column < COLUMNS; column += every) {
      const i = row * COLUMNS + Math.floor(column);
      if (!((land.charCodeAt(i >> 3) >> (i & 7)) & 1)) continue;
      const v = vector(lat, (Math.floor(column) + 0.5) * CELL - 180);
      if (!near || angleBetween(v, near) < reach) dots.push(v);
    }
  }
  return dots;
}

/* ---------- the globe ---------- */
export async function initGlobe(box, timeLine) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = box.querySelector('canvas');
  const c = canvas.getContext('2d');
  const [yourTag, myTag] = box.querySelectorAll('.globe-tag');
  const countryBox = document.getElementById('country');
  const stateBox = document.getElementById('state');
  const distance = document.getElementById('distance');

  const world = await fetch(worldUrl).then((res) => res.json());
  const land = atob(world.land);
  const countries = new Map(
    world.countries.map(([iso, name, lat, lon, states]) => [iso, { name, at: [lat, lon], states }]),
  );
  const farDots = landDots(land, 4);
  let nearDots = { dots: farDots, step: 4 };

  const device = modern(Intl.DateTimeFormat().resolvedOptions().timeZone || HOME_ZONE);
  let guess = [...countries.keys()].find((iso) => zonesOf(iso).includes(device)) ?? '';
  if (!guess && device === HOME_ZONE) guess = 'IN'; // browsers that cannot list time zones

  let place = ''; // "Punjab, India"
  let trip;
  let base; // where the camera wants to look: [longitude, latitude]
  let look = null; // where it is looking now
  let zoom = 1;
  let drag = [0, 0];
  let filled = 0; // how much of the line is drawn
  let goal = 0;
  let plane = -1; // 0 to 1 while flying
  let landedAt = -1;
  let size = 0;
  let colours = COLOURS.hi;

  /* ---------- who is where ---------- */
  // the clock difference, only where a whole country shares one clock (or it is the device's own)
  function gapText() {
    const iso = countryBox.value;
    if (!iso || iso === guess) return clockGap(minutesFromHome(device));
    const gaps = [...new Set(zonesOf(iso).map((zone) => minutesFromHome(zone)))];
    return gaps.length === 1 ? clockGap(gaps[0]) : '';
  }
  function tick() {
    const time = document.createElement('b');
    time.textContent = new Date().toLocaleTimeString('en-US', {
      timeZone: HOME_ZONE,
      hour: 'numeric',
      minute: '2-digit',
    });
    timeLine.replaceChildren('It’s ', time, ` for me in Pune, India. ${gapText()}`);
  }
  function goTo() {
    const country = countries.get(countryBox.value);
    const state = stateBox.value === '' ? null : country.states[stateBox.value];
    const clockLongitude = (minutesFromHome(device) / 60 + 5.5) * 15;
    const from = state?.slice(1) ?? country?.at ?? [20, clockLongitude];
    place = [state?.[0], country?.name].filter(Boolean).join(', ');
    trip = planTrip(from, PUNE);
    const [lon, lat] = lonLat(trip.start.map((x, i) => x + trip.end[i]));
    // far trips look better from nearer the equator
    base = [lon, trip.zoom > 1.5 ? lat : between(-0.4, lat * 0.8, 0.55)];
    if (look) base[0] = look[0] + shortestTurn(lon - look[0]);
    else look = [lon - 1.6, base[1]]; // swings into place on arrival
    const step = trip.zoom > 2.6 ? 1 : trip.zoom > 1.5 ? 2 : 4;
    const reach = Math.asin(1 / Math.max(trip.zoom, 1.01)) + 0.35;
    const middle = vector(base[1] / RAD, base[0] / RAD);
    nearDots = { step, dots: step === 4 ? farDots : landDots(land, step, middle, reach) };
    drag = [0, 0];
    landedAt = -1;
    yourTag.textContent = country ? `You, in ${state?.[0] ?? country.name}` : 'You';
    distance.textContent =
      trip.km < 50 ? 'Right next door.' : `${trip.km.toLocaleString('en-US')} km to fly.`;
    tick();
  }
  function listStates() {
    const states = countries.get(countryBox.value)?.states ?? [];
    stateBox.replaceChildren(
      new Option('Choose a state', ''),
      ...states.map(([name], i) => new Option(name, i)),
    );
    stateBox.hidden = states.length === 0;
  }
  // draw the line again, from the visitor's end
  function connect() {
    filled = 0;
    goal = 1;
    if (still) settle();
  }

  countryBox.replaceChildren(
    ...(guess ? [] : [new Option('Choose a country', '')]),
    ...[...countries].map(([iso, { name }]) => new Option(name, iso)),
  );
  countryBox.value = guess;
  listStates();
  myTag.textContent = 'Madhav, in Pune';
  goTo();
  setInterval(tick, 20000);
  countryBox.addEventListener('change', () => {
    listStates();
    goTo();
    connect();
  });
  stateBox.addEventListener('change', () => {
    goTo();
    connect();
  });

  /* ---------- drawing ---------- */
  const project = (v) => {
    const [cl, sl] = [Math.cos(look[0]), Math.sin(look[0])];
    const [ct, st] = [Math.cos(look[1]), Math.sin(look[1])];
    const depth = v[0] * sl + v[2] * cl;
    const r = size * RADIUS * zoom;
    return [
      size / 2 + (v[0] * cl - v[2] * sl) * r,
      size / 2 - (v[1] * ct - depth * st) * r,
      v[1] * st + depth * ct, // toward the viewer
    ];
  };
  const fromMiddle = (x, y) => Math.hypot(x - size / 2, y - size / 2);
  const inSight = ([x, y, z]) => z > 0 || fromMiddle(x, y) > size * RADIUS * zoom;
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const tint = () => colours[Number(isDark())];
  const circle = (x, y, r) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
  };

  function drawBall() {
    const dark = isDark();
    const sun = vector(...sunOver(new Date()));
    c.fillStyle = dark ? '#1d2b33' : '#cfe0e6';
    circle(size / 2, size / 2, size * RADIUS);
    c.fill();
    c.save();
    c.clip(); // zoomed in, the ball is a round window
    // the fine dots only cover the area around the trip, so they wait until the camera is there
    const arrived = zoom > 1.5 && Math.hypot(look[0] - base[0], look[1] - base[1]) < 0.35;
    const { dots, step } = arrived ? nearDots : { dots: farDots, step: 4 };
    const width = Math.min(size * RADIUS * zoom * step * CELL * RAD * 0.25, 4.5);
    // land is bright where the sun is up and dim where it is night
    for (const day of [false, true]) {
      const [onLight, onDark] = day ? ['#2f5d50', '#f6d860'] : ['#7fa597', '#86a3b2'];
      c.fillStyle = dark ? onDark : onLight;
      c.beginPath();
      for (const v of dots) {
        const [x, y, z] = project(v);
        if (z < 0.02 || dot(v, sun) > -0.05 !== day) continue;
        const r = width * (0.32 + 0.68 * z);
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, 7);
      }
      c.fill();
    }
    c.restore();
    c.strokeStyle = dark ? '#f4efe5' : '#1b1a17';
    c.lineWidth = 1.2;
    circle(size / 2, size / 2, size * RADIUS);
    c.stroke();
  }
  function drawLine(part, solid) {
    c.strokeStyle = solid ? tint() : isDark() ? '#f4efe599' : '#1b1a1799';
    c.lineWidth = solid ? 4 : 1.6;
    c.setLineDash(solid ? [] : [2, 7]);
    c.beginPath();
    let drawing = false;
    for (let i = 0; i <= 90 * part; i++) {
      const p = project(trip.at(i / 90));
      const seen = inSight(p);
      if (seen && drawing) c.lineTo(p[0], p[1]);
      else if (seen) c.moveTo(p[0], p[1]);
      drawing = seen;
    }
    c.stroke();
    c.setLineDash([]);
  }
  function drawPin([x, y, z], colour, tag, above, hide) {
    const seen = z > 0.05 && fromMiddle(x, y) < size * RADIUS + 4;
    if (seen) {
      c.fillStyle = colour;
      c.strokeStyle = '#1b1a17';
      c.lineWidth = 1.5;
      circle(x, y, 7);
      c.fill();
      c.stroke();
    }
    const left = between(0, x - tag.offsetWidth / 2, size - tag.offsetWidth);
    tag.style.transform = `translate(${left}px, ${y + (above ? -tag.offsetHeight - 13 : 13)}px)`;
    tag.style.opacity = seen && !hide ? 1 : 0;
  }
  function drawRings(now) {
    const [x, y] = project(trip.end);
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
  function draw(now) {
    c.clearRect(0, 0, size, size);
    drawBall();
    c.lineCap = 'round';
    drawLine(1, false);
    drawLine(filled, true);
    if (landedAt >= 0) drawRings(now);
    const [you, me] = [project(trip.start), project(trip.end)];
    drawPin(you, '#f6d860', yourTag, you[1] < me[1], plane >= 0);
    drawPin(me, '#c0492a', myTag, you[1] >= me[1], false);
    if (plane >= 0) drawPlane();
  }
  // reduced motion: no loop, just the finished picture whenever something changes
  function settle() {
    look = [base[0] + drag[0], base[1] + drag[1]];
    zoom = trip.zoom;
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
      const sway = (Math.sin(now / 5200) * 0.28) / trip.zoom ** 1.5;
      const [x, y] = [base[0] + drag[0], base[1] + drag[1]];
      look[0] += (x + sway - look[0]) * 0.06;
      look[1] += (y - look[1]) * 0.06;
      zoom += (trip.zoom - zoom) * 0.05;
      // the line waits for the camera to get there
      if (Math.hypot(x - look[0], y - look[1]) < 0.5) {
        filled += Math.min((goal - filled) * 0.06, 0.02);
      }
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

  let held = null;
  box.addEventListener('pointerdown', (e) => {
    held = [e.clientX, e.clientY, ...drag];
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', (e) => {
    if (!held) return;
    const r = size * RADIUS * zoom;
    drag = [
      held[2] - (e.clientX - held[0]) / r,
      between(-0.9, held[3] + (e.clientY - held[1]) / r, 0.9),
    ];
    if (still) settle();
  });
  const release = () => (held = null);
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);

  return {
    // what to say once the plane has landed
    story: () => `Your message just flew ${place ? `from ${place} ` : ''}to me in Pune.`,
    tint(topic) {
      colours = COLOURS[topic];
      if (still) settle();
    },
    connect,
    async fly() {
      goal = 1;
      if (still) return settle();
      countryBox.disabled = stateBox.disabled = true;
      const drawn = filled;
      const began = performance.now();
      await new Promise((done) => {
        requestAnimationFrame(function step(now) {
          const k = between(0, (now - began) / 3000, 1);
          plane = k * k * (3 - 2 * k);
          filled = Math.max(drawn, plane);
          if (trip.zoom < 1.5) {
            const [lon, lat] = lonLat(trip.at(plane));
            look[0] += shortestTurn(lon - look[0]) * 0.09;
            look[1] += (between(-0.5, lat * 0.7, 0.6) - look[1]) * 0.09;
          }
          if (k < 1) requestAnimationFrame(step);
          else done();
        });
      });
      countryBox.disabled = stateBox.disabled = false;
      plane = -1;
      filled = 1;
      drag = [0, 0];
      landedAt = performance.now();
      if (trip.zoom < 1.5) {
        const [lon, lat] = lonLat(trip.end);
        base = [look[0] + shortestTurn(lon - look[0]), lat * 0.8];
      }
    },
  };
}
