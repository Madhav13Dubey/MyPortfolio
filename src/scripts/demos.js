// Small working versions of the college projects, shown inside the books (shelf.js).
// Each demo fills its element once and returns a start() that plays it whenever its book opens.
// Nothing here calls a server: chat numbers, exchange rates and replies are samples, and say so.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// eases from one state to the next; returns a cancel function
function tween(ms, draw, delay = 0) {
  if (reduced()) {
    draw(1);
    return () => {};
  }
  const start = performance.now() + delay;
  let frame;
  const tick = (now) => {
    const p = Math.min(1, Math.max(0, (now - start) / ms));
    draw(1 - (1 - p) ** 3);
    if (p < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

const top = (title, note) => `<div class="demo-top"><b>${title}</b><span>${note}</span></div>`;
const chips = (names) =>
  names.map((n) => `<button type="button" class="demo-chip">${n}</button>`).join('');

/* ---------- ChatXplore ---------- */
// messages, words, media, links, busiest hour
const CHAT = {
  Everyone: [12480, 96214, 1032, 487, 21],
  Priya: [5210, 41870, 512, 96, 22],
  Rohan: [3904, 27455, 301, 274, 9],
};
const CHAT_KEYS = { Messages: '#2b4a8b', Words: '#3c8d93', Media: '#b9822f', Links: '#a8506a' };

export const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

// splits a total over 24 hours, bunched around the busiest one
export function hourly(total, peak) {
  const weights = Array.from({ length: 24 }, (_, h) => {
    const away = Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak));
    return 6 + 76 * Math.exp((-away * away) / 9) + ((h * 37) % 17) * (h > 7 ? 1 : 0.2);
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => Math.round((w / sum) * total));
}

function chat(el) {
  el.innerHTML = `${top('Chat report', 'Sample data')}
    <div class="demo-body">
      <div class="demo-row">${chips(Object.keys(CHAT))}</div>
      <div class="chat-totals">${Object.entries(CHAT_KEYS)
        .map(([name, key]) => `<div style="--key: ${key}">${name}<b>0</b></div>`)
        .join('')}</div>
      <div class="chat-hours" aria-hidden="true">${Array.from(
        { length: 24 },
        (_, h) => `<i style="--hour: ${h}"></i>`,
      ).join('')}</div>
      <p class="demo-note"></p>
    </div>`;
  const people = [...el.querySelectorAll('.demo-chip')];
  const totals = [...el.querySelectorAll('.chat-totals b')];
  const bars = [...el.querySelectorAll('.chat-hours i')];
  const note = el.querySelector('.demo-note');
  let who = 'Everyone';
  let shown = [0, 0, 0, 0];
  let hours = [];
  let cancel = () => {};

  const rest = () => {
    const name = who === 'Everyone' ? 'The group' : who;
    note.textContent = `${name} is busiest around ${hourName(CHAT[who][4])}. Pick a bar to read its hour.`;
  };
  function show(name, delay = 0) {
    who = name;
    const [target, peak] = [CHAT[who].slice(0, 4), CHAT[who][4]];
    people.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === who)));
    hours = hourly(target[0], peak);
    bars.forEach((bar, h) => {
      bar.style.setProperty('--value', Math.round((hours[h] / hours[peak]) * 96));
      bar.classList.toggle('peak', h === peak);
    });
    rest();
    cancel();
    const from = shown;
    cancel = tween(
      700,
      (p) => {
        shown = target.map((to, i) => Math.round(from[i] + (to - from[i]) * p));
        totals.forEach((b, i) => (b.textContent = shown[i].toLocaleString('en-US')));
      },
      delay,
    );
  }
  people.forEach((b) => b.addEventListener('click', () => show(b.textContent)));
  const graph = el.querySelector('.chat-hours');
  const read = (e) => {
    const h = bars.indexOf(e.target);
    if (h >= 0) note.textContent = `${hourName(h)}: ${hours[h].toLocaleString('en-US')} messages`;
  };
  graph.addEventListener('pointerover', read);
  graph.addEventListener('click', read);
  graph.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && rest());

  return () => {
    shown = [0, 0, 0, 0];
    bars.forEach((bar) => bar.style.setProperty('--value', 2));
    void graph.offsetWidth; // start from flat bars
    show(who, 200);
  };
}

/* ---------- URL shortener: the same rules and messages as the real backend ---------- */
const LIMIT = 5;
const WINDOW_MS = 60000;
const HOST = 'shrink.ify/';
const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_';

