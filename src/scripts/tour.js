// Inline product tour in "Selected work": the real screenshots are stacked like one long web page
// and scroll up inside a browser frame, one screen at a time, with a moving scrollbar. The
// caption fills in word by word. On screens that show a SQL query the camera zooms into the query
// box and the query is typed out live, as if someone were typing it. The frame starts small and
// tilted and settles flat as it scrolls into view (--p, 0 to 1).
// Hovering pauses the auto-play; the progress bars jump to any screen.
// Reduced motion: no tilt, no auto-play, no typing, no scroll animation.
import { SCREENS, loadImage } from './screens.js';

const HOLD_MS = 2800; // how long a normal screen stays
// 1x1 transparent GIF: keeps the images valid until their real source is loaded
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

// Screens whose SQL is typed out. Coordinates are in the screenshot's own 1600-wide pixel space
// (already including the letterbox offset inside the 1600x860 slide): `box` covers the static
// query, `ox`/`oy` is where the camera zooms to, `zoom` how far, `ms` the delay per character.
const TYPED = {
  '10-count': {
    text: 'SELECT COUNT(*) FROM bcbs.asset_master;',
    box: { x: 118, y: 199, w: 380, h: 28 },
    pad: 9.5,
    fs: 13.4,
    ox: 127.5,
    oy: 213,
    zoom: 2.2,
    ms: 40,
  },
  '07-result': {
    text: 'SELECT asset_id, asset_name, asset_type, asset_info FROM bcbs.asset_master ORDER BY asset_id DESC LIMIT 5;',
    box: { x: 198, y: 83, w: 530, h: 23 },
    pad: 7,
    fs: 7.8,
    ox: 205,
    oy: 94.5,
    zoom: 3,
    ms: 16,
  },
};
const SCALE_IN_MS = 700; // wait for the page scroll before zooming
const TYPE_START_MS = 1200;
const AFTER_TYPE_MS = 500;
const SLIDE_W = 1600;
const SLIDE_H = 860;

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
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let i = 0;
  let visible = false;
  let hovering = false;
  let loaded = false;
  let advance = null; // timer for the next screen
  let typingTimers = []; // timers for the zoom + typing on the current screen
  let typeInterval = null;

  // one slide per screenshot; images get their source only when the tour is near
  const slides = SCREENS.map((s) => {
    const slide = document.createElement('div');
    slide.className = 'tour-slide';
    const img = document.createElement('img');
    img.width = SLIDE_W;
    img.height = SLIDE_H;
    img.decoding = 'async';
    img.src = BLANK;
    img.alt = `${s.title}: ${s.caption}`;
    slide.append(img);

    const cfg = TYPED[s.file];
    let typed = null;
    if (cfg) {
      const t = document.createElement('span');
      t.className = 'tour-type';
      t.setAttribute('aria-hidden', 'true');
      const pct = (v, total) => `${((v / total) * 100).toFixed(3)}%`;
      Object.assign(t.style, {
        left: pct(cfg.box.x, SLIDE_W),
        top: pct(cfg.box.y, SLIDE_H),
        width: pct(cfg.box.w, SLIDE_W),
        height: pct(cfg.box.h, SLIDE_H),
        paddingLeft: `${(cfg.pad / 16).toFixed(3)}cqw`,
        fontSize: `${(cfg.fs / 16).toFixed(3)}cqw`,
      });
      const text = document.createElement('span');
      const caret = document.createElement('i');
      t.append(text, caret);
      slide.append(t);
      slide.style.setProperty('--ox', pct(cfg.ox, SLIDE_W));
      slide.style.setProperty('--oy', pct(cfg.oy, SLIDE_H));
      slide.style.setProperty('--zoom', String(cfg.zoom));
      typed = { cfg, text };
    }
    return { slide, img, file: s.file, typed };
  });
  track.replaceChildren(...slides.map((x) => x.slide));
  track.style.setProperty('--n', String(SCREENS.length));

  dots.replaceChildren(
    ...SCREENS.map((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Show screen ${k + 1}: ${s.title}`);
      b.addEventListener('click', () => show(k));
      return b;
    }),
  );

  // load the current screen first, then the rest in reading order
  async function loadAll() {
    if (loaded) return;
    loaded = true;
    const order = [...slides.keys()].sort(
      (a, b) =>
        ((a - i + slides.length) % slides.length) - ((b - i + slides.length) % slides.length),
    );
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

  function stopTyping() {
    typingTimers.forEach(clearTimeout);
    typingTimers = [];
    clearInterval(typeInterval);
    slides.forEach((x) => x.slide.classList.remove('zoom', 'typing'));
  }

  // zoom in on the query, type it out, zoom back out
  function startTyping(item) {
    const { cfg, text } = item.typed;
    text.textContent = '';
    typingTimers.push(
      setTimeout(() => item.slide.classList.add('zoom'), SCALE_IN_MS),
      setTimeout(() => {
        item.slide.classList.add('typing');
        let n = 0;
        typeInterval = setInterval(() => {
          n += 1;
          text.textContent = cfg.text.slice(0, n);
          if (n >= cfg.text.length) {
            clearInterval(typeInterval);
            typingTimers.push(setTimeout(() => item.slide.classList.remove('zoom'), AFTER_TYPE_MS));
          }
        }, cfg.ms);
      }, TYPE_START_MS),
    );
  }

  const holdMs = () => {
    const t = slides[i].typed;
    return t ? TYPE_START_MS + t.cfg.text.length * t.cfg.ms + AFTER_TYPE_MS + 700 : HOLD_MS;
  };
  function schedule() {
    clearTimeout(advance);
    advance = null;
    if (reduce || !visible || hovering) return;
    advance = setTimeout(() => show(i + 1), holdMs());
  }

  function show(n) {
    i = (n + SCREENS.length) % SCREENS.length;
    const s = SCREENS[i];
    stopTyping();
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

    if (slides[i].typed && !reduce) startTyping(slides[i]);
    schedule();
  }

  stage.addEventListener('mouseenter', () => {
    hovering = true;
    schedule();
  });
  stage.addEventListener('mouseleave', () => {
    hovering = false;
    schedule();
  });

  // auto-play only while on screen
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      schedule();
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
