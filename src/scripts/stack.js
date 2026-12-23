// "Tools I use": the card and buttons around the 3D keyboard (keyboard.js), which loads only when the
// section is near. The plain list of tools in the page stays for screen readers and Tab, and is what
// everyone sees when the browser cannot do 3D.
import { GROUPS, PROJECTS, TOOLS, projectsWith, toolById, toolTyped } from './tools-data.js';

const SHOWN_AT_FIRST = 3; // projects it plays by itself after the rain, then it rests

export function initStack() {
  const section = document.getElementById('stack');
  if (!section) return;
  const stage = document.getElementById('keys');
  const canvas = stage.querySelector('canvas');
  const card = document.getElementById('keyCard');
  const songs = document.getElementById('songs');
  const apartButton = document.getElementById('keysApart');
  const rainButton = document.getElementById('keysRain');
  const soundButton = document.getElementById('keysSound');
  let keyboard = null;
  let tool = null; // the card is about one tool, or one project, or neither
  let project = null;
  let apart = false;
  let touched = false; // the visitor has taken over
  let demo = 0;

  /* ---------- the card ---------- */
  const add = (parent, tag, text, className) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    parent.append(el);
    return el;
  };
  const say = (kind, title, text) => {
    card.replaceChildren();
    add(card, 'p', kind, 'key-kind');
    add(card, 'h3', title);
    add(card, 'p', text);
  };
  function sayTool() {
    say(GROUPS[tool.group].name, tool.name, tool.about);
    const used = projectsWith(tool.id);
    if (!used.length) return;
    add(card, 'p', 'Play a project that uses it', 'key-more');
    const row = add(card, 'div', '', 'key-chips');
    used.forEach((p) => add(row, 'button', p.name).addEventListener('click', () => play(p)));
  }
  function sayProject() {
    const { name, about, tools, book } = project;
    say('Project', name, about);
    add(card, 'p', tools.map((id) => toolById(id).name).join(' + '), 'key-more');
    const link = add(card, 'a', 'See the project', 'key-link');
    link.href = book ? '#projects' : '#featured';
    link.addEventListener('click', () => {
      // have its book open on the shelf by the time the page gets there
      const spine = document.querySelector(`.book[data-demo="${book}"] .spine`);
      if (spine?.getAttribute('aria-expanded') === 'false') spine.click();
    });
  }
  function render() {
    if (tool) sayTool();
    else if (project) sayProject();
    else {
      const hint = matchMedia('(hover: hover)').matches
        ? 'Or type a tool’s name on your own keyboard, like “react”.'
        : 'Each one is a tool I use. A project plays several at once.';
      say(`${TOOLS.length} tools`, 'Press any key', hint);
    }
    for (const { id, button } of items) {
      const on = tool?.id === id || Boolean(project?.tools.includes(id));
      button.setAttribute('aria-pressed', String(on));
    }
    songButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(PROJECTS[i] === project)));
    stage.classList.toggle('apart', apart);
    apartButton.textContent = apart ? 'Put it back' : 'Take it apart';
  }

  /* ---------- what a visitor can do ---------- */
  function takeOver() {
    touched = true;
    clearTimeout(demo);
    card.setAttribute('aria-live', 'polite');
  }
  function takeApart(open) {
    takeOver();
    apart = open;
    tool = project = null;
    keyboard?.takeApart(open);
    render();
  }
  function show(next, pressed) {
    takeOver();
    if (apart) takeApart(false);
    tool = next === tool ? null : next;
    project = null;
    keyboard?.show(tool?.id ?? null, pressed);
    render();
  }
  function play(next, byItself) {
    if (!byItself) takeOver();
    if (apart) takeApart(false);
    tool = null;
    project = next;
    keyboard?.play(next.tools);
    render();
  }
  function rest() {
    tool = project = null;
    keyboard?.show(null);
    render();
  }
  const actions = {
    next: () => play(PROJECTS[(PROJECTS.indexOf(project) + 1) % PROJECTS.length]),
    previous: () => play(PROJECTS.at(Math.max(PROJECTS.indexOf(project), 0) - 1)),
    surprise: () => {
      const others = TOOLS.filter((t) => t !== tool);
      show(others[Math.floor(Math.random() * others.length)]);
    },
    apart: () => takeApart(!apart),
  };

  // the names in the page's list become buttons
  const items = [...document.querySelectorAll('#tools li')].map((li) => {
    const { id } = li.dataset;
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...li.childNodes);
    li.append(button);
    button.addEventListener('click', () => show(toolById(id)));
    button.addEventListener('focus', () => keyboard?.hover(id));
    button.addEventListener('blur', () => keyboard?.hover(null));
    return { id, button, logo: button.querySelector('img').src };
  });
  const songButtons = PROJECTS.map((p) => {
    const button = add(songs, 'button', p.name);
    button.addEventListener('click', () => play(p));
    return button;
  });
  apartButton.addEventListener('click', actions.apart);
  rainButton.addEventListener('click', () => {
    takeOver();
    tool = project = null;
    apart = false;
    keyboard?.rain();
    render();
  });
  soundButton.addEventListener('click', () => {
    const on = soundButton.getAttribute('aria-pressed') !== 'true';
    soundButton.setAttribute('aria-pressed', String(on));
    soundButton.textContent = on ? 'Sound: on' : 'Sound: off';
    keyboard?.sound(on);
  });
  section.classList.add('ready');
  render();

  // typing a tool's name anywhere on the page, while the keyboard is on screen
  let typed = '';
  let onScreen = false;
  new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.15 }).observe(
    stage,
  );
  document.addEventListener('keydown', (e) => {
    if (!onScreen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length > 1 || e.key === ' ') return;
    if (e.target.closest?.('input, textarea, select')) return;
    typed = (typed + e.key).slice(-14);
    const found = toolTyped(typed);
    if (found && found !== tool) show(found);
  });

  /* ---------- the 3D part ---------- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function playByItself(done) {
    if (done === SHOWN_AT_FIRST) {
      rest();
      return;
    }
    play(PROJECTS[done], true);
    demo = setTimeout(playByItself, 3400, done + 1);
  }
  function landed() {
    if (!touched && !calm) demo = setTimeout(playByItself, 700, 0);
  }
  function giveUp() {
    takeOver();
    keyboard = null;
    section.classList.remove('live');
  }
  async function load() {
    try {
      const { initKeyboard } = await import('./keyboard.js');
      keyboard = await initKeyboard(canvas, {
        logos: Object.fromEntries(items.map(({ id, logo }) => [id, logo])),
        labels: [...stage.querySelectorAll('.key-layer')],
        on: {
          tool: (id) => show(toolById(id), true),
          action: (name) => actions[name](),
          clear: () => {
            takeOver();
            if (tool || project) rest();
          },
          landed,
        },
      });
      canvas.addEventListener('webglcontextlost', giveUp);
      whenNear(canvas, { threshold: 0.35 }, () => keyboard?.rain());
    } catch {
      giveUp();
    }
  }
  if (!('WebGL2RenderingContext' in window)) return;
  // make room straight away, so the page does not shift when the keyboard arrives
  section.classList.add('live');
  whenNear(section, { rootMargin: '800px 0px' }, load);
}

/** Runs `then` once, the first time `el` comes into view. */
function whenNear(el, options, then) {
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    then();
  }, options).observe(el);
}
