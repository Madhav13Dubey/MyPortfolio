import { describe, expect, it, vi } from 'vitest';
import { readFile } from '../../src/scripts/resume.js';

function server({ sizes, length, ok = true }) {
  const chunks = sizes.map((n) => ({ done: false, value: new Uint8Array(n) }));
  return vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 404,
    headers: new Headers(length ? { 'content-length': String(length) } : {}),
    body: { getReader: () => ({ read: async () => chunks.shift() ?? { done: true } }) },
  });
}
async function heard(options) {
  const seen = [];
  await readFile('/cv.pdf', (got, total) => seen.push(got / total), server(options));
  return seen;
}

describe('readFile', () => {
  it('reports the real share of the file as it arrives', async () => {
    expect(await heard({ sizes: [25, 50, 25], length: 100 })).toEqual([0.25, 0.75, 1, 1]);
  });

  it('never goes past the end when the server compressed the file', async () => {
    expect(Math.max(...(await heard({ sizes: [80, 80], length: 100 })))).toBe(1);
  });

  it('still finishes when the size is unknown', async () => {
    expect(await heard({ sizes: [10, 10] })).toEqual([1]);
  });

  it('fails on a missing file, so the button can fall back', async () => {
    await expect(heard({ sizes: [], ok: false })).rejects.toThrow('404');
  });
});
