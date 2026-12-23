// The 3D tools keyboard: the keys rain onto the board, then every tool is a key to press and every
// project a chord to play. stack.js owns the words beside it and loads this file near the section.
import { block, createRenderer, cross, lookAt, multiply } from './keyboard-gl.js';
import { perspective, pose, rgb, unit } from './keyboard-gl.js';
import { GROUPS, TOOLS } from './tools-data.js';

const PHONE = '(max-width: 620px)';
const WIDE = '(min-width: 901px)'; // the card sits beside the keyboard (same width in stack.css)
const FOV = 0.46;
const TARGET = [0, 0.9, 0];
const REST = 0.6; // height of a keycap at home
const HALF = 0.465; // half a keycap
const EDGE = 0.135; // how far its top is set in
const RED = '#c0492a';
const PAPER = '#fdfaf3';
const CELL = 256; // one picture on the 5 x 5 sheet
// tools in the order a narrow, four-column board shows them
const PHONE_ORDER = (
  'cplusplus javascript python java html5 css3 react tailwindcss nodejs express mongodb postgresql ' +
  'git github vscode postman insomnia scikitlearn tensorflow systemdesign'
).split(' ');

/** Where every key sits: one unit per key, the board centred on 0,0. */
export function layoutKeys(phone) {
  const cols = phone ? 4 : 7;
  const rows = phone ? 6 : 4;
  const key = (col, row, width, more) => {
    return { x: col - (cols - 1) / 2, z: row - (rows - 1) / 2, width, ...more };
  };
  const keys = TOOLS.map((tool, i) => {
    // the knob takes the seventh place on a wide board
    const slot = phone ? PHONE_ORDER.indexOf(tool.id) : i < 6 ? i : i + 1;
    const cell = [i % 5, Math.floor(i / 5), 1, 1];
    const { color } = GROUPS[tool.group];
    return key(slot % cols, Math.floor(slot / cols), 1, { tool: tool.id, color, cell });
  });
  const front = rows - 1;
  const space = { action: 'surprise', color: PAPER, cell: [1, 4, 2, 1] };
  if (phone) keys.push(key(0.5, front, 2, space));
  else {
    keys.push(key(6, 0, 1, { action: 'next', color: RED, knob: true }));
    keys.push(key(0, front, 1, { action: 'apart', color: RED, cell: [0, 4, 1, 1] }));
    keys.push(key(2.5, front, 4, space));
  }
  keys.push(key(cols - 2, front, 1, { action: 'previous', color: PAPER, cell: [3, 4, 1, 1] }));
  keys.push(key(cols - 1, front, 1, { action: 'next', color: PAPER, cell: [4, 4, 1, 1] }));
  return { keys, cols, rows };
}

/* ---------- what is printed on the keycaps, on one sheet ---------- */
async function printTool(pen, tool, i, url) {
  const x = (i % 5) * CELL;
  const y = Math.floor(i / 5) * CELL;
  const logo = new Image();
  logo.src = url;
  await logo.decode();
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 134;
  const ink = stamp.getContext('2d');
  ink.drawImage(logo, 0, 0, 134, 134);
  if (tool.id === 'react' || tool.id === 'tailwindcss') {
    // a light blue logo on a light blue key: darken the logo itself
    ink.globalCompositeOperation = 'source-atop';
    ink.fillStyle = 'rgb(0 60 90 / 55%)';
    ink.fillRect(0, 0, 134, 134);
  }
  pen.drawImage(stamp, x + 61, y + 26);
  if (tool.id === 'javascript') {
    pen.lineWidth = 6; // yellow on yellow: give it an edge
    pen.strokeRect(x + 61, y + 26, 134, 134);
  }
  let size = 42;
  do pen.font = `700 ${--size}px Poppins`;
  while (pen.measureText(tool.short).width > 226);
  pen.fillText(tool.short, x + CELL / 2, y + 218);
}

