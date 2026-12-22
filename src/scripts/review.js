// "For future teammates" as a pull request the visitor can approve. The milestones in the markup
// become dots on a branch, a green diff line lights up its sentence in the letter, and merging
// ends at the contact form with a message ready to send. Nothing is sent or stored from here.
const SVG = 'http://www.w3.org/2000/svg';
const BITS = ['+', '✓', '{ }', '+', '</>', '✓'];
const BIT_COLORS = ['var(--accent)', 'var(--pr-ok)', 'var(--pr-merged)', 'var(--c-yellow)'];

export const helloMessage = (name) =>
  `Hi Madhav, ${name ? `it's ${name}. ` : ''}I just merged you into our team. Let's talk.`;

function shape(tag, attributes, parent) {
  const el = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
  parent.append(el);
  return el;
}

export function initReview() {
  const pr = document.getElementById('pr');
  if (!pr) return;
  const find = (selector) => pr.querySelector(selector);
  const all = (selector) => [...pr.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let timers = [];
  const later = (run, ms) => timers.push(setTimeout(run, reduced ? 0 : ms));

  /* ---------- the branch ---------- */
  const graph = find('.pr-graph');
  const lines = all('.pr-commits li'); // the last one is "Now": it shows once merged
  const commits = lines.slice(0, -1);
  let current = 0;
  let touring = true; // walks through the milestones once, until the visitor takes over

  function pick(index) {
    current = index;
    lines.forEach((line, i) => line.classList.toggle('on', i === index));
    all('.pr-dot').forEach((dot, i) => dot.classList.toggle('on', i === index));
  }

  function draw() {
    const width = graph.clientWidth;
    const small = width < 600;
    const [top, low] = small ? [34, 86] : [46, 98];
    const [start, first, last, merge] = [0.07, 0.16, small ? 0.76 : 0.78, 0.89].map(
      (part) => part * width,
    );
    const reach = 0.06 * width;
    graph.replaceChildren();
    const path = (name, d) => shape('path', { class: name, d, pathLength: 1 }, graph);
    path('main', `M4 ${top}H${width - 4}`);
    path('after', `M${merge} ${top}H${width - 4}`);
    path(
      'branch',
      `M${start - reach / 2} ${top}C${start + reach / 2} ${top} ${start} ${low} ${first} ${low}H${last}`,
    );
    path('join', `M${last} ${low}C${last + reach} ${low} ${merge - reach} ${top} ${merge} ${top}`);
    shape('text', { x: 4, y: top - 14 }, graph).textContent = 'your-team';
    shape('circle', { class: 'pr-ring', cx: merge, cy: top, r: 13 }, graph);
    shape('circle', { class: 'pr-node', cx: merge, cy: top, r: 11 }, graph);

    commits.forEach((line, i) => {
      const x = first + (i * (last - first)) / (commits.length - 1);
      const when = line.querySelector('time').textContent;
      const what = line.querySelector('span').textContent;
      const label = `${when}: ${what}`;
      const dot = shape(
        'g',
        { class: 'pr-dot', style: `--n: ${i}`, tabindex: 0, role: 'button', 'aria-label': label },
        graph,
      );
      const spot = { cx: x, cy: low };
      shape('circle', { ...spot, class: 'hit-area', r: small ? 20 : 24 }, dot);
      shape('circle', { ...spot, class: 'face', r: 8 }, dot);
      shape('text', { x, y: low + 34 }, dot).textContent = when;
      const choose = () => {
        touring = false;
        pick(i);
      };
      ['pointerenter', 'focus', 'click'].forEach((type) => dot.addEventListener(type, choose));
    });
    pick(current);
  }

  let drawnAt = 0;
  new ResizeObserver(() => {
    if (graph.clientWidth === drawnAt) return;
    drawnAt = graph.clientWidth;
    draw();
  }).observe(graph);

  /* ---------- the first look: draw the branch, walk it, run the checks ---------- */
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      pr.classList.add('go');
      setTimeout(() => pr.classList.add('ready'), 2600);
      commits.forEach((_, i) => setTimeout(() => touring && pick(i), reduced ? 0 : 500 + i * 580));
      all('.pr-checks li').forEach((check, i) =>
        setTimeout(
          () => {
            check.classList.add('ok');
            check.querySelector('span').textContent = 'passed';
          },
          reduced ? 0 : 1500 + i * 500,
        ),
      );
    },
    { threshold: 0.15 },
  ).observe(pr);

  /* ---------- a green line lights up its sentence in the letter ---------- */
  const link = (key, on) =>
    all('[data-habit]').forEach((el) => el.classList.toggle('on', on && el.dataset.habit === key));
  all('.pr-line.add').forEach((line) => {
    const key = line.dataset.habit;
    const hover = (on) => (e) => e.pointerType === 'mouse' && link(key, on);
    line.addEventListener('pointerenter', hover(true));
    line.addEventListener('pointerleave', hover(false));
    line.addEventListener('click', () => {
      link(key, true);
      const sentence = find(`mark[data-habit="${key}"]`);
      const { top, bottom } = sentence.getBoundingClientRect();
      if (top < 80 || bottom > innerHeight) sentence.scrollIntoView({ block: 'center' });
    });
  });

  /* ---------- merging ---------- */
  const form = find('.pr-act');
  const button = find('.pr-act .pr-go');
  const hello = find('.pr-hello');
  let name = '';

  function show(merged) {
    pr.classList.toggle('merged', merged);
    all('[data-when]').forEach((el) => (el.hidden = (el.dataset.when === 'merged') !== merged));
  }

  function burst() {
    if (reduced) return;
    const card = pr.getBoundingClientRect();
    const from = hello.getBoundingClientRect();
    const spread = Math.min(620, card.width * 0.9);
    for (let i = 0; i < 34; i++) {
      const bit = document.createElement('span');
      bit.className = 'pr-bit';
      bit.setAttribute('aria-hidden', 'true');
      bit.textContent = BITS[i % BITS.length];
      bit.style.left = `${from.left - card.left + from.width / 2}px`;
      bit.style.top = `${from.top - card.top}px`;
      bit.style.color = BIT_COLORS[i % BIT_COLORS.length];
      pr.append(bit);
      const x = (Math.random() - (card.width > 820 ? 0.72 : 0.5)) * spread;
      const y = -140 - Math.random() * 280;
      bit.animate(
        [
          { transform: 'scale(0.4)', opacity: 1 },
          {
            transform: `translate(${x * 0.8}px, ${y}px) rotate(${x}deg) scale(1.1)`,
            opacity: 1,
            offset: 0.5,
            easing: 'ease-in',
          },
          { transform: `translate(${x}px, ${y + 300}px) rotate(${x * 2}deg)`, opacity: 0 },
        ],
        { duration: 1500 + Math.random() * 600, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' },
      ).onfinish = () => bit.remove();
    }
  }

  function merge() {
    touring = false;
    name = form.elements.reviewer.value.trim();
    all('[data-who]').forEach((el) => (el.textContent = name || 'You'));
    find('[data-by]').textContent = `by ${name || 'you'}`;
    find('[data-new]').textContent = `${name ? `${name}, you` : 'You'} have a new teammate`;
    pr.classList.add('busy');
    button.querySelector('span').textContent = 'Merging…';
    later(() => {
      pr.classList.remove('busy');
      show(true);
      pick(lines.length - 1);
      hello.focus({ preventScroll: true }); // the button that had focus is gone
      later(() => pr.classList.add('stamped'), 650);
      later(() => {
        pr.classList.add('hit');
        burst();
      }, 930);
    }, 750);
  }

  function undo() {
    timers.forEach(clearTimeout);
    timers = [];
    pr.classList.remove('stamped', 'hit');
    button.querySelector('span').textContent = 'Approve and merge';
    show(false);
    pick(commits.length - 1);
    button.focus({ preventScroll: true });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!pr.classList.contains('busy')) merge();
  });
  find('.pr-undo').addEventListener('click', undo);

  // the link itself goes to #contact; fill the form in, but never over the visitor's own words
  hello.addEventListener('click', () => {
    const form = document.getElementById('form');
    const { Name, Message } = form.elements;
    Name.value ||= name;
    Message.value ||= helloMessage(name);
    form.dispatchEvent(new Event('input'));
  });
}
