// The small WebGL2 renderer behind the tools keyboard: rounded blocks, three flat tones of light, one
// hard shadow and an ink outline, so it looks drawn like the rest of the site. No 3D library.

/* ---------- vectors and matrices (column-major) ---------- */
export const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((x) => x / length);
};
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const matrix = (...columns) => new Float32Array(columns.flat());

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
export function perspective(fov, aspect, near, far) {
  const t = 1 / Math.tan(fov / 2);
  const d = near - far;
  return matrix(
    [t / aspect, 0, 0, 0],
    [0, t, 0, 0],
    [0, 0, (far + near) / d, -1],
    [0, 0, (2 * far * near) / d, 0],
  );
}
function orthographic(size, near, far) {
  const d = far - near;
  return matrix(
    [1 / size, 0, 0, 0],
    [0, 1 / size, 0, 0],
    [0, 0, -2 / d, 0],
    [0, 0, -(far + near) / d, 1],
  );
}
export function lookAt(eye, target) {
  const z = unit(eye.map((v, i) => v - target[i]));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return matrix(
    [x[0], y[0], z[0], 0],
    [x[1], y[1], z[1], 0],
    [x[2], y[2], z[2], 0],
    [-dot(x, eye), -dot(y, eye), -dot(z, eye), 1],
  );
}
/** Position, then turn (y), tilt (x) and roll (z), then size. */
export function pose([x, y, z], [tilt, turn, roll] = [0, 0, 0], s = 1) {
  const [a, b] = [Math.cos(tilt), Math.sin(tilt)];
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  const [e, f] = [Math.cos(roll), Math.sin(roll)];
  return matrix(
    [s * (c * e + d * b * f), s * a * f, s * (c * b * f - d * e), 0],
    [s * (d * b * e - c * f), s * a * e, s * (d * f + c * b * e), 0],
    [s * d * a, -s * b, s * c * a, 0],
    [x, y, z, 1],
  );
}

/* ---------- geometry ---------- */
const STEPS = 7; // points per rounded corner

/** A rounded block built from stacked outlines. `rings` are [height, inset] from bottom to top;
    `dish` sinks the middle of the top, like a real keycap. Vertices: position, normal, outline. */
export function block(halfX, halfZ, radius, rings, dish = 0) {
  const data = [];
  const last = rings.length - 1;
  const outlines = rings.map(([y, inset]) => {
    const r = Math.max(0.02, radius - inset * 0.6);
    const points = [];
    for (let corner = 0; corner < 4; corner++) {
      const sx = [1, -1, -1, 1][corner];
      const sz = [1, 1, -1, -1][corner];
      for (let i = 0; i <= STEPS; i++) {
        const angle = ((corner + i / STEPS) * Math.PI) / 2;
        const [ox, oz] = [Math.cos(angle), Math.sin(angle)];
        const at = [sx * (halfX - inset - r) + ox * r, y, sz * (halfZ - inset - r) + oz * r];
        points.push({ at, ox, oz });
      }
    }
    return points;
  });
  // which way the ink outline grows from a point
  const grow = (p, k) => unit([p.ox, k === 0 ? -1 : k === last ? 1 : 0.25, p.oz]);
  const triangle = (a, b, c) => {
    const side = (q) => q[0].map((v, i) => v - a[0][i]);
    const outward = dot(cross(side(b), side(c)), a[1]) > 0;
    (outward ? [a, b, c] : [a, c, b]).forEach((q) => data.push(...q.flat()));
  };

  for (let k = 0; k < last; k++) {
    const rise = rings[k + 1][0] - rings[k][0];
    const lean = rings[k + 1][1] - rings[k][1];
    const vertex = (ring, i) => {
      const p = outlines[ring][i];
      return [p.at, unit([p.ox * rise, lean, p.oz * rise]), grow(p, ring)];
    };
    outlines[k].forEach((_, i) => {
      const j = (i + 1) % outlines[k].length;
      triangle(vertex(k, i), vertex(k, j), vertex(k + 1, i));
      triangle(vertex(k, j), vertex(k + 1, j), vertex(k + 1, i));
    });
  }
  const lid = (k, up) => {
    const normal = [0, up, 0];
    const middle = [[0, rings[k][0] - (up > 0 ? dish : 0), 0], normal, normal];
    const rim = outlines[k].map((p) => [p.at, normal, grow(p, k)]);
    rim.forEach((point, i) => triangle(middle, point, rim[(i + 1) % rim.length]));
  };
  lid(0, -1);
  lid(last, 1);
  return new Float32Array(data);
}

