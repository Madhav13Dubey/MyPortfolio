// Tech stack: category filter for the logo tiles (the ribbon above them is pure CSS).
export function initStack() {
  const tiles = [...document.querySelectorAll('#tiles .tile')];
  const buttons = [...document.querySelectorAll('.stack-filter button')];
  const count = document.getElementById('stackCount');
  if (!tiles.length || !buttons.length) return;

  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const key = b.dataset.filter;
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      let shown = 0;
      tiles.forEach((t) => {
        const on = key === 'all' || t.dataset.cat.split(' ').includes(key);
        t.hidden = !on;
        if (on) shown += 1;
      });
      if (count) count.textContent = `${shown} ${shown === 1 ? 'tool' : 'tools'}`;
    }),
  );
}
