import { describe, expect, it, vi } from 'vitest';
import { sendMessage } from '../../src/scripts/contact-form.js';

function makeForm(gotcha = '') {
  document.body.innerHTML = `<form id="f">
    <input name="Name" value="Ada"><input name="_gotcha" value="${gotcha}"></form>`;
  return document.getElementById('f');
}

describe('sendMessage', () => {
  it('posts the form and reports success', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    expect(await sendMessage(makeForm(), 'https://x.test', fetchImpl)).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('names the stamp and the sender in the subject, and replies go to the sender', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    const form = makeForm();
    form.insertAdjacentHTML(
      'beforeend',
      '<input name="Topic" value="A project"><input name="Email" value="ada@x.test">',
    );
    await sendMessage(form, 'https://x.test', fetchImpl);
    const { body } = fetchImpl.mock.calls[0][1];
    expect(body.get('subject')).toBe('Portfolio: A project from Ada');
    expect(body.get('replyto')).toBe('ada@x.test');
    expect(body.has('_gotcha')).toBe(false);
  });

  it('reports failure when the service refuses the message', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 400 });
    expect((await sendMessage(makeForm(), 'https://x.test', fetchImpl)).ok).toBe(false);
  });

  it('reports failure on a network error', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    expect((await sendMessage(makeForm(), 'https://x.test', fetchImpl)).ok).toBe(false);
  });

  it('never calls the network when the honeypot is filled', async () => {
    const fetchImpl = vi.fn();
    expect((await sendMessage(makeForm('spam'), 'https://x.test', fetchImpl)).ok).toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
