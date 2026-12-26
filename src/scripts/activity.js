// Activity graphs (GitLab in "Selected work", LeetCode in "Where I practise"): one square per day.
// Hover, tap or use the arrow keys to read a day; the squares pop in and the numbers count up when
// a graph first comes into view. The data is a saved snapshot, see activity-data.js.
import { GITLAB, LEETCODE } from './activity-data.js';
import { countUp } from './count-up.js';

const DAY_MS = 86400000;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const GITLAB_RANGES = ['No activity', '1 to 9 activities', '10 to 19 activities'];
GITLAB_RANGES.push('20 to 29 activities', '30+ activities');

// value: submissions (LeetCode) or colour level (GitLab); level: 0 to 4, the square's colour
const toDays = (start, values, toLevel) =>
  values.map((value, i) => ({
    date: new Date(Date.parse(start) + i * DAY_MS),
    value,
    level: toLevel(value),
  }));

export const gitlabDays = () => toDays(GITLAB.start, [...GITLAB.levels].map(Number), (v) => v);
export const leetcodeDays = (year) =>
  toDays(`${year}-01-01`, LEETCODE[year].split(',').map(Number), (n) =>
    n === 0 ? 0 : 1 + [6, 12, 20].filter((min) => n >= min).length,
  );

export const activeDays = (days) => days.filter((d) => d.level > 0).length;
export function longestStreak(days) {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = d.level ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

const formatDate = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// each month's label sits over the first full week of that month
function monthLabels(days, pad) {
  const labels = [];
  days.forEach((d, i) => {
    if (i > 0 && d.date.getUTCDate() !== 1) return;
    const cell = i + pad;
    labels.push({ col: i === 0 ? 0 : Math.ceil(cell / 7), text: MONTHS[d.date.getUTCMonth()] });
  });
  if (labels[1].col < 3) labels.shift(); // no room for a few leftover days
  return labels.map(({ col, text }) => {
    const span = node('span', '', text);
    span.style.gridColumn = col + 1;
    return span;
  });
}

function drawGraph(root, days, describe) {
  const pad = days[0].date.getUTCDay();
  const grid = root.querySelector('.act-grid');
  const say = root.querySelector('.act-say');
  const cells = days.map((d, i) => {
    const cell = node('i');
    cell.dataset.level = d.level;
    if (i === 0) cell.style.gridRowStart = pad + 1;
    cell.style.setProperty('--d', Math.floor((i + pad) / 7) + ((i + pad) % 7)); // pop-in order
    return cell;
  });
  root.querySelector('.act-months').replaceChildren(...monthLabels(days, pad));
  grid.replaceChildren(...cells);

  let current = 0;
  function select(i) {
    if (!days[i]) return;
    cells[current].classList.remove('on');
    cells[i].classList.add('on');
    current = i;
    const { value, date } = days[i];
    const what = node(value ? 'b' : 'span', '', describe(value));
    say.replaceChildren(what, ` on ${formatDate(date)}`);
  }
  // start on the busiest day (the latest one if several tie)
  select(days.reduce((best, d, i) => (d.value >= days[best].value ? i : best), 0));

  const pick = (e) => {
    const i = cells.indexOf(e.target);
    if (i >= 0) select(i);
  };
  grid.onpointerover = pick;
  grid.onclick = pick;
  grid.onkeydown = (e) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    select(current + step);
    cells[current].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const scroller = root.querySelector('.act-scroll');
  scroller.scrollLeft = scroller.scrollWidth; // small screens open on the latest months
}

function drawStats(root, stats) {
  root.querySelector('.act-stats').replaceChildren(
    ...stats.map(([n, label]) => {
      const li = node('li');
      const b = node('b', '', n.toLocaleString('en-US'));
      b.dataset.count = n;
      li.append(b, node('span', '', label));
      return li;
    }),
  );
}

// pop the squares in and count the numbers up, now or once the graph is in view
function play(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.remove('go');
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      root.classList.add('go');
      countUp(root);
    },
    { threshold: 0.3 },
  ).observe(root);
}

export function initActivity() {
  const gitlab = document.getElementById('gitlab');
  const leetcode = document.getElementById('leetcode');
  if (!gitlab || !leetcode) return;

  const days = gitlabDays();
  const september = days.filter((d) => d.date.getUTCMonth() === 8);
  drawGraph(gitlab, days, (level) => GITLAB_RANGES[level]);
  drawStats(gitlab, [
    [activeDays(days), 'active days this year'],
    [activeDays(days.slice(-183)), 'in the last six months'],
    [activeDays(september), 'active days in September'],
    [longestStreak(days), 'day longest streak'],
  ]);
  play(gitlab);

  const buttons = [...leetcode.querySelectorAll('[data-year]')];
  function showYear(year) {
    const list = leetcodeDays(year);
    const counts = list.map((d) => d.value);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.year === year)));
    drawGraph(leetcode, list, (n) => (n ? `${n} submission${n > 1 ? 's' : ''}` : 'No submissions'));
    drawStats(leetcode, [
      [counts.reduce((a, b) => a + b, 0), `submissions in ${year}`],
      [activeDays(list), 'active days'],
      [longestStreak(list), 'day longest streak'],
      [Math.max(...counts), 'on the busiest day'],
    ]);
    play(leetcode);
  }
  buttons.forEach((b) => b.addEventListener('click', () => showYear(b.dataset.year)));
  showYear('2025');
}
