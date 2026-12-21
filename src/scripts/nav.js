// Floating navbar: phone menu, scroll ring around the monogram, active-section highlight, and the
// liquid notch that names a section when its link is clicked (drawn by nav-liquid.js).
import { createLiquid } from './nav-liquid.js';

const FOLD_AT = 120; // px scrolled before the social icons tuck away
const FOLLOW_CLICK_MS = 1500; // the highlight stays on a clicked link while the page scrolls there

export function initNav() {
  const bar = document.getElementById('bar');
  const menu = document.getElementById('menu');
  const btn = document.getElementById('menuBtn');
  if (!bar || !menu || !btn) return;
  const links = [...document.querySelectorAll('#links a')];
  const ring = bar.querySelector('.ring-fill');
  const here = bar.querySelector('.here');
  const home = here.textContent;
  const liquid = createLiquid(bar);

  // which link the highlight sits on: just clicked, else hovered, else the section on screen
  let clicked = null;
  let hovered = null;
  let current = null;
  let release = 0;
  const highlight = () => {
    const link = clicked ?? hovered ?? current;
    links.forEach((a) => a.classList.toggle('lit', a === link));
    liquid.highlight(link);
  };

  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu.classList.contains('open')) return;
    setMenu(false);
    btn.focus();
  });
  document.addEventListener('click', (e) => {
    if (!bar.contains(e.target)) setMenu(false);
  });

  links.forEach((a) => {
    a.addEventListener('click', () => {
      setMenu(false);
      clicked = a;
      clearTimeout(release);
      release = setTimeout(() => {
        clicked = null;
        highlight();
      }, FOLLOW_CLICK_MS);
      highlight();
      liquid.pop(a);
    });
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hovered = a;
      highlight();
    });
    a.addEventListener('pointerleave', () => {
      hovered = null;
      highlight();
    });
  });

  const onScroll = () => {
    const room = document.documentElement.scrollHeight - innerHeight;
    const done = room > 0 ? Math.min(1, scrollY / room) : 0;
    ring.style.strokeDashoffset = 100 - done * 100;
    bar.classList.toggle('scrolled', scrollY > FOLD_AT);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const spy = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const link = links.find((a) => a.hash === `#${e.target.id}`);
        if (!link && e.target.id !== 'home') return; // sections without a link keep the last one
        links.forEach((a) => a.classList.toggle('active', a === link));
        here.textContent = link ? link.textContent : home;
        current = link ?? null;
        highlight();
      }),
    { rootMargin: '-45% 0px -50% 0px' },
  );
  document.querySelectorAll('main section[id]').forEach((s) => spy.observe(s));
}
