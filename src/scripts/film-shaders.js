// The two WebGL programs' source for the About film. The numbers compared with id, here and next are
// the pictures of film-shapes.js, and the look codes (30, 40, ...) are explained there too.
export const VERTEX = `#version 300 es
in vec4 from, to; in float seed;
uniform float kind;              // 0 the picture, 1 drifting lights, 2 sparks from the cursor
uniform float swirl, part, time, aspect, density, size, rush, stir;
uniform int here, next;          // which picture we are leaving and reaching
uniform vec4 view;               // tilt, turn, zoom, fit
uniform vec2 place, pointer;
uniform vec3 shock;              // x, y, seconds since the click
uniform vec3 accent, spec[6];     // the shared rainbow, round and round
uniform vec4 hereW, nextW;       // each picture's part of it: start, width, direction
uniform vec4 wake[8];            // where the cursor has been, and which way it was going
uniform vec3 snow;
uniform float halo;              // how far the badge's points have let go
uniform float sinceHere, sinceNext; // seconds each picture has been on screen
out float vAlpha; out vec3 vColor; out float vSoft;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float ridge(vec2 p) {
  float h = 0., a = .62, f = .8;
  for (int i = 0; i < 5; i++) {
    h += a * pow(1. - abs(noise(p * f + vec2(7, 3)) * 2. - 1.), 1.6);
    a *= .48; f *= 2.05;
  }
  return h;
}
vec3 spectrum(float t) {
  t = fract(t) * 6.; int i = int(t);
  return mix(spec[i % 6], spec[(i + 1) % 6], smoothstep(0., 1., fract(t)));
}
mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// set by alive(): a colour of its own, how much a part has gone, how much it is snow
float tint, hidden, pale;

// every picture moves in its own way
vec4 alive(vec4 p, int id, float s) {
  tint = -1.; hidden = 0.; pale = 0.;
  bool hot = p.w > 1.5 && p.w < 2.5;
  if (id == 0) {                 // the foothills
    bool wide = aspect > 1.;
    vec3 home = vec3(wide ? 1.2 : .1, 0., 0.);
    if (hot) { p.x += home.x; p.y += .04 * sin(time * .5); return p; }
    if (p.w >= 30.) {
      float what = floor(p.w - 30.), f = fract(p.w);
      if (what < .5) {           // the river comes down from the snow and widens
        float u = fract(f + time * .05), z = mix(-1.5, 1.35, u), w = .015 + .3 * u * u;
        p = vec4(home.x + sin(z * 2.4 + .6) * .34 * (.4 + u) + p.x * w, -.7 + .012 * sin(p.x * 9. + time * 3.), z, 1.);
        tint = .47 + .1 * u; p.w = .5 + .6 * smoothstep(.12, 0., abs(fract(u * 5. - time * .3) - .5) - .1);
      } else if (what < 1.5) {   // pines, moving a little in the wind
        p.x += home.x + .03 * p.y * sin(time * 1.4 + p.z * 5. + p.x * 2.); p.y -= .74; tint = .36 + p.y * .08; p.w = f;
      } else {                   // birds
        float n = p.z, t = fract(time * .035 + n * .013), row = ceil(n / 2.), side = mod(n, 2.) * 2. - 1.;
        vec2 at = vec2(-2.6 + t * 5.4 - row * .2, .92 + row * .11 * side + .1 * sin(t * 9.));
        p = vec4(at + vec2(p.x * .085, abs(p.x) * (.045 + .04 * sin(time * 6. + n * 1.7))), -.6, 1.2); pale = 1.;
        hidden = 1. - smoothstep(0., .1, t) * smoothstep(1., .9, t);
      }
      return p;
    }
    if (p.w > .55) p.x += home.x;
    float back = smoothstep(0., 1., (.55 - p.z) / 2.2), far = (p.x - home.x) / (wide ? 1. : .8);
    float h = ridge(vec2(p.x * .8 + 3., p.z * .9 - time * .03));
    float peak = 1.25 * pow(max(0., 1. - abs(far + .05) / 1.05), 1.25) * smoothstep(-.4, -2.2, p.z)
               + .75 * pow(max(0., 1. - abs(far - 1.05) / .75), 1.2) * smoothstep(-.6, -2.4, p.z) + .55 * pow(max(0., 1. - abs(far + 1.2) / .8), 1.2) * smoothstep(-.6, -2.4, p.z);
    p.y = (h - .45) * (.1 + 1.15 * back) + peak * (.72 + .5 * h) - .74;
    pale = smoothstep(.02, .24, p.y + (h - .6) * .7) * smoothstep(-.7, -1.2, p.z);  // snow
    tint = .6 + p.y * .1 - (p.x - home.x) * .035; hidden = -1.5 * back;  // far away, but it is the main thing
    p.w = clamp(.3 + (h - .5) * .9 * back + .24 * back + pale * .55, .16, 1.35);
    return p;
  }
  if (id == 1) {                 // broken: the pieces drift
    p.xyz *= 1. + .07 * sin(time * 1.1 + floor(p.x * 1.4) + floor(p.y * 1.4) * 2.);
  } else if (id == 2) {          // rebuilt: a layer turns, then another
    float q = time * .7; int turn = int(floor(q)), axis = turn % 3;
    float layer = float((turn * 7 + turn / 3) % 3 - 1) * .6;
    float a = smoothstep(.1, .8, fract(q)) * 1.5708;
    if (abs(p[axis] - layer) < .3) {
      if (axis == 0) p.yz = rot(a) * p.yz; else if (axis == 1) p.xz = rot(a) * p.xz; else p.xy = rot(a) * p.xy;
    }
  } else if (id == 4) {          // the problem travels down into small steps
    if (!hot) p.w = min(1., p.w * .75 + .9 * smoothstep(.16, 0., abs(fract((1.1 - p.y) * .38 - time * .32) - .5)));
  } else if (id == 5) {          // rings: light runs round them
    float a = atan(p.y, p.x);
    if (!hot) p.w = .3 + .7 * smoothstep(.2, 1., sin(a * 2. - time * 2.2));
  } else if (id == 6) {          // a launch: climb, stage separation, second engine, nose opens, satellite
    int part = int(floor(p.w - 40.)); float glow = fract(p.w);
    s = mod(s, 15.); float back = 1. - smoothstep(13.4, 14.6, s);
    float sep = max(0., s - 2.7), rise = smoothstep(2.9, 4.6, s) * back, open = smoothstep(6.9, 8.1, s) * back;
    float bye = smoothstep(8.9, 10.3, s) * back, grow = smoothstep(9., 10.6, s) * back;
    tint = .74 + p.y * .16;
    if (part == 0) {
      float t = min(sep, 4.5);
      p.y += .5; p.xy = rot(-t * t * .13 * back) * p.xy; p.xz = rot(t * .5 * back) * p.xz; p.y -= .5;
      p.y -= (.16 * t + .24 * t * t) * back; p.x -= .05 * t * t * back;
      hidden = smoothstep(5., 6.6, s) * back;
      glow += .9 * exp(-pow((s - 2.75) / .16, 2.)) * smoothstep(-.5, 0., p.y);
    } else if (part == 1) {
      p.y -= bye * 1.5; hidden = bye;
      glow += .9 * exp(-pow((s - 2.75) / .16, 2.)) * smoothstep(.4, 0., p.y);
    } else if (part == 2 || part == 3) {
      float side = part == 2 ? -1. : 1., g = max(0., s - 7.5) * back;
      p.xy -= vec2(side * .2, .5); p.xy = rot(-side * (open * 1.05 + g * .35)) * p.xy; p.xy += vec2(side * (.2 + open * .16 + g * .2), .5 - g * g * .3);
      hidden = smoothstep(8.8, 10., s) * back; tint = .92 + (p.y - .5) * .2;
    } else if (part == 4) {
      float fold = smoothstep(9.6, 11., s) * back;
      vec3 q = p.xyz - vec3(0., .8, 0.);
      if (glow < .6) { float e = sign(q.x); q.x = e * (.1 + (abs(q.x) - .1) * (1. + 4.2 * fold)); tint = .5; glow = .8; }
      else { tint = .14; glow = 1.; }
      q *= 1. + grow * 1.15; q.xz = rot(grow * (time * .5)) * q.xz; q.yz = rot(grow * .35) * q.yz;
      p.xyz = q + vec3(0., .8 - grow * .22, 0.);
      hidden = 1. - smoothstep(6.8, 7.4, s) * back;
    } else {
      bool second = part == 6;
      float on = second ? smoothstep(3.2, 3.6, s) * (1. - smoothstep(6.4, 6.9, s)) : 1. - smoothstep(2.35, 2.65, s) + smoothstep(14.3, 14.9, s);
      float d = fract(p.y + time * (1.2 + seed * .7)), len = second ? .75 : 1.15;
      p.xz *= second ? .07 + d * .2 : .1 + d * .34; p.y = (second ? -.13 : -1.14) - d * len * (.35 + .65 * on);
      tint = .19 - d * .27; glow = glow * (1. - d * .85) + .25 * (1. - d); hidden = 1. - on;
    }
    if (part != 0 || rise == 0.) p.y -= rise * .5;
    p.xy = rot(-.42) * p.xy * 1.02;
    p.xy += .009 * vec2(sin(time * 43.), cos(time * 37.)) * (1. - smoothstep(6.4, 6.9, s)) + vec2(.05, .08) * sin(time * 1.3);
    p.w = min(glow, 1.4);
  } else if (id == 10) {         // jigsaw: piece by piece
    float n = floor(p.w - 10.), glow = p.w - 10. - n, at = .55 + .075 * mod(n * 5., 12.);
    vec2 home = (vec2(mod(n, 4.), floor(n / 4.)) - vec2(1.5, 1.)) * .62;
    float loose = 1. - smoothstep(at, at + .2, s);
    vec2 q = p.xy - home;
    q = rot(loose * (hash(vec2(n, 3.)) - .5) * 2.4) * q;
    p.xy = home * (1. + loose * .42) + q + loose * .1 * vec2(sin(time + n), cos(time * .8 + n * 2.));
    p.z += loose * (hash(vec2(n, 9.)) - .3) * 1.1;
    float click = exp(-pow((s - at - .21) / .07, 2.));
    p.w = min(1., glow + click * .7);
  } else if (id == 7) {          // spiral: always climbing
    p.xz = rot(time * .9) * p.xz;
  }
  return p;
}

void main() {
  if (kind > 1.5) {              // sparks thrown off by the cursor
    float life = from.w, big = step(.86, fract(seed * 31.));
    vAlpha = life * mix(.95, .28, big); vColor = spectrum(from.z); vSoft = big;
    gl_Position = life > 0. ? vec4(from.xy, 0., 1.) : vec4(9., 9., 9., 1.);
    gl_PointSize = density * mix(1.8 + 3.2 * seed, 16. + 14. * seed, big) * sqrt(life);
    return;
  }
  if (kind > .5) {               // drifting lights, near and far
    vec3 p = from.xyz;
    p.y = mod(p.y + 3. - (time * .06 + rush) * (.6 + from.w), 6.) - 3.;
    p.x += .2 * sin(time * .2 + seed * 40.);
    float away = 5.2 - p.z;
    vec2 q = p.xy * 2.75 / away; q.x /= aspect;
    q -= view.xy * (p.z + 4.) * .02;
    float near = smoothstep(1.2, 4., p.z);
    vAlpha = mix(.16 + .3 * pow(.5 + .5 * sin(time * (.6 + seed) + seed * 60.), 3.), .1, near);
    vColor = spectrum(seed + time * .02); vSoft = near;
    gl_Position = vec4(q, 0., 1.);
    gl_PointSize = density * mix(1.6 + 1.6 * seed, 16. + 26. * seed, near) * size / 2.5;
    return;
  }
  float k = clamp(part * 1.7 - seed * .7, 0., 1.);
  k = k * k * (3. - 2. * k);
  float flying = k * (1. - k) * 4. * swirl;
  vec4 a = alive(from, here, sinceHere); vec3 ownA = vec3(tint, hidden, pale);
  vec4 b = alive(to, next, sinceNext); vec3 ownB = vec3(tint, hidden, pale);
  if (halo > 0. && next == 9) {  // the badge is real now: its points let go and circle it
    float an = seed * 6.2832 + time * (.1 + .16 * fract(seed * 7.)), rad = 1.5 + .6 * pow(fract(seed * 13.), 2.);
    vec3 orbit = vec3(cos(an) * rad, sin(an) * rad * 1.02, .8 * sin(an * 2. + time * .3) + .3 * fract(seed * 5.));
    float go = clamp(halo * 1.8 - fract(seed * 3.) * .8, 0., 1.); go = go * go * (3. - 2. * go);
    b.xyz = mix(b.xyz, orbit, go); b.w = mix(min(b.w, 1.), .35 + .3 * sin(an * 3. + time), go);
  }
  vec3 p = mix(a.xyz, b.xyz, k), made = p;

  // between pictures: a vortex, with some points rushing past the camera
  float w = seed * 40. + time * .4;
  p += flying * vec3(sin(w * 3.1 + p.y * 2.), cos(w * 2.3 + p.x * 2.), sin(w * 1.7)) * (.3 + .6 * fract(seed * 91.));
  p.xy = rot(flying * 1.5 / (.55 + length(p.xy))) * p.xy;
  p.z += flying * 2.4 * pow(fract(seed * 17.), 3.);
  p += .014 * vec3(sin(time * .9 + seed * 90.), cos(time * .8 + seed * 70.), sin(time + seed * 50.));

  p.xz = rot(-view.y) * p.xz;
  p.yz = rot(view.x) * p.yz;
  p *= view.z;
  float away = max(.6, 5.2 - p.z);
  vec2 q = p.xy * 2.75 / away;
  q.x /= aspect;
  q = q * view.w + place;

  // the pointer parts the points and stirs them; a click blows a ring through them
  vec2 off = (q - pointer) * vec2(aspect, 1.);
  float r = length(off), touch = smoothstep(.36, 0., r);
  vec2 dir = off / (r + .001);
  vec2 push = dir * .1 * touch + vec2(-dir.y, dir.x) * touch * stir;
  vec2 ring = (q - shock.xy) * vec2(aspect, 1.);
  float d = length(ring), wave = exp(-pow((d - shock.z * 1.7) / .13, 2.)) * exp(-shock.z * 1.5);
  push += ring / (d + .001) * wave * .26 * (.4 + seed);
  vec2 drag = vec2(0.);          // carried along the way the cursor moves
  for (int i = 0; i < 8; i++) {
    vec2 o = (q - wake[i].xy) * vec2(aspect, 1.);
    drag += wake[i].zw * exp(-dot(o, o) / .03);
  }
  float pull = length(drag);
  push += drag / (1. + pull * 2.2) * (.45 + .9 * seed) + vec2(-drag.y, drag.x) * .35 * sin(seed * 40. + time * 2.);
  q += push * vec2(1. / aspect, 1.);

  float look = k < .5 ? a.w : b.w;
  bool hot = look > 1.5 && look < 2.5;
  float bright = min(look, 1.45);
  float shift = (seed - .5) * .16 + time * .025 + pull * .5;
  vec3 c = mix(spectrum(hereW.x + hereW.y * (dot(made.xy, hereW.zw) * .42 + .5) + shift),
               spectrum(nextW.x + nextW.y * (dot(made.xy, nextW.zw) * .42 + .5) + shift), k);
  int scene = k < .5 ? here : next;
  vec3 own = k < .5 ? ownA : ownB;
  if (own.x > -.5) {
    c = spectrum(own.x + 1. + (seed - .5) * .05 + pull * .4);
  } else if (hot && scene != 3) c = scene == 0 ? mix(spec[0], spec[1], clamp((made.y + .15) * .8, 0., 1.)) : mix(accent, c, .25);
  if (look >= 3.) {              // a wire of the network: a pulse runs along it
    float pulse = smoothstep(.86, 1., fract(look - 3. - time * .22 + seed * .1));
    bright = .22 + pulse; c = mix(c, accent, pulse);
  }
  // a band of light passes over every picture
  float band = smoothstep(.1, 0., abs(fract(q.x * .35 + q.y * .2 - time * .13) - .5));
  bright += band * .45 * float(!hot) + wave * .8 + touch * .3 + pull * 1.6;
  float fog = max(clamp(1.35 - away * .13, .18, 1.), hot ? .8 : 0.);
  vAlpha = mix(bright, .75, flying * .8) * fog;
  vColor = c;
  if (halo > 0. && next == 9)    // keep the circling lights off the words
    vAlpha *= mix(1., aspect > 1. ? smoothstep(-.12, .12, q.x) : smoothstep(-.42, -.2, q.y), halo);
  vColor = mix(vColor, snow, own.z * .85); vAlpha *= 1. - own.y;
  float close = smoothstep(3.4, 1.4, away);
  vSoft = close; vAlpha *= 1. - .75 * close;
  gl_Position = vec4(q, 0., 1.);
  float grain = size * density * (5.2 / away) * (.6 + .8 * pow(fract(seed * 37.), 2.));
  gl_PointSize = min(40. * density, max(1.2 * density, grain * (hot ? 1.25 : 1.) * (1. + band * .5 + wave + min(1., pull * 2.))));
}`;

export const FRAGMENT = `#version 300 es
precision mediump float;
in float vAlpha, vSoft; in vec3 vColor;
uniform float boost, fade, glow;
out vec4 result;
void main() {
  float r = length(gl_PointCoord - .5);
  float spot = mix(smoothstep(.5, .32, r), smoothstep(.5, .1, r) * .8, vSoft);
  float a = fade * spot * min(1., vAlpha * (1. + .25 * boost) + .06 * boost * (1. - vSoft));
  result = vec4(vColor * a, a * (1. - glow)); // on dark, overlapping points add up and glow
}`;