/* ---------- shaders ---------- */
const VERTEX = `#version 300 es
in vec3 position; in vec3 normal; in vec3 grow;
uniform mat4 camera, model, light;
uniform float outline;
uniform vec2 face;   // half size of a keycap's top
uniform vec4 cell;   // its picture: x, y, width, height
out vec3 vNormal, vWorld; out vec4 vShadow; out vec2 vPicture; out float vUp;
void main() {
  vec4 world = model * vec4(position + grow * outline, 1.);
  vWorld = world.xyz;
  vNormal = mat3(model) * normal;
  vShadow = light * world;
  vUp = normal.y;
  vPicture = cell.xy + (position.xz / (2. * face) + .5) * cell.zw;
  gl_Position = camera * world;
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vNormal, vWorld; in vec4 vShadow; in vec2 vPicture; in float vUp;
uniform vec3 color, ink, glow, sun;
uniform float kind;  // 0 plain, 1 outline, 2 shadow on the page, 3 with a picture, 4 dark base
uniform float lit, dim;
uniform vec4 ripple; // x, z, radius, strength
uniform sampler2D pictures; uniform sampler2DShadow shadows;
out vec4 result;
float sunlight() {
  vec3 s = vShadow.xyz * .5 + .5;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.;
  float sum = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 shift = vec2(i & 1, i >> 1) - .5;
    sum += texture(shadows, vec3(s.xy + shift / 2048., s.z - .0022));
  }
  return sum * .25;
}
void main() {
  if (kind == 1.) { result = vec4(ink, 1.); return; }
  float light = sunlight();
  if (kind == 2.) { result = vec4(0., 0., 0., (1. - light) * .2); return; }
  float facing = dot(normalize(vNormal), sun);
  float tone = .62 + .2 * smoothstep(.12, .18, facing) + .18 * smoothstep(.66, .72, facing);
  tone = mix(min(tone, .66), tone, light);
  vec3 c = mix(color, glow, vUp > .9 ? 0. : lit * .75);
  if (kind == 3. && vUp > .9) {
    vec4 picture = texture(pictures, vPicture);
    c = c * (1. - picture.a) + picture.rgb;
  }
  c *= tone;
  float ring = abs(length(vWorld.xz - ripple.xy) - ripple.z);
  c = mix(c, glow, (1. - smoothstep(0., .55, ring)) * ripple.w * (kind == 4. ? 1. : .55));
  result = vec4(c * (1. - .58 * dim), 1.);
}`;
const DEPTH_VERTEX = `#version 300 es
in vec3 position; uniform mat4 model, light;
void main() { gl_Position = light * model * vec4(position, 1.); }`;
const DEPTH_FRAGMENT = `#version 300 es
precision lowp float; void main() {}`;

function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  const add = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  };
  add(gl.VERTEX_SHADER, vertex);
  add(gl.FRAGMENT_SHADER, fragment);
  ['position', 'normal', 'grow'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shaders do not run here');
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

const SHADOW_SIZE = 2048;
const SUN = unit([-0.55, 1, 0.38]);
const SUN_AT = SUN.map((v) => v * 20);
const SUN_VIEW = multiply(orthographic(8.5, 1, 40), lookAt(SUN_AT, [0, 1, 0]));

/** Throws when the browser has no WebGL2, so the caller can keep the plain list. */
export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('No WebGL2');
  const paint = createProgram(gl, VERTEX, FRAGMENT);
  const depth = createProgram(gl, DEPTH_VERTEX, DEPTH_FRAGMENT);

  const mesh = (data) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
    }
    return { array, count: data.length / 9 };
  };

  const shadowMap = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowMap);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadowPass = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowPass);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
  gl.drawBuffers([gl.NONE]);

  const pictures = gl.createTexture();
  // the page itself, only there to catch the shadow
  const page = {
    mesh: mesh(
      block(30, 30, 1, [
        [-1, 0],
        [0, 0],
      ]),
    ),
    at: pose([0, 0, 0]),
    color: [0, 0, 0],
  };

  return {
    mesh,
    setPictures(source) {
      gl.bindTexture(gl.TEXTURE_2D, pictures);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    },
    /** items: { mesh, at (matrix), color, kind, scale, lit, dim, face, cell } */
    draw(items, { camera, ink, glow, ripple, line }) {
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      // 1. what the sun sees
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowPass);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth.program);
      gl.uniformMatrix4fv(depth.uniforms.light, false, SUN_VIEW);
      for (const item of items) {
        gl.uniformMatrix4fv(depth.uniforms.model, false, item.at);
        gl.bindVertexArray(item.mesh.array);
        gl.drawArrays(gl.TRIANGLES, 0, item.mesh.count);
      }

      // 2. what the visitor sees
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = paint.uniforms;
      gl.useProgram(paint.program);
      gl.uniformMatrix4fv(u.camera, false, camera);
      gl.uniformMatrix4fv(u.light, false, SUN_VIEW);
      gl.uniform3fv(u.sun, SUN);
      gl.uniform3fv(u.ink, ink);
      gl.uniform3fv(u.glow, glow);
      gl.uniform4fv(u.ripple, ripple);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.uniform1i(u.shadows, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pictures);
      gl.uniform1i(u.pictures, 0);
      const one = (item, kind, outline) => {
        gl.uniform1f(u.kind, kind);
        gl.uniform1f(u.outline, outline);
        gl.uniformMatrix4fv(u.model, false, item.at);
        gl.uniform3fv(u.color, item.color);
        gl.uniform1f(u.lit, item.lit ?? 0);
        gl.uniform1f(u.dim, item.dim ?? 0);
        gl.uniform2fv(u.face, item.face ?? [1, 1]);
        gl.uniform4fv(u.cell, item.cell ?? [0, 0, 0, 0]);
        gl.bindVertexArray(item.mesh.array);
        gl.drawArrays(gl.TRIANGLES, 0, item.mesh.count);
      };
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      one(page, 2, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      for (const item of items) one(item, item.kind ?? 0, 0);
      // the outline: the same blocks a little bigger, only their far sides, in ink
      gl.cullFace(gl.FRONT);
      for (const item of items) one(item, 1, line / (item.scale ?? 1));
    },
  };
}
