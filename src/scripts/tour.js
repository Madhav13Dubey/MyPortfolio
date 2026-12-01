// Inline product tour in "Selected work": the real screenshots are stacked like one long web page
// and scroll up inside a browser frame, one screen at a time, with a moving scrollbar. The
// caption fills in word by word. The frame starts small and tilted and settles flat as it
// scrolls into view (--p, 0 to 1). Hover/focus pauses it; there are always manual controls.
// Reduced motion: no tilt, no auto-play, no scroll animation, just the controls.
import { SCREENS, loadImage } from './screens.js';

const INTERVAL_MS = 4200;
// 1x1 transparent GIF: keeps the images valid until their real source is loaded
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

export function initTour() {
  const root = document.getElementById('tour');
  if (!root) return;
  const stage = root.querySelector('.tour-stage');
  const screen = root.querySelector('.tour-screen');
  const track = root.querySelector('.tour-track');
  const chip = root.querySelector('.tour-chip');
  const count = root.querySelector('.tour-count');
  const title = root.querySelector('.tour-title');
  const cap = root.querySelector('.tour-cap');
  const dots = root.querySelector('.tour-dots');
  const playBtn = root.querySelector('[data-tour="play"]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let i = 0;
  let timer = null;
  let visible = false;
  let paused = reduce; // reduced motion never auto-plays
  let hovering = false;
  let loaded = false;

  // one slide per screenshot; the images get their source only when the tour is near
  const slides = SCREENS.map((s) => {
    const slide = document.createElement('div');
    slide.className = 'tour-slide';
    const img = document.createElement('img');
    img.width = 1600;
    img.height = 860;
    img.decoding = 'async';
    img.src = BLANK;
    img.alt = `${s.title}: ${s.caption}`;
    slide.append(img);
    return { slide, img, file: s.file };
  });
  track.replaceChildren(...slides.map((x) => x.slide));
  track.style.setProperty('--n', String(SCREENS.length));

  dots.replaceChildren(
    ...SCREENS.map((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Show screen ${k + 1}: ${s.title}`);
      b.addEventListener('click', () => {
        pause();
        show(k);
      });
      return b;
    }),
  );

  // load the current screen first, then the rest in reading order
  async function loadAll() {
    if (loaded) return;
    loaded = true;
    const order = [...slides.keys()].sort((a, b) => ((a - i + 12) % 12) - ((b - i + 12) % 12));
    for (const k of order) {
      const url = await loadImage(slides[k].file);
      if (url) slides[k].img.src = url;
    }
  }

  // split the caption into words so they can fill in one after another
  function setCaption(text) {
    cap.replaceChildren(
      ...text.split(' ').flatMap((word, k) => {
        const w = document.createElement('span');
        w.className = 'w';
        w.style.setProperty('--k', String(k));
        w.textContent = word;
        return [w, document.createTextNode(' ')];
      }),
    );
    cap.classList.remove('go');
    void cap.offsetWidth; // restart the fill-in
    requestAnimationFrame(() => cap.classList.add('go'));
  }

  function show(n) {
    i = (n + SCREENS.length) % SCREENS.length;
    const s = SCREENS[i];
    screen.style.setProperty('--i', String(i));
    slides.forEach((x, k) => x.slide.setAttribute('aria-hidden', String(k !== i)));
    count.textContent = `${String(i + 1).padStart(2, '0')} / ${SCREENS.length}`;
    title.textContent = s.title;
    setCaption(s.caption);
    dots
      .querySelectorAll('button')
      .forEach((d, k) => d.setAttribute('aria-current', String(k === i)));

    chip.classList.remove('pop');
    void chip.offsetWidth; // restart the pop animation
    chip.textContent = s.chip;
    chip.classList.add('pop');
  }

  const tick = () => show(i + 1);
  const run = () => {
    clearInterval(timer);
    timer = null;
    if (!paused && visible && !hovering) timer = setInterval(tick, INTERVAL_MS);
  };
  function pause() {
    paused = true;
    playBtn.setAttribute('aria-pressed', 'false');
    playBtn.textContent = '▶ Play';
    run();
  }
  function play() {
    paused = false;
    playBtn.setAttribute('aria-pressed', 'true');
    playBtn.textContent = '❚❚ Pause';
    run();
  }
  if (reduce) pause();
  else play();

  playBtn.addEventListener('click', () => (paused ? play() : pause()));
  root.querySelector('[data-tour="prev"]').addEventListener('click', () => {
    pause();
    show(i - 1);
  });
  root.querySelector('[data-tour="next"]').addEventListener('click', () => {
    pause();
    show(i + 1);
  });
  stage.addEventListener('mouseenter', () => {
    hovering = true;
    run();
  });
  stage.addEventListener('mouseleave', () => {
    hovering = false;
    run();
  });

  // auto-play only while on screen
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      run();
    },
    { threshold: 0.4 },
  ).observe(root);

  // tilt-to-flat entrance, driven by scroll position (wide screens only; checked on every update)
  if (!reduce) {
    const wide = matchMedia('(min-width: 901px)');
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!wide.matches) {
        stage.style.removeProperty('--p');
        return;
      }
      const r = stage.getBoundingClientRect();
      const vh = innerHeight;
      const p = Math.min(Math.max((vh - r.top) / (vh * 0.75), 0), 1);
      stage.style.setProperty('--p', p.toFixed(3));
    };
    addEventListener(
      'scroll',
      () => {
        if (!raf) raf = requestAnimationFrame(update);
      },
      { passive: true },
    );
    addEventListener('resize', update);
    update();
  }

  show(0);

  // nothing is requested until the tour is close to the screen
  new IntersectionObserver(
    ([e], obs) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      loadAll();
    },
    { rootMargin: '400px 0px' },
  ).observe(root);
}
