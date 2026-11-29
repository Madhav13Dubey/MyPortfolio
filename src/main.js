// App entry: wires every behaviour module. Styles are loaded from index.html (src/styles/main.css).
import { FORM_ENDPOINT } from './scripts/config.js';
import { initContactForm } from './scripts/contact-form.js';
import { initFlip } from './scripts/flip.js';
import { initFlow } from './scripts/flow.js';
import { initGallery } from './scripts/gallery.js';
import { initNav } from './scripts/nav.js';
import { initReveal } from './scripts/reveal.js';
import { initTabs } from './scripts/tabs.js';
import { initTheme } from './scripts/theme.js';

initNav();
initReveal();
initTabs();
initTheme();
initFlip();
initFlow();
initGallery();
initContactForm(FORM_ENDPOINT);
document.getElementById('year').textContent = new Date().getFullYear();
