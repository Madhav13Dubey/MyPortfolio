// Fades elements in as they scroll into view (CSS: .js .reveal / .reveal.in).
// Siblings arrive in a short stagger, and once an element has arrived its reveal styles are
// removed so hover effects on it are not slowed down by the long reveal transition.
export function initReveal() {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        io.unobserve(el);
        el.classList.add('in');
        const done = () => {
          el.classList.remove('reveal');
          el.style.transitionDelay = '';
        };
        el.addEventListener(
          'transitionend',
          (ev) => ev.target === el && ev.propertyName === 'opacity' && done(),
          { once: true },
        );
        setTimeout(done, 1800); // fallback (reduced motion fires no transitionend)
      }),
    { threshold: 0.12 },
  );
  document.querySelectorAll('.reveal').forEach((el) => {
    const index = [...el.parentElement.children].indexOf(el);
    el.style.transitionDelay = `${(index % 3) * 110}ms`;
    io.observe(el);
  });
}