function printActions(pen, phone) {
  const middle = CELL * 4.5;
  pen.font = '600 104px Caveat';
  pen.save();
  pen.translate(CELL * 2, middle + 30);
  pen.scale(phone ? 1 : 0.62, 1); // the long space bar stretches its picture back
  pen.fillText('surprise me', 0, 0);
  pen.restore();
  pen.lineWidth = 20;
  pen.lineCap = pen.lineJoin = 'round';
  const arrow = (x, way) => {
    pen.beginPath();
    pen.moveTo(x - way * 46, middle);
    pen.lineTo(x + way * 46, middle);
    pen.moveTo(x + way * 8, middle - 40);
    pen.lineTo(x + way * 48, middle);
    pen.lineTo(x + way * 8, middle + 40);
    pen.stroke();
  };
  arrow(CELL * 3.5, -1);
  arrow(CELL * 4.5, 1);
  pen.fillStyle = '#fff';
  pen.font = '700 50px Poppins';
  pen.fillText('take', CELL / 2, middle - 4);
  pen.fillText('apart', CELL / 2, middle + 48);
}

async function printSheet(logos, phone) {
  await Promise.all(['700 40px Poppins', '600 40px Caveat'].map((f) => document.fonts.load(f)));
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = CELL * 5;
  const pen = sheet.getContext('2d');
  pen.textAlign = 'center';
  pen.fillStyle = pen.strokeStyle = '#1b1a17';
  await Promise.all(TOOLS.map((tool, i) => printTool(pen, tool, i, logos[tool.id])));
  printActions(pen, phone);
  return sheet;
}

/** A key click: a short burst of noise and a low knock, a little different for every key. */
function createClicks() {
  const audio = new AudioContext();
  const noise = audio.createBuffer(1, 1800, audio.sampleRate);
  const samples = noise.getChannelData(0);
  samples.forEach((_, i) => (samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / 260)));
  return (key, volume) => {
    const now = audio.currentTime;
    const wide = key.width > 1;
    const click = new AudioBufferSourceNode(audio, { buffer: noise });
    const frequency = (wide ? 700 : 1250) + key.x * 70;
    click
      .connect(new BiquadFilterNode(audio, { type: 'bandpass', frequency }))
      .connect(new GainNode(audio, { gain: 0.55 * volume }))
      .connect(audio.destination);
    click.start();
    const knock = new OscillatorNode(audio);
    const fade = new GainNode(audio);
    knock.frequency.setValueAtTime(wide ? 120 : 175 + key.z * 14, now);
    knock.frequency.exponentialRampToValueAtTime(70, now + 0.07);
    fade.gain.setValueAtTime(0.32 * volume, now);
    fade.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    knock.connect(fade).connect(audio.destination);
    knock.start();
    knock.stop(now + 0.1);
  };
}

/**
 * Starts the keyboard on `canvas`, empty until rain() is called.
 * logos: { toolId: url }; labels: the elements that name the layers when it is taken apart;
 * on: { tool(id), action(name), clear(), landed() }
 */
