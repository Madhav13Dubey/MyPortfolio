import { expect, it } from 'vitest';
import { helloMessage } from '../../src/scripts/review.js';

it('writes the hello message with and without a name', () => {
  expect(helloMessage('Priya')).toBe(
    "Hi Madhav, it's Priya. I just merged you into our team. Let's talk.",
  );
  expect(helloMessage('')).toBe("Hi Madhav, I just merged you into our team. Let's talk.");
});
