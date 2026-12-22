// College projects as a bookshelf: pick a spine and the book opens on a small working version of
// the app (demos.js). On wide screens one book is open at a time; on small screens the books lie
// in a pile and open independently, so nothing above the tapped one collapses and moves the page.
import { DEMOS } from './demos.js';

export function initShelf() {
  const shelf = document.getElementById('shelf');
  if (!shelf) return;
  const small = matchMedia('(max-width: 900px)');
  const books = [...shelf.querySelectorAll('.book')].map((el) => ({
    el,
    spine: el.querySelector('.spine'),
    start: DEMOS[el.dataset.demo](el.querySelector('.demo')),
  }));
  const isOpen = (book) => book.el.classList.contains('open');

  function set(book, open) {
    book.el.classList.toggle('open', open);
    book.spine.setAttribute('aria-expanded', String(open));
  }
  function pick(book) {
    if (small.matches) set(book, !isOpen(book));
    else books.forEach((b) => set(b, b === book));
    if (isOpen(book)) book.start();
  }

  books.forEach((book, i) => {
    set(book, i === 0);
    book.spine.addEventListener('click', () => {
      pick(book);
      // the spine is gone once the book is open, so focus moves on to its pages
      if (!small.matches) book.el.querySelector('.spread').focus({ preventScroll: true });
    });
    book.spine.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      let next = i + step;
      if (books[next] && isOpen(books[next]) && !small.matches) next += step; // no spine to focus
      books[next]?.spine.focus();
    });
  });

  // back to a wide screen with several open (or none): keep just one
  small.addEventListener('change', () => {
    if (!small.matches) pick(books.find(isOpen) ?? books[0]);
  });

  // the first demo waits until the shelf is on screen
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (isOpen(books[0])) books[0].start();
    },
    { threshold: 0.3 },
  ).observe(books[0].el);
}