export async function initKeyboard(canvas, { logos, labels, on }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phoneQuery = matchMedia(PHONE);
  const wideQuery = matchMedia(WIDE);
  const root = document.documentElement;
  const renderer = createRenderer(canvas);
  const part = (half, radius, ...rings) => renderer.mesh(block(half, half, radius, rings));
  const capRings = [
    [0, 0],
    [0.05, 0],
    [0.44, 0.085],
    [0.52, EDGE],
  ];
  const cap = (width, dish) =>
    renderer.mesh(block(width / 2 - (0.5 - HALF), HALF, 0.13, capRings, dish));
  const shapes = {
    cap: cap(1, 0.035),
    switch: part(0.27, 0.05, [0, 0], [0.16, 0], [0.2, 0.05]),
    stem: part(0.11, 0.03, [0, 0], [0.2, 0]),
    knob: part(0.4, 0.4, [0, 0], [0.12, 0], [0.16, 0.05], [0.5, 0.07], [0.56, 0.11]),
  };

  let board = null;
  let clock = 0;
  let raining = false;
  let apart = false;
  let spread = 0; // 0 put together, 1 taken apart
  let spreadSpeed = 0;
  let bounce = 0; // the whole board gives a little under a key
  let bounceSpeed = 0;
  let ripple = [0, 0, 99, 0]; // x, z, radius, strength
  let picked = null; // the key held up to the visitor
  let chord = []; // tool ids of the project being played
  let hovered = null;
  let clicks = null;
  let loud = false;
  let lastTouch = 0; // when something last happened: after a while the keyboard goes to sleep
  const cam = { turn: 0, tilt: 0, toTurn: 0, toTilt: 0, zoom: 1.4, lift: -0.3, x: 0, y: 0 };
  const view = { eye: [0, 0, 1], fx: 1, fy: 1, shiftX: 0, shiftY: 0, matrix: null };

  /* ---------- building the board ---------- */
  async function build() {
    const phone = phoneQuery.matches;
    renderer.setPictures(await printSheet(logos, phone));
    const { keys, cols, rows } = layoutKeys(phone);
    const [x, z] = [cols / 2 + 0.28, rows / 2 + 0.28];
    const slab = (inset, ...rings) =>
      renderer.mesh(block(x - inset, z - inset, 0.4 - inset, rings));
    for (const key of keys) {
      key.mesh = key.knob ? shapes.knob : key.width > 1 ? cap(key.width, 0.02) : shapes.cap;
      key.color = rgb(key.color);
      key.face = [key.width / 2 - (0.5 - HALF) - EDGE, HALF - EDGE];
      key.cell = key.cell?.map((v) => v / 5);
      key.at = [key.x, REST, key.z];
      key.angle = [0, 0, 0];
      key.speed = [0, 0, 0];
      key.spin = [0, 0, 0];
      key.size = 1;
      key.home = true;
      key.sizeSpeed = key.down = key.downSpeed = key.downUntil = key.lit = key.dim = 0;
    }
    const tray = slab(0, [0, 0.12], [0.12, 0], [0.3, 0]);
    const circuit = slab(0.06, [0, 0], [0.06, 0]);
    const plate = slab(0, [0, 0], [0.1, 0], [0.13, 0.03]);
    board = { keys, cols, rows, phone, tray, circuit, plate };
    cam.toTurn = cam.turn = phone ? -0.16 : -0.3;
    cam.toTilt = cam.tilt = phone ? 0.98 : 0.86;
    picked = hovered = null;
  }

  /** Lifts every key out of sight; each one falls when its time comes. */
  function liftKeys(start) {
    raining = true;
    board.keys.forEach((key, i) => {
      key.home = key.landed = false;
      key.fallsAt = start + 0.15 + ((i * 37) % board.keys.length) * 0.07;
      key.at = [key.x + Math.sin(i * 5) * 0.5, 9 + (i % 4), key.z];
      key.angle = [Math.sin(i * 3) * 3, Math.sin(i * 7) * 2, Math.cos(i * 5) * 3];
      key.speed = [0, 0, 0];
      key.spin = [0, 0, 0];
    });
  }

  /* ---------- motion ---------- */
  const heights = () => ({
    circuit: 0.3 + spread * 0.85,
    plate: 0.36 + spread * 1.75,
    switches: 0.49 + spread * 2.45,
    caps: REST + spread * 3.5,
  });
  const spring = (value, speed, to, pull, drag, dt) => {
    const next = speed + ((to - value) * pull - speed * drag) * dt;
    return [value + next * dt, next];
  };
  const ease = (value, to, rate, dt) => value + (to - value) * Math.min(1, dt * rate);

  function fall(key, dt) {
    if (clock < key.fallsAt) return;
    key.speed[1] -= 24 * dt;
    key.at[1] += key.speed[1] * dt;
    // tumble on the way down, straighten up just above the board
    key.angle = key.angle.map((v) => ease(v, 0, key.at[1] < 4 ? 6 : 1, dt));
    key.at[0] = ease(key.at[0], key.x, 5, dt);
    if (key.at[1] >= REST) return;
    key.at[1] = REST;
    if (!key.landed) {
      key.landed = true;
      bounceSpeed -= 0.5;
      if (loud) clicks(key, 0.5);
    }
    key.speed[1] *= -0.36;
    if (Math.abs(key.speed[1]) < 0.7) key.home = true;
  }

  function follow(key, height, sway, dt) {
    const at = [key.x, height, key.z];
    let angle = [0, 0, 0];
    let [size, pull, drag] = [1, 150, 15];
    const playing = chord.includes(key.tool);
    if (key === picked) {
      // it jumps up and turns its face to the visitor
      at[0] *= 0.72;
      at[1] += 2.05 + Math.sin(clock * 1.7) * 0.07 * sway;
      at[2] = key.z / 2 + 0.2;
      angle = [(Math.PI / 2 - cam.tilt) * 0.8, cam.turn + Math.sin(clock * 1.1) * 0.28 * sway, 0];
      [size, pull, drag] = [board.phone ? 1.35 : 1.75, 70, 10];
    } else if (playing) at[1] += 0.42 + Math.sin(clock * 3 + key.x) * 0.04 * sway;
    else if (key === hovered) at[1] += 0.12;
    if (apart) at[1] += Math.sin(clock * 1.6 + key.x * 2 + key.z) * 0.06 * sway;

    for (let i = 0; i < 3; i++) {
      const [a, s] = [key.angle, key.spin];
      [key.at[i], key.speed[i]] = spring(key.at[i], key.speed[i], at[i], pull, drag, dt);
      [a[i], s[i]] = spring(a[i], s[i], angle[i], pull * 0.8, drag, dt);
    }
    [key.size, key.sizeSpeed] = spring(key.size, key.sizeSpeed, size, 90, 13, dt);
    const [x, z, radius, strength] = ripple;
    const wave = Math.abs(Math.hypot(key.x - x, key.z - z) - radius) < 0.6 ? strength * 0.55 : 0;
    const down = (key.downUntil > clock ? 1 : 0) + wave;
    [key.down, key.downSpeed] = spring(key.down, key.downSpeed, down, 900, 34, dt);
    key.lit = ease(key.lit, playing ? 1 : key === picked ? 0.3 : 0, 9, dt);
    key.dim = ease(key.dim, chord.length && key.tool && !playing ? 0.8 : 0, 7, dt);
  }

  function step(dt) {
    clock += dt;
    [spread, spreadSpeed] = spring(spread, spreadSpeed, apart ? 1 : 0, 42, 9.5, dt);
    [bounce, bounceSpeed] = spring(bounce, bounceSpeed, 0, 260, 14, dt);
    ripple = [ripple[0], ripple[1], ripple[2] + dt * 9, Math.max(0, ripple[3] - dt * 1.1)];

    // the camera steps back while things fly, and leans with the pointer
    cam.zoom = ease(cam.zoom, raining ? 1.42 : apart ? 1.28 : picked ? 1.07 : 1, 3.2, dt);
    cam.lift = ease(cam.lift, raining || apart ? -0.3 : picked ? -0.1 : 0, 3.2, dt);
    cam.turn = ease(cam.turn, cam.toTurn + cam.x * 0.22, 7, dt);
    cam.tilt = ease(cam.tilt, cam.toTilt + cam.y * 0.12, 7, dt);

    const sway = calm ? 0 : Math.max(0, Math.min(1, (lastTouch + 6 - clock) / 2));
    const { caps } = heights();
    for (const key of board.keys) {
      if (key.home) follow(key, caps, sway, dt);
      else fall(key, dt);
    }
    if (raining && board.keys.every((key) => key.home)) {
      raining = false;
      lastTouch = clock;
      on.landed();
    }
  }

  /* ---------- drawing ---------- */
  function aim() {
    const wide = wideQuery.matches;
    const aspect = canvas.width / canvas.height;
    const reach = Math.tan(FOV / 2);
    // far enough for the board to fit, both across (beside the card) and up and down
    const across = Math.hypot(board.cols, board.rows) / 2 + (board.phone ? 0.1 : 0.55);
    const tall = board.phone ? 4.4 : 3.5;
    const fit = Math.max(across / (aspect * (wide ? 0.7 : 1)), tall) / reach;
    const distance = fit * (wide ? 1.03 : 0.97) * cam.zoom;
    const level = Math.cos(cam.tilt) * distance;
    view.eye = [
      TARGET[0] + Math.sin(cam.turn) * level,
      TARGET[1] + Math.sin(cam.tilt) * distance,
      TARGET[2] + Math.cos(cam.turn) * level,
    ];
    view.shiftX = wide ? -0.24 : 0;
    view.shiftY = cam.lift + (wide ? 0.04 : 0.16);
    const lens = perspective(FOV, aspect, 1, 90);
    view.fx = lens[0];
    view.fy = lens[5];
    lens[8] = -view.shiftX;
    lens[9] = -view.shiftY;
    view.matrix = multiply(lens, lookAt(view.eye, TARGET));
    return distance;
  }

  function draw() {
    const density = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const dark = root.dataset.theme !== 'light';
    const distance = aim();
    const y = heights();
    const give = bounce * 0.12;
    const slab = (mesh, up, color, kind) => {
      return { mesh, at: pose([0, up + give, 0]), color: rgb(color), kind };
    };
    const items = [
      slab(board.tray, 0, dark ? '#6b6456' : '#e3d8c2'),
      slab(board.circuit, y.circuit, '#2f7a62'),
      slab(board.plate, y.plate, dark ? '#3a362e' : '#4a463e', 4),
    ];
    for (const key of board.keys) {
      const pressed = key.home && key !== picked ? key.down * 0.1 : 0;
      const ends = key.width > 1 ? [0.6 - key.width / 2, key.width / 2 - 0.6] : [0];
      for (const end of ends) {
        const at = [key.x + end, y.switches + give, key.z];
        const stem = pose([at[0], at[1] + 0.19 - pressed, at[2]]);
        items.push({ mesh: shapes.switch, at: pose(at), color: rgb('#2a2824'), kind: 4 });
        items.push({ mesh: shapes.stem, at: stem, color: key.action ? rgb(RED) : key.color });
      }
      if (!key.home && clock < key.fallsAt) continue; // still waiting out of sight
      const sink = give - Math.min(1.3, key.down) * 0.17;
      key.matrix = pose([key.at[0], key.at[1] + sink, key.at[2]], key.angle, key.size);
      const { mesh, color, lit, dim, face, cell } = key;
      const kind = cell ? 3 : 0;
      items.push({ mesh, color, lit, dim, face, cell, kind, at: key.matrix, scale: key.size });
    }
    renderer.draw(items, {
      camera: view.matrix,
      ink: rgb(dark ? '#0b0a08' : '#1b1a17'),
      glow: rgb(dark ? '#ff9a6e' : '#e2603a'),
      ripple,
      line: distance * 0.0021,
    });
    if (apart) placeLabels(y);
  }

  function placeLabels(y) {
    const m = view.matrix;
    const [x, z] = [board.cols / 2 + 0.43, board.rows / 2 + 0.2];
    for (const label of labels) {
      const up = y[label.dataset.layer] + (label.dataset.layer === 'caps' ? 0.25 : 0.06);
      const on2d = (r) => m[r] * x + m[4 + r] * up + m[8 + r] * z + m[12 + r];
      const left = (on2d(0) / on2d(3) / 2 + 0.5) * canvas.clientWidth + 10;
      const top = (0.5 - on2d(1) / on2d(3) / 2) * canvas.clientHeight + canvas.offsetTop - 12;
      label.style.transform = `translate(${left}px, ${top}px)`;
    }
  }

  /* ---------- running only while there is something to see ---------- */
  let frame = 0;
  let last = 0;
  let seen = false;
  function loop(now) {
    let left = Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    for (; left > 0; left -= 1 / 90) step(Math.min(left, 1 / 90));
    draw();
    frame = seen && (raining || clock < lastTouch + 6.5) ? requestAnimationFrame(loop) : 0;
  }
  function wake() {
    lastTouch = clock;
    if (!seen) return;
    if (calm) {
      // reduced motion: go straight to where everything would settle
      for (let i = 0; i < 270; i++) step(1 / 90);
      draw();
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  /* ---------- pressing ---------- */
  function press(keys, volume = 1) {
    if (!keys.length) return;
    for (const key of keys) {
      key.downUntil = clock + 0.14;
      if (loud) clicks(key, volume);
    }
    const middle = (axis) => keys.reduce((sum, key) => sum + key[axis], 0) / keys.length;
    ripple = [middle('x'), middle('z'), 0, 1];
    bounceSpeed -= 0.35;
  }
  const keyOf = (id) => board.keys.find((key) => key.tool === id) ?? null;

  /** The key under a point on the screen: a ray against every keycap, however it is turned. */
  function keyAt(clientX, clientY) {
    if (!view.matrix) return null;
    const box = canvas.getBoundingClientRect();
    const nx = (((clientX - box.left) / box.width) * 2 - 1 - view.shiftX) / view.fx;
    const ny = (1 - ((clientY - box.top) / box.height) * 2 - view.shiftY) / view.fy;
    const ahead = unit(TARGET.map((v, i) => v - view.eye[i]));
    const right = unit(cross(ahead, [0, 1, 0]));
    const up = cross(right, ahead);
    const ray = ahead.map((v, i) => v + right[i] * nx + up[i] * ny);
    let found = null;
    let nearest = Infinity;
    for (const key of board.keys) {
      const m = key.matrix;
      if (!m || !key.home) continue;
      const local = (v) =>
        [0, 4, 8].map((c) => (v[0] * m[c] + v[1] * m[c + 1] + v[2] * m[c + 2]) / key.size ** 2);
      const from = local(view.eye.map((v, i) => v - m[12 + i]));
      const way = local(ray);
      const low = [0.03 - key.width / 2, 0, -HALF];
      const high = [key.width / 2 - 0.03, 0.52, HALF];
      let [enter, leave] = [0, Infinity];
      for (let i = 0; i < 3; i++) {
        const [a, b] = [(low[i] - from[i]) / way[i], (high[i] - from[i]) / way[i]];
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
      }
      if (enter < leave && enter < nearest) [found, nearest] = [key, enter];
    }
    return found;
  }

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, turn: cam.toTurn, tilt: cam.toTilt, far: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const mouse = e.pointerType === 'mouse';
    if (mouse && !calm) {
      const box = canvas.getBoundingClientRect();
      cam.x = 0.5 - (e.clientX - box.left) / box.width;
      cam.y = (e.clientY - box.top) / box.height - 0.5;
    }
    if (drag) {
      const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
      drag.far ||= Math.hypot(dx, dy) > 5;
      if (drag.far) {
        cam.toTurn = drag.turn - dx * 0.008;
        // on a touch screen, up and down belong to scrolling the page
        if (mouse) cam.toTilt = Math.max(0.3, Math.min(1.45, drag.tilt + dy * 0.006));
        canvas.dataset.pointer = 'drag';
      }
    } else if (mouse) {
      const key = keyAt(e.clientX, e.clientY);
      if (calm && key === hovered) return;
      hovered = key;
      canvas.dataset.pointer = key ? 'key' : '';
    }
    wake();
  });
  canvas.addEventListener('pointerup', (e) => {
    const tapped = drag && !drag.far;
    drag = null;
    canvas.dataset.pointer = '';
    if (!tapped || raining) return;
    const key = keyAt(e.clientX, e.clientY);
    if (!key) {
      on.clear();
      return;
    }
    press([key]);
    wake();
    if (key.tool) on.tool(key.tool);
    else setTimeout(() => on.action(key.action), 140); // let the key go down first
  });
  canvas.addEventListener('pointercancel', () => {
    drag = null;
    canvas.dataset.pointer = '';
  });
  canvas.addEventListener('pointerleave', () => {
    hovered = null;
    cam.x = cam.y = 0;
    wake();
  });

  await build();
  if (!calm) liftKeys(Infinity);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) wake();
  }).observe(canvas);
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(root, { attributeFilter: ['data-theme'] });
  phoneQuery.addEventListener('change', async () => {
    await build();
    raining = false;
    on.clear();
  });

  return {
    /** Every key falls into place again. */
    rain() {
      picked = null;
      chord = [];
      apart = false;
      if (calm) on.landed();
      else liftKeys(clock);
      wake();
    },
    /** Holds a tool's key up; null puts it back. `pressed`: the visitor pressed the key itself. */
    show(id, pressed) {
      chord = [];
      picked = id ? keyOf(id) : null;
      if (picked && !pressed) press([picked]);
      wake();
    },
    /** Plays a project: all of its keys at once. */
    play(ids) {
      picked = null;
      chord = ids;
      const keys = board.keys.filter((key) => ids.includes(key.tool));
      press(keys, 0.7);
      wake();
    },
    /** Raises a key a little, for keyboard focus. */
    hover(id) {
      hovered = id ? keyOf(id) : null;
      wake();
    },
    takeApart(open) {
      apart = open;
      picked = null;
      chord = [];
      wake();
    },
    sound(wanted) {
      loud = wanted;
      if (loud) clicks ??= createClicks();
    },
  };
}
