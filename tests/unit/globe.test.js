import { describe, expect, it } from 'vitest';
import { clockGap, minutesFromHome, placeOf, sunOver } from '../../src/scripts/globe.js';

const winter = new Date('2026-01-15T12:00:00Z');

describe('globe', () => {
  it('works out the clock difference to India, in either direction', () => {
    expect(minutesFromHome('Europe/London', winter)).toBe(-330);
    expect(minutesFromHome('Asia/Tokyo', winter)).toBe(210);
    expect(clockGap(-330)).toBe('You’re 5 h 30 min behind me.');
    expect(clockGap(210)).toBe('You’re 3 h 30 min ahead of me.');
    expect(clockGap(-30)).toBe('You’re 30 min behind me.');
    expect(clockGap(0)).toBe('We share the same clock.');
  });

  it('guesses a place from the time zone, known or not', () => {
    expect(placeOf('Asia/Kolkata').name).toBe('India');
    expect(placeOf('America/New_York').lon).toBe(-74);
    expect(placeOf('America/Argentina/Buenos_Aires', winter)).toMatchObject({
      name: 'Buenos Aires',
      lon: -45,
    });
    expect(placeOf('UTC', winter)).toMatchObject({ name: '', lon: 0 });
  });

  it('puts the sun over Greenwich at noon, south in winter and north in summer', () => {
    expect(sunOver(winter)[1]).toBeCloseTo(0);
    expect(sunOver(winter)[0]).toBeLessThan(-20);
    expect(sunOver(new Date('2026-06-21T00:00:00Z'))[0]).toBeGreaterThan(23);
  });
});