export function checkUrl(text) {
  const raw = text.trim();
  if (!raw) return { error: 'URL is required' };
  const url = /^https?:\/\//.test(raw) ? raw : `http://${raw}`;
  return URL.canParse(url) ? { url } : { error: 'Invalid URL format' };
}
const shortId = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((n) => ID_CHARS[n % ID_CHARS.length]);

function link(el) {
  el.innerHTML = `${top('Shorten a link', 'Runs in this page')}
    <form class="demo-body" novalidate>
      <input class="demo-field" type="text" inputmode="url" aria-label="Long link"
        value="https://example.com/notes/semester-6/operating-systems?unit=4" />
      <div class="demo-row">
        <button class="demo-go">Shorten</button><span class="demo-note"></span>
      </div>
      <div class="link-out" role="status">Your short link lands here</div>
      <div class="link-limit">
        <div class="link-quota" aria-hidden="true">${'<i></i>'.repeat(LIMIT)}</div>
        <p class="demo-note">${LIMIT} links a minute per visitor. Try a sixth.</p>
      </div>
    </form>`;
  const input = el.querySelector('input');
  const out = el.querySelector('.link-out');
  const saved = el.querySelector('.demo-note');
  const quota = [...el.querySelectorAll('.link-quota i')];
  let used = 0;

  const refuse = (message) => {
    out.classList.remove('refused');
    void out.offsetWidth; // shake again on a repeat
    out.classList.add('refused');
    out.textContent = message;
    saved.textContent = '';
  };
  el.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (used >= LIMIT) {
      refuse('Too many requests from this IP, please try again later.');
      return;
    }
    if (used === 0) {
      setTimeout(() => {
        used = 0;
        quota.forEach((q) => q.classList.remove('used'));
      }, WINDOW_MS);
    }
    quota[used++].classList.add('used'); // like the server, a bad link still counts
    const { url, error } = checkUrl(input.value);
    if (error) {
      refuse(error);
      return;
    }
    out.classList.remove('refused');
    const text = document.createElement('span');
    text.append(
      HOST,
      ...shortId().map((char, i) => {
        const letter = document.createElement('i');
        letter.textContent = char;
        letter.style.animationDelay = `${i * 45}ms`;
        return letter;
      }),
    );
    out.replaceChildren(text);
    saved.textContent = `${url.length} characters down to ${HOST.length + 6}`;
  });
  return () => {};
}

/* ---------- currency converter ---------- */
const PER_USD = { USD: 1, INR: 83, EUR: 0.92, GBP: 0.79, JPY: 150, AUD: 1.52 };
export const convert = (amount, from, to) =>
  (Math.max(0, Number(amount) || 0) / PER_USD[from]) * PER_USD[to];

function money(el) {
  const select = (label, chosen) =>
    `<select class="demo-field" aria-label="${label}">${Object.keys(PER_USD)
      .map((code) => `<option${code === chosen ? ' selected' : ''}>${code}</option>`)
      .join('')}</select>`;
  el.innerHTML = `${top('Convert', 'Sample rates')}
    <div class="demo-body">
      <input class="demo-field" type="number" min="0" value="100" aria-label="Amount" />
      <div class="money-pair">
        ${select('From', 'USD')}
        <button type="button" class="money-swap" aria-label="Swap currencies">⇄</button>
        ${select('To', 'INR')}
      </div>
      <p class="money-out"></p>
      <p class="demo-note money-rate"></p>
    </div>`;
  const amount = el.querySelector('input');
  const [from, to] = el.querySelectorAll('select');
  const swap = el.querySelector('.money-swap');
  const out = el.querySelector('.money-out');
  const rate = el.querySelector('.money-rate');
  let shown = 0;
  let turn = 0;
  let cancel = () => {};

  function update(delay = 0) {
    const [start, end] = [shown, convert(amount.value, from.value, to.value)];
    const format = new Intl.NumberFormat('en', { style: 'currency', currency: to.value });
    const one = Number(convert(1, from.value, to.value).toPrecision(4));
    rate.textContent = `1 ${from.value} = ${one} ${to.value}`;
    cancel();
    cancel = tween(
      500,
      (p) => {
        shown = start + (end - start) * p;
        out.textContent = format.format(shown);
      },
      delay,
    );
  }
  [amount, from, to].forEach((field) => field.addEventListener('input', () => update()));
  swap.addEventListener('click', () => {
    [from.value, to.value] = [to.value, from.value];
    swap.style.rotate = `${(turn += 180)}deg`;
    update();
  });
  return () => {
    shown = 0;
    update(260);
  };
}

