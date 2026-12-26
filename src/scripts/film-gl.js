// Draws the About film with WebGL2: a cloud of points on its way from one picture to another, with
// drifting lights behind it and sparks from the cursor in front. about-film.js decides what to show.
import { FRAGMENT, VERTEX } from './film-shaders.js';
import { NUMBER, createShapes } from './film-shapes.js';
import { createNumber } from './film-numbers.js';

// one rainbow for everything (dark theme, light theme), and the part of it each picture uses:
// where it starts, how much of it, and in which direction it runs across the picture
const RAINBOW = {
  dark: ['#ff8a5c', '#ffd452', '#86f2b0', '#62cfff', '#b194ff', '#ff86c8'],
  light: ['#c0492a', '#a87400', '#1f7a55', '#1f6fa8', '#6746c4', '#b83a80'],
};
const PALETTE = [
  [0.5, 0.62, 0.12, 1], // land
  [0.8, 0.6, 0.6, 0.8], // broken
  [0.34, 0.5, 0.5, 0.9], // whole
  [0.98, 0.86, 0.62, 0.1], // number
  [0.62, -0.55, 0.15, 1], // tree
  [0.42, 0.6, 1, 0.3], // rings
  [0.5, 0.36, 0.2, 1], // rocket
  [0.12, 0.9, 0.1, 1], // spiral
  [0.36, 0.62, 1, 0.3], // network
  [0, 1, 0.8, 0.8], // badge
  [0.95, 1, 0.8, 0.6], // jigsaw
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

async function createProgram(gl) {
  const program = gl.createProgram();
  const add = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  };
  add(gl.VERTEX_SHADER, VERTEX);
  add(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.linkProgram(program);
  // compiling takes a while: where the browser can do it aside, wait without freezing the page
  const aside = gl.getExtension('KHR_parallel_shader_compile');
  while (
    aside &&
    !gl.isContextLost() &&
    !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)
  )
    await new Promise((resolve) => setTimeout(resolve, 30));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shaders do not run here');
  return program;
}

