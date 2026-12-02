// App entry: wires every behaviour module. Styles are loaded from index.html (src/styles/main.css).
import { FORM_ENDPOINT } from './scripts/config.js';
import { initContactForm } from './scripts/contact-form.js';
import { initFlow } from './scripts/flow.js';
import { initGallery } from './scripts/gallery.js';
import { initNav } from './scripts/nav.js';
import { initNetwork } from './scripts/network.js';
import { initReveal } from './scripts/reveal.js';
import { initSplash } from './scripts/splash.js';
import { initStack } from './scripts/stack.js';
import { initTabs } from './scripts/tabs.js';
import { initTheme } from './scripts/theme.js';
import { initTour } from './scripts/tour.js';
import { initTimeline } from './scripts/timeline.js';

initSplash();
initNav();
initNetwork('home', '.hero-text, .hero-art img, .hero-chips li');
initNetwork('contact', '.eyebrow, h2, .lead, .contact-list, .form');
initReveal();
initTabs();
initTimeline();
initStack();
initTheme();
initFlow();
initTour();
initGallery();
initContactForm(FORM_ENDPOINT);
document.getElementById('year').textContent = new Date().getFullYear();
