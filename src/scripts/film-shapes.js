// The pictures of the About film. Each is the same number of points, so any one can turn into any
// other. A point is [x, y, z, look]; look is its brightness from 0 to 1, or one of the codes below,
// which film-shaders.js reads to colour or move that part.
export const LAND = 0;
export const BROKEN = 1;
export const WHOLE = 2;
export const NUMBER = 3; // made by film-numbers.js, because it counts
export const TREE = 4;
export const RINGS = 5;
export const ROCKET = 6;
export const SPIRAL = 7;
export const NETWORK = 8;
export const BADGE = 9;
export const JIGSAW = 10;

const ACCENT = 2;
const WIRE = 3; // + 0..1: how far along a wire of the network
const PIECE = 10; // + which piece of the jigsaw + brightness
const RIVER = 30; // + how far down the river
const PINE = 31; // + brightness
const BIRD = 32.9;
const PART = 40; // + which part of the rocket + brightness

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (from, to, v) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** A fixed random number for a pair, always the same one. */
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Builds the pictures one by one, letting the page breathe in between. */
export async function createShapes(count) {
  let seed = 11; // repeatable, so the film looks the same on every visit
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const either = () => (random() < 0.5 ? -1 : 1);
  const around = (r, angle = random() * TAU) => [Math.cos(angle) * r, Math.sin(angle) * r];
  const onBall = ([x, y, z], r) => {
    const up = random() * 2 - 1;
    const [dx, dz] = around(Math.sqrt(1 - up * up) * r);
    return [x + dx, y + up * r, z + dz];
  };
  const shape = async (point) => {
    await new Promise((resolve) => setTimeout(resolve));
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) data.set(point(i), i * 4);
    return data;
  };
  const shapes = [];

  /* ---------- the foothills: sun, river, pines, birds and mountains ---------- */
  const pines = Array.from({ length: 34 }, () => {
    const side = either();
    const z = -0.5 + random() * 1.5;
    const x = side * (0.42 + random() * 1.15) + Math.sin(z * 2.2) * 0.2;
    return { x, z, height: 0.2 + random() * 0.24 };
  });
  function pine() {
    const { x, z, height } = pick(pines);
    if (random() < 0.07) return [x, random() * height * 0.16, z, PINE + 0.3]; // the trunk
    const k = random() * 5;
    const tier = Math.floor(k);
    const [dx, dz] = around(height * 0.3 * (1 - tier / 5.6) * (1 - (k - tier) * 0.75));
    return [x + dx, height * (0.14 + 0.86 * (k / 5)), z + dz, PINE + 0.35 + (k - tier) * 0.6];
  }
  shapes[LAND] = await shape((i) => {
    const turn = i % 24;
    if (turn < 2) {
      const [x, y] = around(Math.sqrt(random()) * 0.55);
      return [x - 0.55, y + 0.86, -3.6, ACCENT]; // the sun
    }
    if (turn < 5) return [random() * 2 - 1, 0, 0, RIVER + random() * 0.99];
    if (turn < 9) return pine();
    if (i % 240 === 9 || i % 240 === 33)
      return [random() * 2 - 1, 0, Math.floor(random() * 9), BIRD];
    // ridgelines, one behind the other; the shader raises them into mountains
    const row = random() < 0.86 ? Math.floor(random() * 25) : 25 + Math.floor(random() * 11);
    const z = -3.1 + (row / 36) * 4.3;
    if (random() < 0.68) return [(random() + random() - 1) * 2.1, 0, z, 0.6];
    return [(random() * 2 - 1) * (4.4 - (z + 3) * 0.42), 0, z, 0.5];
  });

  /* ---------- 27 small cubes, knocked apart or whole; the middle one stands out ---------- */
  const HALF = 0.27;
  function onCube(i) {
    const along = (hash(i, 3) - 0.5) * 2 * HALF;
    if (hash(i, 5) < 0.34) {
      const face = HALF * (hash(i, 9) < 0.5 ? 1 : -1);
      const p = [(hash(i, 7) - 0.5) * 2 * HALF, (hash(i, 8) - 0.5) * 2 * HALF, face];
      return [p[i % 3], p[(i + 1) % 3], p[(i + 2) % 3]];
    }
    const edge = (i * 7) % 12;
    const a = edge % 4 < 2 ? HALF : -HALF;
    const b = edge % 2 ? HALF : -HALF;
    if (edge < 4) return [along, a, b];
    return edge < 8 ? [a, along, b] : [a, b, along];
  }
  const cubes = (broken) =>
    shape((i) => {
      const cube = i % 27;
      const at = [(cube % 3) - 1, (Math.floor(cube / 3) % 3) - 1, Math.floor(cube / 9) - 1];
      const look = at.every((v) => v === 0) ? ACCENT : 0.4 + hash(i, 2) * 0.6;
      let [x, y, z] = onCube(i);
      if (!broken) return [x + at[0] * 0.6, y + at[1] * 0.6, z + at[2] * 0.6, look];
      const [a, b] = [hash(cube, 1) * 5, hash(cube, 2) * 5];
      [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      [x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
      const far = 1.15 + hash(cube, 4) * 0.75;
      const stray = (n) => (hash(cube, n) - 0.5) * 0.6;
      x += at[0] * far + stray(6);
      y += at[1] * far * 0.8 + stray(7);
      return [x, y, z + at[2] * far + stray(8), look];
    });
  shapes[BROKEN] = await cubes(true);
  shapes[WHOLE] = await cubes(false);

  /* ---------- a problem split into smaller and smaller ones ---------- */
  const nodes = [];
  (function grow(at, level, parent) {
    nodes.push({ at, level, parent });
    if (level === 4) return;
    for (const side of [-1, 1]) {
      const x = at[0] + (side * 0.88) / 2 ** level;
      const depth = ((level % 2 ? side : -side) * 0.26) / (level + 1) ** 0.4;
      grow([x, at[1] - 0.5, at[2] + depth], level + 1, at);
    }
  })([0, 1.02, 0], 0, null);
  shapes[TREE] = await shape((i) => {
    const node = pick(nodes);
    if (i % 2 || !node.parent) {
      const { at, level } = i % 9 === 0 ? nodes[0] : node;
      return [...onBall(at, [0.2, 0.12, 0.085, 0.06, 0.045][level]), level ? 0.9 : ACCENT];
    }
    const u = random();
    return [...node.at.map((v, k) => mix(node.parent[k], v, u)), 0.42];
  });

  /* ---------- three rings that hold each other ---------- */
  shapes[RINGS] = await shape((i) => {
    const ring = i % 3;
    const [out, z] = around(0.085);
    const [x, y] = around(0.78 + out);
    const [px, pz] = [x * 0.62 + z * 0.78, z * 0.62 - x * 0.78];
    const turn = (ring * TAU) / 3 + 0.52;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const look = ring ? 0.45 + random() * 0.5 : ACCENT;
    return [px * c - y * s + c * 0.42, px * s + y * c + s * 0.42, pz, look];
  });

  /* ---------- a rocket in parts, pointing up; the shader flies it ---------- */
  const bright = () => 0.4 + random() * 0.5;
  function booster() {
    const kind = random();
    if (kind < 0.62) {
      const band = random() < 0.2;
      const y = band ? pick([-1, -0.62, -0.3, -0.03]) + random() * 0.012 : -1 + random() * 0.98;
      const seam = random() < 0.16 ? (Math.floor(random() * 8) / 8) * TAU : undefined;
      const [x, z] = around(0.24, seam);
      return [x, y, z, PART + (band ? 0.98 : bright())];
    }
    if (kind < 0.74) {
      const u = random();
      const [x, z] = around(0.1 + u * 0.09); // the engine bell
      return [x, -1 - u * 0.15, z, PART + 0.8];
    }
    const u = random(); // a fin
    const edge = random() < 0.4;
    const v = edge ? Math.round(random()) : random();
    const [x, z] = around(0.24 + u * 0.26, (Math.floor(random() * 4) / 4) * TAU + 0.5);
    return [x, mix(-1.12, -0.56 - u * 0.34, v), z, PART + (edge ? 0.98 : 0.5)];
  }
  function upperStage() {
    if (random() < 0.16) {
      const u = random();
      const [x, z] = around(0.05 + u * 0.09);
      return [x, 0.01 - u * 0.15, z, PART + 1.85];
    }
    const band = random() < 0.24;
    const y = band ? pick([0.01, 0.17, 0.47]) + random() * 0.012 : random() * 0.5;
    const [x, z] = around(0.2);
    return [x, y, z, PART + 1 + (band ? 0.98 : bright())];
  }
  function nose() {
    const h = random();
    const seam = random() < 0.16;
    let r = 0.25;
    if (h < 0.12) r = 0.2 + (h / 0.12) * 0.05;
    else if (h > 0.45) r *= Math.sqrt(Math.max(0, 1 - ((h - 0.45) / 0.55) ** 2));
    const [x, z] = around(r, seam ? (either() * TAU) / 4 + either() * 0.02 : undefined);
    return [x, 0.5 + h * 0.72, z, PART + (x < 0 ? 2 : 3) + (seam ? 0.98 : bright())];
  }
  function satellite() {
    const kind = random();
    if (kind < 0.34) {
      const s = [random() * 2 - 1, random() * 2 - 1, either()];
      const o = Math.floor(random() * 3);
      const y = 0.8 + s[(o + 1) % 3] * 0.1;
      return [s[o] * 0.075, y, s[(o + 2) % 3] * 0.075, PART + 4.9];
    }
    if (kind < 0.88) {
      let [u, v] = [random(), random()]; // a solar panel, with its grid
      if (random() < 0.25) u = Math.round(u * 5) / 5;
      else if (random() < 0.33) v = Math.round(v * 2) / 2;
      const x = either() * (0.1 + u * 0.09);
      return [x, 0.8 + (v - 0.5) * 0.17, 0, PART + 4.3 + random() * 0.2];
    }
    const r = Math.sqrt(random()) * 0.085;
    const [x, z] = around(r);
    return [x, 0.965 - r * r * 4, z, PART + 4.98];
  }
  shapes[ROCKET] = await shape((i) => {
    const turn = i % 20;
    if (turn < 7) return booster();
    if (turn < 11) return upperStage();
    if (turn < 15) return nose();
    if (turn < 17) return satellite();
    const [x, z] = around(Math.sqrt(random())); // the two flames
    return [x, random() ** 1.3, z, PART + (turn === 19 ? 6 : 5) + 0.6 + random() * 0.38];
  });

  /* ---------- every turn a little wider and higher ---------- */
  shapes[SPIRAL] = await shape((i) => {
    if (i % 14 === 0) return [...onBall([1.02, 1.12, 0], 0.13), ACCENT];
    const u = Math.sqrt(random());
    const [x, z] = around(0.16 + u * 0.86, u * 5 * TAU);
    return [x, -1.05 + u * 2.1 + (random() - 0.5) * 0.15, z, 0.3 + u * 0.7];
  });

  /* ---------- a neural network ---------- */
  const layers = [4, 7, 9, 7, 3].map((size, layer) =>
    Array.from({ length: size }, (_, k) => {
      const [y, z] = around(size > 4 ? 0.95 : 0.6, (k / size) * TAU + layer);
      return [(layer - 2) * 0.92, y, z];
    }),
  );
  shapes[NETWORK] = await shape((i) => {
    if (i % 5 < 2) {
      const node = pick(layers.flat());
      return [...onBall(node, 0.075), layers[4].includes(node) ? ACCENT : 0.95];
    }
    const layer = Math.floor(random() * 4);
    const [from, to, part] = [pick(layers[layer]), pick(layers[layer + 1]), random()];
    return [...from.map((v, k) => mix(v, to[k], part)), WIRE + (layer + part) / 4];
  });

  /* ---------- a jigsaw of 4 x 3 pieces ---------- */
  const [WIDE, TALL, SIDE] = [4, 3, 0.62];
  const knob = (n) => (hash(n, 21) < 0.5 ? 1 : -1); // points out of the piece, or into it
  function pieceEdge(t, way) {
    if (!way) return [t, 0];
    if (t < 0.32) return [(t / 0.32) * 0.4, 0];
    if (t > 0.68) return [0.6 + ((t - 0.68) / 0.32) * 0.4, 0];
    const a = -2.2 + ((t - 0.32) / 0.36) * 4.4;
    return [0.5 + Math.sin(a) * 0.124, way * (0.073 + Math.cos(a) * 0.124)];
  }
  function inPiece(x, y, [right, up, left, down]) {
    const near = (cx, cy) => (x - cx) ** 2 + (y - cy) ** 2 < 0.0154;
    const knobs = [
      [right, near(1.073, 0.5), near(0.927, 0.5)],
      [up, near(0.5, 1.073), near(0.5, 0.927)],
      [left, near(-0.073, 0.5), near(0.073, 0.5)],
      [down, near(0.5, -0.073), near(0.5, 0.073)],
    ];
    if (knobs.some(([way, outside]) => way > 0 && outside)) return true;
    const inBox = x > 0 && x < 1 && y > 0 && y < 1;
    return inBox && !knobs.some(([way, , inside]) => way < 0 && inside);
  }
  shapes[JIGSAW] = await shape((i) => {
    const n = i % (WIDE * TALL);
    const [col, row] = [n % WIDE, Math.floor(n / WIDE)];
    const ways = [
      col < WIDE - 1 ? knob(n) : 0,
      row < TALL - 1 ? knob(n + 50) : 0,
      col ? -knob(n - 1) : 0,
      row ? -knob(n - WIDE + 50) : 0,
    ];
    const outline = i % 5 < 2;
    let x;
    let y;
    if (outline) {
      const side = Math.floor(random() * 4);
      const [t, out] = pieceEdge(random(), ways[side]);
      if (side % 2) [x, y] = [t, side === 1 ? 1 + out : -out];
      else [x, y] = [side === 0 ? 1 + out : -out, t];
    } else {
      do [x, y] = [random() * 1.5 - 0.25, random() * 1.5 - 0.25];
      while (!inPiece(x, y, ways));
    }
    const at = [(col + x - WIDE / 2) * SIDE, (row + y - TALL / 2) * SIDE];
    return [...at, (random() - 0.5) * 0.1, PIECE + n + (outline ? 0.94 : 0.36)];
  });

  /* ---------- the badge, 2.4 units tall: strap, edge, and the four qualities in small ---------- */
  const smallRocket = (k) => {
    const [x, y, code] = [shapes[ROCKET][k], shapes[ROCKET][k + 1], shapes[ROCKET][k + 3] - PART];
    const flame = code >= 5;
    const [px, py] = flame ? [x * 0.2, -1.1 - y * 0.6] : [x, y];
    return [px * 0.9 + py * 0.42, py * 0.9 - px * 0.42, flame ? ACCENT : 0.8];
  };
  const small = (n) => {
    const k = Math.floor(random() * count) * 4;
    if (n === 2) return smallRocket(k);
    const from = shapes[[JIGSAW, RINGS, ROCKET, SPIRAL][n]];
    return [from[k], from[k + 1], n ? from[k + 3] : from[k + 3] % 1];
  };
  shapes[BADGE] = await shape((i) => {
    const [halfWide, halfTall] = [0.82, 1.2];
    const turn = i % 10;
    if (turn === 0) return [(random() - 0.5) * 0.17, 1.24 + random() * 1.5, 0, ACCENT];
    if (turn < 3) {
      if (random() < 0.4) return [(random() * 2 - 1) * halfWide, either() * halfTall, 0, 0.9];
      return [either() * halfWide, (random() * 2 - 1) * halfTall, 0, 0.9];
    }
    if (turn < 9) {
      const n = i % 4;
      const [x, y, look] = small(n);
      return [(n % 2 ? 0.38 : -0.38) + x * 0.2, (n < 2 ? 0.28 : -0.42) + y * 0.2, 0, look];
    }
    return [(random() * 2 - 1) * halfWide, (random() * 2 - 1) * halfTall, 0, 0.3];
  });

  return shapes;
}
