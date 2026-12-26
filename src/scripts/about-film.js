// The About film's story: which picture and which words belong to every point of the scroll, and the
// loop that plays it. Loaded by about.js when the section is near.
import { createBadge } from './badge.js';
import { countUp } from './count-up.js';
import { createCursor } from './cursor.js';
import { createFilm } from './film-gl.js';
import { padNumber } from './film-numbers.js';
import {
  BADGE,
  BROKEN,
  JIGSAW,
  LAND,
  NETWORK,
  NUMBER,
  RINGS,
  ROCKET,
  SPIRAL,
  TREE,
  WHOLE,
  smooth,
} from './film-shapes.js';

// One stop per stretch of scroll. row: which line of the chapter's list it tells. view: how the
// picture is seen - tilt, turn, sway, size, and how far it sits right and up.
const NUMBER_VIEW = [0.02, -0.3, 0.05, 0.8, 0.38, 0.14];
export const STOPS = [
  { chapter: 0, shape: LAND, view: [0.16, 0, 0, 1.06, 0, 0.12] },
  { chapter: 1, shape: BROKEN, view: [0.35, 0.4, 0.1, 0.72, 0.44, 0.1] },
  { chapter: 2, shape: WHOLE, view: [0.5, 0.6, 0.24, 0.98, 0.48, 0.12] },
  { chapter: 3, row: 0, shape: NUMBER, view: NUMBER_VIEW },
  { chapter: 3, row: 1, shape: NUMBER, view: NUMBER_VIEW },
  { chapter: 3, row: 2, shape: NUMBER, view: NUMBER_VIEW },
  { chapter: 4, row: 0 }, // takes turns: see PICTURES
  { chapter: 4, row: 1, shape: RINGS, view: [0.4, 0.3, 0.2, 1, 0.44, 0.1] },
  { chapter: 4, row: 2, shape: ROCKET, view: [0.05, 0.2, 0.1, 1, 0.46, 0.12] },
  { chapter: 4, row: 3, shape: SPIRAL, view: [0.24, 0, 0.05, 0.95, 0.46, 0.08] },
  { chapter: 5, shape: NETWORK, view: [0.16, -0.35, 0.12, 0.82, 0.4, 0.14] },
  { chapter: 6, shape: BADGE, view: [0, 0, 0, 1, 0, 0] },
];
const LAST = STOPS.length - 1;
// Problem solving shows these one after another
const PICTURE_STOP = 6;
const PICTURES = [
  { shape: NETWORK, seconds: 2.7, view: [0.16, -0.3, 0.1, 0.84, 0.43, 0.12] },
  { shape: TREE, seconds: 2.7, view: [0.12, 0.3, 0.16, 0.95, 0.44, 0.1] },
  { shape: JIGSAW, seconds: 3.2, view: [-0.12, -0.28, 0.07, 0.92, 0.43, 0.12] },
];
const ENDING_SECONDS = 2; // each ending of the first heading
const BADGE_HEIGHT = 2.4; // of the badge made of points, in the film's own units
const NUMBER_TICK = 75; // ms between two readable numbers

/** Where a scroll position is in the story: 0 is the first stop, `last` the final one. */
export function sceneAt(scrolled, room, last = LAST) {
  return room > 0 ? Math.max(0, Math.min(1, scrolled / room)) * last : 0;
}
/** The chapter to read there, or -1 while the points are between two chapters. */
export function chapterAt(scene) {
  const [before, after] = [STOPS[Math.floor(scene)], STOPS[Math.ceil(scene)]];
  if (before.chapter === after.chapter) return before.chapter;
  const nearest = Math.round(scene);
  return Math.abs(scene - nearest) < 0.36 ? STOPS[nearest].chapter : -1;
}

