// How the About film feels the visitor: the points are carried the way the cursor (or a finger)
// moves, sparks fly after it, and a click sends a ring through everything. All positions are -1 to 1
// across the stage; distances count the same in both directions. On a phone the points only play the
// story: they answer a finger from the width of a phone's "Desktop site" (980px) upwards.
const TRAIL = 8; // how many recent movements the shader knows about
const NOWHERE = 9;
const TOUR_EVERY = 5; // seconds: when nobody touches a touch screen, a light passes by itself
const TOUR_LASTS = 1.7;

const limit = (v, most) => Math.max(-most, Math.min(most, v));

export function createCursor(stage) {
  const touchScreen = matchMedia('(pointer: coarse)').matches;
  const phone = matchMedia('(pointer: coarse) and (max-width: 960px)'); // also held sideways
  const count = matchMedia('(max-width: 860px)').matches ? 420 : 1100;
  const sparks = new Float32Array(count * 4); // x, y, hue, life
  const flights = new Float32Array(count * 3); // speed x, speed y, seconds to live
  const cursor = {
    sparks,
    wake: new Float32Array(TRAIL * 4), // x, y, push x, push y
    x: NOWHERE,
    y: NOWHERE,
    leanX: 0, // the view leans after the cursor, slowly
    leanY: 0,
    stir: 0,
    shock: { x: 0, y: 0, age: NOWHERE },
    blow,
    update,
  };
  let time = 0;
  let trail = 0;
  let nextSpark = 0;
  let hue = 0;
  let before = null; // where the last movement ended, and when
  let [toX, toY] = [0, 0];
  let lastStir = [0, 0];
  let touching = false;
  let quietSince = 0;
  let tour = 0;
  let scrolled = scrollY;

  const at = ({ clientX, clientY }) => {
    const box = stage.getBoundingClientRect();
    return [((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2];
  };
  const aspect = () => stage.clientWidth / stage.clientHeight;

  function blow(x, y) {
    cursor.shock.x = x;
    cursor.shock.y = y;
    cursor.shock.age = 0;
  }
  function push(x, y, dx, dy) {
    trail = (trail + 1) % TRAIL;
    cursor.wake.set([x, y, dx, dy], trail * 4);
  }

  function move(x, y) {
    const now = performance.now();
    const from = before;
    if (!from || now - from.now > 420) {
      before = { x, y, now };
      return;
    }
    const wide = aspect();
    const seconds = Math.max(8, now - from.now) / 1000;
    const [dx, dy] = [(x - from.x) * wide, y - from.y];
    const far = Math.hypot(dx, dy);
    if (far < 0.004) return;
    before = { x, y, now };
    const [vx, vy] = [dx / seconds, dy / seconds];
    const speed = far / seconds;
    const strength = Math.min(0.27, speed * 0.075) / speed;
    push(x, y, vx * strength, vy * strength);

    hue += far * 0.35;
    for (let n = Math.min(26, Math.floor(2 + far * 150)); n > 0; n--) {
      nextSpark = (nextSpark + 1) % count;
      const along = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const [cos, sin, r] = [Math.cos(angle), Math.sin(angle), Math.random() * 0.035];
      const sx = from.x + (x - from.x) * along + (cos * r) / wide;
      const sy = from.y + (y - from.y) * along + sin * r;
      sparks.set([sx, sy, hue + Math.random() * 0.22, 1], nextSpark * 4);
      const keep = 0.12 + Math.random() * 0.4; // of the cursor's speed
      const flight = [limit(vx * keep, 1.6) + cos * 0.1, limit(vy * keep, 1.6) + sin * 0.1];
      flights.set([...flight, 0.7 + Math.random() * 0.9], nextSpark * 3);
    }
  }

  /* ---------- mouse ---------- */
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const [x, y] = at(e);
    move(x, y);
    [cursor.x, cursor.y, toX, toY] = [x, y, x, y];
  });
  stage.addEventListener('pointerleave', () => {
    cursor.x = cursor.y = NOWHERE;
    toX = toY = 0;
  });
  stage.addEventListener('click', (e) => {
    if (!phone.matches && !e.target.closest('button, .badge')) blow(...at(e));
  });

  /* ---------- touch: listening only, so the page still scrolls ---------- */
  const listen = (type, then) => stage.addEventListener(type, then, { passive: true });
  const finger = (e) => {
    if (phone.matches) return;
    const [x, y] = at(e.touches[0]);
    move(x, y);
    [cursor.x, cursor.y] = [x, y];
    touching = true;
  };
  const lift = () => {
    cursor.x = cursor.y = NOWHERE;
    touching = false;
    quietSince = time;
  };
  listen('touchstart', (e) => {
    before = null;
    finger(e);
  });
  listen('touchmove', finger);
  listen('touchend', lift);
  listen('touchcancel', lift);
  // tilting a phone looks around, where that needs no permission
  if (touchScreen && !window.DeviceOrientationEvent?.requestPermission)
    addEventListener('deviceorientation', ({ beta, gamma }) => {
      if (phone.matches || gamma === null) return;
      toX = limit(gamma / 28, 1);
      toY = limit((beta - 45) / 35, 1);
    });

  function touchScreenLife(dt) {
    const moved = scrollY - scrolled;
    scrolled = scrollY;
    const upright = aspect() < 1;
    if (Math.abs(moved) > 1) {
      const y = (upright ? 0.3 : 0) + (Math.random() - 0.5) * 0.9;
      push((Math.random() - 0.5) * 1.4, y, 0, limit(moved * 0.006, 0.16));
    }
    if (touching || time - quietSince < 2.5) return;
    tour += dt;
    const part = (tour % TOUR_EVERY) / TOUR_LASTS;
    if (part > 1) return;
    const lap = Math.floor(tour / TOUR_EVERY);
    const across = (part - 0.5) * (lap % 2 ? 2.2 : -2.2);
    const y = 0.34 - Math.sin(part * 3.1 + lap) * 0.26;
    move(upright ? across : 0.46 + across * 0.5, y); // beside the words on a wide screen
  }

  function update(dt) {
    time += dt;
    cursor.shock.age += dt;
    const wide = aspect();
    if (touchScreen && !phone.matches) touchScreenLife(dt);
    const soon = Math.min(1, dt * 4);
    cursor.leanX += (toX - cursor.leanX) * soon;
    cursor.leanY += (toY - cursor.leanY) * soon;
    const stirred = Math.min(0.22, Math.hypot(toX - lastStir[0], toY - lastStir[1]) * 2.4);
    cursor.stir += (stirred - cursor.stir) * Math.min(1, dt * 6);
    lastStir = [toX, toY];

    // each push travels on its way and dies down
    const { wake } = cursor;
    const calm = Math.exp(-dt * 2.3);
    for (let i = 0; i < wake.length; i += 4) {
      wake[i] += (wake[i + 2] * dt * 1.6) / wide;
      wake[i + 1] += wake[i + 3] * dt * 1.6;
      wake[i + 2] *= calm;
      wake[i + 3] *= calm;
    }

    const follow = cursor.x !== NOWHERE;
    const drag = 1 - 1.7 * dt;
    for (let i = 0; i < count; i++) {
      const [s, f] = [i * 4, i * 3];
      if (sparks[s + 3] <= 0) continue;
      const [x, y] = [sparks[s], sparks[s + 1]];
      const wind = 0.55 * dt;
      let [vx, vy] = [flights[f], flights[f + 1]];
      if (follow) {
        vx += (cursor.x - x) * wide * 3.4 * dt;
        vy += (cursor.y - y) * 3.4 * dt;
      }
      flights[f] = vx = (vx + Math.sin(time * 2 + i + y * 9) * wind) * drag;
      flights[f + 1] = vy = (vy + Math.cos(time * 2 + i + x * 9) * wind) * drag;
      sparks[s] += (vx * dt) / wide;
      sparks[s + 1] += vy * dt;
      sparks[s + 3] = Math.max(0, sparks[s + 3] - dt / flights[f + 2]);
    }
  }

  return cursor;
}
