// "About me" as a short film made of points (about-film.js), loaded when the section is near. Without
// WebGL2, or for people who turn animations off, the same chapters are a plain page to read.
export function initAbout() {
  const section = document.getElementById('about');
  if (!section) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || !('WebGL2RenderingContext' in window)) return;
  section.classList.add('live'); // straight away: it decides how tall the page is
  const stage = section.querySelector('.film-stage');

  async function load() {
    if (document.readyState !== 'complete') await new Promise((go) => addEventListener('load', go));
    try {
      const { playFilm } = await import('./about-film.js');
      const stop = await playFilm(section, stage);
      stage.querySelector('.film-points').addEventListener('webglcontextlost', () => {
        stop();
        section.classList.remove('live');
      });
    } catch {
      section.classList.remove('live');
    }
  }
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      load();
    },
    { rootMargin: '600px 0px' },
  ).observe(section);
}
