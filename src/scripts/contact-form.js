// The contact card: posts to FORM_ENDPOINT (Formspree or Google Apps Script), with a honeypot.
// The globe beside it follows along: its route fills in with the card, and only once the message
// has really been sent does the card fold up and fly across.
const FIELDS = [
  ['Message', 'Write a line or two first.'],
  ['Name', 'Who is it from?'],
  ['Email', 'I need an email to reply to.'],
];
const FOLD = [
  { transform: 'none', opacity: 1 },
  { transform: 'rotateX(50deg) scale(0.55)', opacity: 1, offset: 0.6 },
  { transform: 'rotateX(75deg) rotateZ(-14deg) scale(0.12)', opacity: 0 },
];

export async function sendMessage(form, endpoint, fetchImpl = fetch) {
  const data = new FormData(form);
  if (data.get('_gotcha')) return { ok: true }; // bot filled the hidden field: fake success
  // the stamp travels inside the message, so the endpoint needs no new field
  const topic = data.get('Topic');
  if (topic) data.set('Message', `[${topic}] ${data.get('Message')}`);
  data.delete('Topic');
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      body: data,
      headers: { Accept: 'application/json' },
    });
    return { ok: res.ok || res.type === 'opaque' };
  } catch {
    return { ok: false };
  }
}

export function initContactForm(endpoint) {
  const form = document.getElementById('form');
  const msg = document.getElementById('msg');
  const sent = document.getElementById('sent');
  const box = document.getElementById('globe');
  if (!form || !msg || !sent || !box) return;
  const button = form.querySelector('button[type=submit]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isValid = (name) => {
    const field = form.elements[name];
    return field.value.trim() !== '' && field.checkValidity();
  };

  // stamps: the picked one tears off the sheet and sticks to the corner of the card
  const corner = document.getElementById('stamp');
  const picked = () => form.querySelector('[name=Topic]:checked').closest('label');
  const topic = () => picked().dataset.topic;
  function stick(animated) {
    const stamp = picked().querySelector('.stamp');
    corner.dataset.topic = topic();
    corner.replaceChildren(stamp.querySelector('svg').cloneNode(true));
    globe?.tint(topic());
    if (!animated || reduced) return;
    const [from, to] = [stamp.getBoundingClientRect(), corner.getBoundingClientRect()];
    const x = from.left - to.left;
    const y = from.top - to.top;
    corner.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(0.9)` },
        {
          transform: `translate(${x * 0.4}px, ${y * 0.6 - 30}px) rotate(-14deg) scale(1.25)`,
          offset: 0.6,
        },
        { transform: 'none' },
      ],
      { duration: 480, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
    );
  }
  form.addEventListener('change', (e) => e.target.name === 'Topic' && stick(true));

  // the globe loads only when the visitor gets near them
  let globe = null;
  const progress = () =>
    globe?.fill(FIELDS.filter(([name]) => isValid(name)).length / FIELDS.length);
  new IntersectionObserver(
    async ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const { initGlobe } = await import('./globe.js');
      globe = initGlobe(box, document.getElementById('clock'));
      globe.tint(topic());
      progress();
    },
    { rootMargin: '900px' },
  ).observe(box);

  form.addEventListener('input', (e) => {
    e.target.removeAttribute('aria-invalid');
    msg.textContent = '';
    progress();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const missing = FIELDS.find(([name]) => !isValid(name));
    if (missing) {
      const field = form.elements[missing[0]];
      field.setAttribute('aria-invalid', 'true');
      msg.textContent = missing[1];
      field.focus();
      return;
    }
    button.disabled = true;
    msg.textContent = 'Posting…';
    const { ok } = await sendMessage(form, endpoint);
    button.disabled = false;
    msg.textContent = ok ? '' : 'It didn’t go through. Please try again, or email me below.';
    if (!ok) return;

    const firstName = form.elements.Name.value.trim().split(/\s+/)[0];
    form.parentElement.style.minHeight = `${form.offsetHeight}px`; // nothing below jumps
    if (!reduced) {
      form.classList.add('posted'); // the postmark lands on the stamp
      await new Promise((done) => setTimeout(done, 600));
      const options = { duration: 750, easing: 'cubic-bezier(0.5, 0, 0.7, 1)' };
      await form.animate(FOLD, options).finished;
    }
    form.hidden = true;
    if (globe) {
      // on small screens the globe sits above the card
      const { top, bottom } = box.getBoundingClientRect();
      if (top < 0 || bottom > innerHeight) {
        box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
      await globe.fly();
    }
    sent.querySelector('b').textContent = `Thank you, ${firstName}.`;
    sent.querySelector('p').textContent = globe?.story() ?? 'Your message is on its way to me.';
    sent.hidden = false;
  });

  sent.querySelector('button').addEventListener('click', () => {
    form.reset();
    form.classList.remove('posted');
    stick(false);
    sent.hidden = true;
    form.hidden = false;
    form.parentElement.style.minHeight = '';
    progress();
    form.elements.Message.focus();
  });
}
