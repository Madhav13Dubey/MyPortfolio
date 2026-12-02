// Click an email or phone row to copy it; the row says "Copied" for a moment.
export function initContactCopy() {
  document.querySelectorAll('[data-copy]').forEach((row) => {
    const hint = row.querySelector('.c-hint');
    const text = hint.textContent;
    let timer = 0;
    row.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(row.dataset.copy);
        hint.textContent = 'Copied';
      } catch {
        hint.textContent = 'Press Ctrl+C to copy';
        const range = document.createRange();
        range.selectNodeContents(row.querySelector('.c-t'));
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      }
      row.classList.add('done');
      clearTimeout(timer);
      timer = setTimeout(() => {
        row.classList.remove('done');
        hint.textContent = text;
      }, 1600);
    });
  });
}
