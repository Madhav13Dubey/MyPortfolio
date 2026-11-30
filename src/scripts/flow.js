// Animates the Text-to-SQL pipeline: steps light up one after another, then the loop restarts.
// Step 3 types out the generated SQL. Runs only while the flow is on screen; with reduced motion
// every step is simply shown as done with the full query.
const STEP_MS = 1500;
const HOLD_MS = 2600;
const TYPE_MS = 45;
const SQL_STEP = 2; // zero-based index of "Write the SQL"

export function initFlow() {
  const flow = document.querySelector('.flow');
  if (!flow) return;
  const steps = [...flow.children];
  const sql = flow.querySelector('.sql');
  const query = sql ? sql.dataset.sql : '';

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    steps.forEach((s) => s.classList.add('is-done'));
    flow.style.setProperty('--fill', '100%');
    return;
  }

  let n = -1;
  let timer;
  let typer;

  const stopTyping = () => {
    clearInterval(typer);
    if (sql) sql.classList.remove('typing');
  };

  const typeQuery = () => {
    stopTyping();
    let i = 0;
    sql.classList.add('typing');
    sql.textContent = '';
    typer = setInterval(() => {
      i += 1;
      sql.textContent = query.slice(0, i);
      if (i >= query.length) stopTyping();
    }, TYPE_MS);
  };

  const show = () => {
    steps.forEach((s, k) => {
      s.classList.toggle('is-active', k === n);
      s.classList.toggle('is-done', k < n);
    });
    const fill = n < 0 ? 0 : n >= steps.length ? flow.offsetHeight : steps[n].offsetTop + 19;
    flow.style.setProperty('--fill', `${fill}px`);

    if (!sql) return;
    if (n === SQL_STEP) {
      typeQuery();
    } else if (n < SQL_STEP) {
      stopTyping();
      sql.textContent = '';
    } else {
      stopTyping();
      sql.textContent = query;
    }
  };

  const tick = () => {
    n = n >= steps.length ? -1 : n + 1;
    show();
    timer = setTimeout(tick, n >= steps.length ? HOLD_MS : STEP_MS);
  };

  new IntersectionObserver(
    ([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting) tick();
    },
    { threshold: 0.35 },
  ).observe(flow);
}
