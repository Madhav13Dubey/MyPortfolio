// Signs the letter once, when it scrolls into view. The letters are real shapes in the markup, so
// the finished signature needs no script. To write it, each letter is covered by a mask whose
// strokes follow the pen (one <path> per stroke, in writing order) and are drawn one by one.
const LIFT_MS = 100; // the pen leaves the paper: inside a letter, and between the two names
const JOIN_MS = 12;
const LAST_OF_FIRST_NAME = 'sig-5';

export function initSignature() {
  const svg = document.getElementById('signature');
  if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pen = svg.querySelector('.sig-pen');
  const letters = [...svg.querySelectorAll('[data-mask]')];

  let end = 0;
  const strokes = [...svg.querySelectorAll('mask path')].map((path, i, all) => {
    const length = path.getTotalLength();
    const stroke = { path, length, start: end, ms: 2.8 * length ** 0.62 }; // long strokes go faster
    const letter = path.parentElement;
    const lifts = all[i + 1]?.parentElement === letter || letter.id === LAST_OF_FIRST_NAME;
    end += stroke.ms + (lifts ? LIFT_MS : JOIN_MS);
    path.style.strokeDasharray = length;
    path.style.visibility = 'hidden'; // a round cap would show as a dot
    return stroke;
  });
  letters.forEach((letter) => letter.setAttribute('mask', `url(#${letter.dataset.mask})`));

  const movePen = ({ path, length }, part) => {
    const { x, y } = path.getPointAtLength(length * part);
    pen.setAttribute('transform', `translate(${x} ${y})`);
  };

  function write() {
    const began = performance.now() + 250;
    let next = 0; // strokes before this one are finished
    movePen(strokes[0], 0);
    pen.classList.add('on');
    requestAnimationFrame(function frame(now) {
      while (next < strokes.length) {
        const stroke = strokes[next];
        const time = Math.min(1, (now - began - stroke.start) / stroke.ms);
        if (time <= 0) break;
        const part = 0.45 * time + 0.55 * time * time * (3 - 2 * time); // eases in and out a little
        stroke.path.style.visibility = 'visible';
        stroke.path.style.strokeDashoffset = stroke.length * (1 - part);
        movePen(stroke, part);
        if (time < 1) break;
        next += 1;
      }
      if (next < strokes.length) {
        requestAnimationFrame(frame);
        return;
      }
      letters.forEach((letter) => letter.removeAttribute('mask')); // the clean shapes stay
      pen.classList.remove('on');
    });
  }

  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      write();
    },
    { threshold: 0.9 },
  ).observe(svg);
}