/* ---------- Gemini clone ---------- */
const REPLIES = {
  'Plan a road trip':
    'Start in Manali, stop at Jispa for the night, then climb to Leh. Two slow days beat one long one.',
  'Explain urban planning':
    'It decides where homes, roads and parks go, so a city still works when twice as many people live in it.',
  'Make code readable':
    'Name things for what they mean, keep functions short, and delete the comment by fixing the code.',
};

function bot(el) {
  el.innerHTML = `${top('Ask something', 'Scripted replies')}
    <div class="demo-body">
      <div class="bot-log" aria-live="polite"></div>
      <div class="demo-row">${chips(Object.keys(REPLIES))}</div>
    </div>`;
  const log = el.querySelector('.bot-log');
  let timer;

  function ask(question) {
    clearTimeout(timer);
    log.setAttribute('aria-busy', 'true'); // read the answer once, not word by word
    log.innerHTML = `<div class="bot-msg mine">${question}</div>
      <div class="bot-msg bot-wait"><i></i><i></i><i></i></div>`;
    const words = REPLIES[question].split(' ');
    const type = (count) => {
      const reply = log.lastElementChild;
      reply.classList.remove('bot-wait');
      reply.textContent = words.slice(0, count).join(' ');
      if (count < words.length) timer = setTimeout(type, 55, count + 1);
      else log.removeAttribute('aria-busy');
    };
    if (reduced()) type(words.length);
    else timer = setTimeout(type, 900, 1);
  }
  el.querySelectorAll('.demo-chip').forEach((b) =>
    b.addEventListener('click', () => ask(b.textContent)),
  );
  return () => ask(Object.keys(REPLIES)[0]);
}

/* ---------- Amazon clone ---------- */
const AISLES = {
  'Health & Personal Care': '#c9dfd0',
  'Gaming accessories': '#cdd3ea',
  'Electronic Gadgets': '#f0d9a8',
  Furniture: '#e6c3b2',
};

function store(el) {
  const aisles = Object.entries(AISLES);
  el.innerHTML = `${top('With and without CSS', 'Drag')}
    <div class="store">
      <div class="store-raw" aria-hidden="true">
        <u>Deliver to India</u> <u>Hello, sign in</u> <u>Returns &amp; Orders</u> <u>Cart</u><br />
        All Today's Deal Customer Service Registry Gift Cards
        ${aisles.map(([name]) => `<b>${name}</b><u>See more</u>`).join('')}
      </div>
      <div class="store-styled" aria-hidden="true">
        <div class="store-nav"><b>amazon clone</b><span>Search</span>Cart</div>
        <div class="store-sub">All &nbsp; Today's Deal &nbsp; Customer Service &nbsp; Registry</div>
        <div class="store-grid">${aisles
          .map(
            ([name, key]) =>
              `<div><b>${name}</b><i style="--key: ${key}"></i><span>See more</span></div>`,
          )
          .join('')}</div>
      </div>
      <input type="range" min="4" max="96" value="50" aria-label="How much of the page has its CSS" />
      <div class="store-knob"></div>
    </div>`;
  const page = el.querySelector('.store');
  const range = el.querySelector('input');
  let cancel = () => {};
  const split = (value) => page.style.setProperty('--split', `${value}%`);
  range.addEventListener('input', () => {
    cancel();
    split(range.value);
  });
  return () => {
    cancel();
    cancel = tween(
      1500,
      (p) => {
        range.value = 6 + 62 * p;
        split(6 + 62 * p);
      },
      250,
    );
  };
}

/* ---------- this portfolio ---------- */
function site(el) {
  el.innerHTML = `${top('madhavfolio.vercel.app', 'You are here')}
    <div class="mini"><b>Hi, I'm Madhav.</b><span>Software Engineer at Truvis.ai</span><i></i><i></i></div>
    <div class="demo-row mini-controls">${chips(['Play the curtain', 'Switch theme'])}</div>`;
  const mini = el.querySelector('.mini');
  const [curtain, theme] = el.querySelectorAll('.demo-chip');
  let timer;
  const play = (wait) => {
    clearTimeout(timer);
    mini.classList.remove('up');
    timer = setTimeout(() => mini.classList.add('up'), reduced() ? 0 : wait);
  };
  curtain.addEventListener('click', () => play(1500)); // let it close first
  theme.addEventListener('click', () => mini.classList.toggle('light'));
  return () => play(500);
}

export const DEMOS = { chat, link, money, bot, store, site };
