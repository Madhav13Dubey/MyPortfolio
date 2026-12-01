// Welcome screen: shown once per visit for ~2.5s, then fades out. Click or a key skips it.
// (The inline script in index.html pre-marks the page as welcomed for repeat visits and reduced motion.)
export function initSplash() {
  const el = document.getElementById('splash');
  if (!el || document.documentElement.classList.contains('welcomed')) return;
  const done = () => {
    el.classList.add('out');
    document.documentElement.classList.add('welcomed');
    try {
      sessionStorage.setItem('welcomed', '1');
    } catch {
      /* private mode: it just shows again next visit */
    }
    setTimeout(() => el.remove(), 600);
  };
  const timer = setTimeout(done, 2500);
  const skip = () => {
    clearTimeout(timer);
    done();
  };
  el.addEventListener('click', skip, { once: true });
  addEventListener('keydown', skip, { once: true });
}