const mixViews = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export async function playFilm(section, stage) {
  const chapters = [...stage.querySelectorAll('.chapter')];
  const cursor = createCursor(stage);
  const film = await createFilm(stage.querySelector('.film-points'), cursor.sparks);
  const badge = createBadge(stage);
  const room = () => section.offsetHeight - stage.offsetHeight;
  const scrolled = () => -section.getBoundingClientRect().top;

  let scene = sceneAt(scrolled(), room());
  let time = 0;

  /* ---------- the words ---------- */
  const marks = document.createElement('div');
  marks.className = 'film-marks';
  const marked = chapters.filter((chapter) => chapter.dataset.name);
  marked.forEach((chapter) => {
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('span');
    name.textContent = chapter.dataset.name;
    button.append(name);
    const stop = STOPS.findIndex((s) => s.chapter === chapters.indexOf(chapter));
    button.addEventListener('click', () =>
      scrollTo({ top: scrollY - scrolled() + (room() * stop) / LAST }),
    );
    marks.append(button);
  });
  stage.append(marks);

  let shownChapter = null;
  let shownRow = null;
  function showWords() {
    const now = chapterAt(scene);
    if (now !== shownChapter) {
      shownChapter = now;
      shownRow = null;
      chapters.forEach((chapter, i) => chapter.classList.toggle('on', i === now));
      stage.classList.toggle('busy', now > 1); // long words: small phones dim the picture
      if (now < 0) return;
      const current = marked.findLastIndex((chapter) => chapters.indexOf(chapter) <= now);
      [...marks.children].forEach((button, i) => {
        if (i === current) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
    }
    if (now < 0) return;
    const { chapter, row } = STOPS[Math.round(scene)];
    if (row === undefined || chapter !== now || row === shownRow) return;
    shownRow = row;
    const rows = [...chapters[now].querySelectorAll('.fact')];
    rows.forEach((fact, i) => fact.classList.toggle('now', i === row));
    if (STOPS[Math.round(scene)].shape === NUMBER) runNumber(rows[row]);
  }

  /** Counts a grade up in its row and, in giant points, beside it. */
  function runNumber(fact) {
    const { count, dec, suffix = '' } = fact.querySelector('[data-count]').dataset;
    const final = Number(count).toFixed(dec) + suffix;
    let drawn = 0;
    countUp(fact, (text, done) => {
      const now = performance.now();
      if (!fact.classList.contains('now') || (!done && now - drawn < NUMBER_TICK)) return;
      drawn = now;
      film.number.write(padNumber(text, final));
      if (done && shownChapter === 3) cursor.blow(stage.clientWidth > 860 ? 0.38 : 0, 0.2);
    });
  }

  const endings = [...stage.querySelectorAll('.ending')];
  let ending = 0;
  let endingAge = 0;
  function runEndings(dt) {
    if (scene > 0.6) {
      endingAge = 0;
      if (scene < 0.95 || !ending) return;
      ending = 0; // from the first one again next time
      endings.forEach((el, i) => el.classList.toggle('now', i === 0));
      return;
    }
    endingAge += dt;
    if (endingAge < ENDING_SECONDS) return;
    endingAge = 0;
    endings.forEach((el, i) => el.classList.toggle('gone', i === ending));
    ending = (ending + 1) % endings.length;
    endings.forEach((el, i) => el.classList.toggle('now', i === ending));
  }

  /* ---------- the pictures ---------- */
  let picture = 0;
  let pictureAge = 0;
  let change = null; // from one of PICTURES to the next: { from, age, part }
  const ages = STOPS.map(() => 0); // seconds each stop has been on screen
  const stopAt = (i) => {
    if (i !== PICTURE_STOP) return { ...STOPS[i], age: ages[i] };
    return { ...PICTURES[picture], age: pictureAge };
  };
  function growOlder(dt) {
    STOPS.forEach((_, i) => {
      const away = Math.abs(scene - i);
      if (away < 0.4) ages[i] += dt;
      else if (away > 0.9) ages[i] = 0; // it plays from the start next time
    });
    const away = Math.abs(scene - PICTURE_STOP);
    if (away > 0.9) pictureAge = 0;
    else if (away < 0.4) pictureAge += dt;
    if (change) {
      change.part += dt / 0.9;
      change.age += dt;
      if (change.part >= 1 || away > 0.2) change = null;
    } else if (away < 0.15 && pictureAge > PICTURES[picture].seconds) {
      change = { from: PICTURES[picture], age: pictureAge, part: 0 };
      picture = (picture + 1) % PICTURES.length;
      pictureAge = 0;
    }
  }

  let solid = false; // the badge is real, not made of points
  let halo = 0;
  let fade = 1;
  let rush = 0;
  function draw(dt) {
    const i = Math.min(LAST - 1, Math.floor(scene));
    let [from, to, part] = [stopAt(i), stopAt(i + 1), smooth(0.2, 0.8, scene - i)];
    if (change)
      [from, to, part] = [
        { ...change.from, age: change.age },
        stopAt(PICTURE_STOP),
        smooth(0, 1, change.part),
      ];

    const [width, height] = [stage.clientWidth, stage.clientHeight];
    const upright = width <= 860 && height > width; // the picture sits above the words
    const aspect = width / height;
    const [tilt, turn, sway, size, right, up] = mixViews(from.view, to.view, part);
    const land = from.shape === LAND ? 1 - part : 0; // runs past the edges of a phone
    let fit = Math.min(1, aspect / 1.6);
    let place = [right, up];
    if (upright) {
      fit = aspect * (0.9 + 0.85 * land * Math.min(1, 520 / width));
      place = [-0.03, 0.32];
    }
    const arriving = to.shape === BADGE ? part : 0;
    if (arriving) {
      // the last picture lands exactly where the real badge hangs
      const rest = badge.rest();
      const onScreen = rest.height / (height / 2) / ((BADGE_HEIGHT * 2.75) / 5.2);
      fit += (onScreen - fit) * arriving;
      const start = upright ? place : from.view.slice(4);
      const end = [(rest.x / width) * 2 - 1, 1 - (rest.y / height) * 2];
      place = start.map((v, k) => v + (end[k] - v) * arriving);
    }
    const free = 1 - arriving;
    const view = [
      tilt - cursor.leanY * 0.1 * free,
      turn + (cursor.leanX * 0.22 + Math.sin(time * 0.5) * sway * 2.2) * free,
      size,
      fit,
    ];
    film.draw({ dt, time, from, to, part, view, place, cursor, rush, halo, fade });
  }

  function playBadge(dt) {
    if (scene > LAST - 0.14 !== solid) {
      solid = !solid;
      stage.classList.toggle('solid', solid);
      if (solid) badge.drop();
    }
    if (solid) badge.update(Math.min(dt, 0.034)); // longer steps would shake the strap
    halo = solid ? Math.min(1, halo + dt * 0.8) : Math.max(0, halo - dt * 3);
    fade += ((solid ? 0.85 : 1) - fade) * Math.min(1, dt * 7);
  }

  /* ---------- playing, only while it is on screen ---------- */
  let frame = 0;
  let last = 0;
  let seen = false;
  let stopped = false;
  function loop(now) {
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    time += dt;
    const target = sceneAt(scrolled(), room());
    const before = scene;
    scene += (target - scene) * (1 - Math.exp(-dt * 7)); // follow the scroll with a little weight
    if (Math.abs(target - scene) < 0.0005) scene = target;
    rush += Math.abs(scene - before) * 0.5; // the lights fly past while scrolling...
    if (STOPS[Math.round(scene)].shape === ROCKET) rush += dt * 2.6; // ...and past the rocket

    showWords();
    runEndings(dt);
    growOlder(dt);
    cursor.update(dt);
    playBadge(dt);
    draw(dt);
    frame = seen && !stopped ? requestAnimationFrame(loop) : 0;
  }
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (!seen || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  });
  watch.observe(stage);

  new MutationObserver(film.readTheme).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return; // a phone's address bar sliding away
    width = innerWidth;
    badge.hang();
  });

  return function stop() {
    stopped = true;
    watch.disconnect();
    marks.remove();
  };
}