/** Throws when the browser has no WebGL2. sparks: [x, y, hue, life] each, filled by cursor.js. */
export async function createFilm(canvas, sparks) {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) throw new Error('No WebGL2');
  const small = matchMedia('(max-width: 860px)').matches;
  const count = small ? 14000 : 36000;
  const lights = small ? 260 : 700;
  const program = await createProgram(gl);
  gl.useProgram(program);
  const uniform = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniform[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }

  await document.fonts.load('700 40px Poppins'); // the numbers are made of it
  const number = createNumber(count);
  const shapes = await createShapes(count);
  shapes[NUMBER] = number.data;

  const buffer = (data, use = gl.STATIC_DRAW) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, use);
    return b;
  };
  const buffers = shapes.map((data) => buffer(data));
  const sparkBuffer = buffer(sparks, gl.DYNAMIC_DRAW);
  const seeds = buffer(new Float32Array(count).map(() => Math.random()));
  const drifting = new Float32Array(lights * 4);
  for (let i = 0; i < lights; i++) {
    const near = i % 10 === 9; // a few are close to the camera, large and blurred
    const z = near ? 1.5 + Math.random() * 2 : -3 + Math.random() * 4;
    const at = [(Math.random() - 0.5) * 11, (Math.random() - 0.5) * 6, z, Math.random()];
    drifting.set(at, i * 4);
  }
  const lightBuffer = buffer(drifting);

  const inputs = (from, to) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const use = (name, b, parts) => {
      const at = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, parts, gl.FLOAT, false, 0, 0);
    };
    use('from', from, 4);
    use('to', to, 4);
    use('seed', seeds, 1);
    return array;
  };
  const lightInputs = inputs(lightBuffer, lightBuffer);
  const sparkInputs = inputs(sparkBuffer, sparkBuffer);
  const journeys = new Map();
  function journey(from, to) {
    const key = `${from} ${to}`;
    if (!journeys.has(key)) journeys.set(key, inputs(buffers[from], buffers[to]));
    return journeys.get(key);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let light = false;
  function readTheme() {
    light = document.documentElement.dataset.theme === 'light';
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    gl.uniform3fv(uniform.accent, rgb(accent));
    gl.uniform3fv(uniform.snow, rgb(light ? '#3d4660' : '#ffffff'));
    gl.uniform3fv(uniform.spec, RAINBOW[light ? 'light' : 'dark'].flatMap(rgb));
    gl.uniform1f(uniform.boost, light ? 1 : 0);
  }
  readTheme();

  let slow = 0;
  let sharpness = 2;
  let drawn = count;
  /** On a slow device: first fewer pixels, then fewer points. */
  function pace(dt) {
    slow = slow * 0.95 + (dt > 0.026 ? 0.05 : 0);
    if (slow < 0.6) return;
    slow = 0;
    if (sharpness > 1) sharpness -= 0.5;
    else drawn = Math.max(count * 0.3, drawn * 0.7);
  }

  return {
    readTheme,
    number,
    /** from, to: { shape, age }; part: 0 to 1 between them; the rest is described at each use. */
    draw({ dt, time, from, to, part, view, place, cursor, rush, halo, fade }) {
      pace(dt);
      const density = Math.min(devicePixelRatio || 1, sharpness);
      const { clientWidth, clientHeight } = canvas;
      const [width, height] = [clientWidth, clientHeight].map((v) => Math.round(v * density));
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const upright = clientWidth <= 860 && height > width;
      const counting = from.shape === NUMBER || to.shape === NUMBER;
      if (counting && number.flow(dt)) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[NUMBER]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, number.data);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparks);

      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniform.time, time);
      gl.uniform1f(uniform.aspect, width / height);
      gl.uniform1f(uniform.density, density);
      gl.uniform1f(uniform.size, upright ? 1.6 * Math.max(1, clientWidth / 430) : 2.3);
      // on dark, points that overlap add up and glow; numbers less, to stay readable
      gl.uniform1f(uniform.glow, light ? 0 : counting ? 0.18 : 0.42);
      gl.uniform1f(uniform.rush, rush); // how far the lights have drifted
      gl.uniform1f(uniform.stir, cursor.stir);
      gl.uniform2f(uniform.pointer, cursor.x, cursor.y);
      gl.uniform3f(uniform.shock, cursor.shock.x, cursor.shock.y, cursor.shock.age);
      gl.uniform4fv(uniform.wake, cursor.wake);

      gl.uniform1f(uniform.fade, 1);
      gl.uniform1f(uniform.kind, 1);
      gl.uniform4f(uniform.view, cursor.leanX, cursor.leanY, 1, 1);
      gl.bindVertexArray(lightInputs);
      gl.drawArrays(gl.POINTS, 0, lights);
      gl.uniform1f(uniform.kind, 2);
      gl.bindVertexArray(sparkInputs);
      gl.drawArrays(gl.POINTS, 0, sparks.length / 4);

      gl.uniform1f(uniform.kind, 0);
      gl.uniform1f(uniform.fade, fade);
      gl.uniform1f(uniform.halo, halo);
      gl.uniform1f(uniform.part, part);
      gl.uniform1f(uniform.swirl, from.shape === to.shape ? 0 : 1);
      gl.uniform1i(uniform.here, from.shape);
      gl.uniform1i(uniform.next, to.shape);
      gl.uniform1f(uniform.sinceHere, from.age);
      gl.uniform1f(uniform.sinceNext, to.age);
      gl.uniform4fv(uniform.hereW, PALETTE[from.shape]);
      gl.uniform4fv(uniform.nextW, PALETTE[to.shape]);
      gl.uniform4fv(uniform.view, view); // tilt, turn, size, fit
      gl.uniform2fv(uniform.place, place);
      gl.bindVertexArray(journey(from.shape, to.shape));
      gl.drawArrays(gl.POINTS, 0, Math.floor(drawn));
    },
  };
}
