// The two resume buttons. The one that is clicked fills with liquid from 0 to 100% while the PDF
// arrives, and paper.js prints the page out of it. The browser then saves the file itself, so if
// anything here fails the visitor still gets a normal download.
const MIN_MS = 2100; // the file is small: without this the number would jump straight to 100
const AFTER_MS = 1800; // how long "Downloaded" stays when there is no paper to watch
const TICK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M5 13l5 5L20 7"/></svg>';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Reads the file to the end, telling onBytes(got, total) as it arrives. */
export async function readFile(url, onBytes, fetchImpl = fetch) {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`resume: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (total) onBytes(Math.min(got, total), total); // a compressed file can count past its size
  }
  onBytes(got, got);
}

// a wavy edge, `p` of the way across a w by h button
function edge(w, h, p, t) {
  const amp = Math.min(7, p * 60, (1 - p) * 60);
  let d = 'M0,0';
  for (let y = 0; y <= h + 3; y += 3) {
    const x = p * w + amp * (Math.sin(y / 9 + t / 130) + 0.5 * Math.sin(y / 5 - t / 90));
    d += `L${x.toFixed(1)},${y}`;
  }
  return `path('${d}L0,${h + 3}Z')`;
}

function createFill(btn, inMenu, still) {
  const label = inMenu ? '<b></b>' : '<span>Downloading<small></small></span><b></b>';
  const fill = document.createElement('span');
  fill.className = 'dl';
  fill.setAttribute('aria-hidden', 'true');
  fill.innerHTML = `<i class="dl-wave"></i><span class="dl-face">${label}</span><span class="dl-face dl-full">${label}</span>`;
  btn.append(fill);
  const wave = fill.querySelector('.dl-wave');
  const full = fill.querySelector('.dl-full');
  return {
    paint(p, t, bytes) {
      const { clientWidth: w, clientHeight: h } = btn;
      const kb = Math.round(bytes / 1000);
      fill.querySelectorAll('b').forEach((b) => (b.textContent = `${Math.floor(p * 100)}%`));
      fill.querySelectorAll('small').forEach((s) => {
        s.textContent = bytes ? `${Math.round(p * kb)} of ${kb} KB` : 'Starting';
      });
      if (still) {
        full.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
        return;
      }
      const ahead = Math.min(1, p + (9 / w) * Math.min(1, p * 12));
      wave.style.clipPath = edge(w, h, ahead, t * 0.8 + 400);
      full.style.clipPath = p >= 1 ? 'none' : edge(w, h, p, t);
    },
    done() {
      full.classList.add('dl-done');
      full.innerHTML = `${TICK}<span>${inMenu ? 'Done' : 'Downloaded<small>Madhav_Resume.pdf</small>'}</span>`;
    },
    async remove() {
      await fill.animate([{ opacity: 1 }, { opacity: 0 }], 250).finished;
      fill.remove();
    },
  };
}

export function initResume() {
  const buttons = document.querySelectorAll('.resume, .cta a[download]');
  const status = document.getElementById('resumeStatus');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const loadPaper = () => import('./paper.js').then((m) => m.loadPaper()).catch(() => null);
  let busy = false;

  async function run(btn) {
    const still = reduced.matches;
    const inMenu = btn.classList.contains('resume');
    const fill = createFill(btn, inMenu, still);
    btn.setAttribute('aria-busy', 'true');
    status.textContent = 'Downloading the resume.';
    let got = 0; // 0 to 1, what has really arrived
    let bytes = 0;
    let failed = false;
    fill.paint(0, 0, 0);
    const paper = still ? null : (await loadPaper())?.(btn, inMenu);

    const file = readFile(btn.href, (n, total) => {
      got = n / total;
      bytes = total;
    }).catch(() => (failed = true));
    const counted = new Promise((done) => {
      const from = performance.now();
      let last = from;
      let shown = 0;
      requestAnimationFrame(function step(now) {
        const x = Math.min(1, Math.max(0, now - from) / MIN_MS);
        const pace = x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2;
        const to = Math.min(got, pace); // never ahead of the bytes
        shown += (to - shown) * Math.min(1, Math.max(0, now - last) / 90);
        if (to === 1 && shown > 0.996) shown = 1;
        last = now;
        fill.paint(shown, now, bytes);
        paper?.print(shown, now);
        if (shown < 1 && !failed) requestAnimationFrame(step);
        else done();
      });
    });
    // frames stop in a hidden tab: a visitor who leaves should still get the file
    const left = new Promise((done) => {
      const check = () => document.hidden && done();
      document.addEventListener('visibilitychange', check);
      counted.then(() => document.removeEventListener('visibilitychange', check));
    });
    await Promise.race([counted, left]);
    await file;

    const save = document.createElement('a');
    save.href = btn.href;
    save.download = btn.download || 'Madhav_Resume.pdf';
    save.click();
    if (failed) {
      status.textContent = '';
    } else {
      await counted;
      status.textContent = 'Resume downloaded.';
      if (!still) await sleep(200); // let 100% be read
      fill.done();
      await (paper ? paper.fly() : sleep(AFTER_MS));
    }
    paper?.remove();
    btn.removeAttribute('aria-busy');
    await fill.remove();
  }

  buttons.forEach((btn) => {
    // fetch the paper early, so it is there on the click
    btn.addEventListener('pointerenter', () => !reduced.matches && loadPaper(), { once: true });
    btn.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (busy) return;
      busy = true;
      run(btn).finally(() => (busy = false));
    });
  });
}
