import { describe, expect, it } from 'vitest';
import world from '../../src/assets/geo/world.json';
import { clockGap, minutesFromHome, planTrip, sunOver } from '../../src/scripts/globe.js';

const winter = new Date('2026-01-15T12:00:00Z');
const PUNE = [18.52, 73.86];
const country = (iso) => world.countries.find(([code]) => code === iso);

describe('globe', () => {
  it('works out the clock difference to India, in either direction', () => {
    expect(minutesFromHome('Europe/London', winter)).toBe(-330);
    expect(minutesFromHome('Asia/Tokyo', winter)).toBe(210);
    expect(clockGap(-330)).toBe('You’re 5 h 30 min behind me.');
    expect(clockGap(210)).toBe('You’re 3 h 30 min ahead of me.');
    expect(clockGap(-30)).toBe('You’re 30 min behind me.');
    expect(clockGap(0)).toBe('We share the same clock.');
  });

  it('puts the sun over Greenwich at noon, south in winter and north in summer', () => {
    expect(sunOver(winter)[1]).toBeCloseTo(0);
    expect(sunOver(winter)[0]).toBeLessThan(-20);
    expect(sunOver(new Date('2026-06-21T00:00:00Z'))[0]).toBeGreaterThan(23);
  });

  it('knows every Indian state and has sane positions everywhere', () => {
    const states = country('IN')[4].map(([name]) => name);
    expect(states).toHaveLength(36);
    expect(states).toEqual(expect.arrayContaining(['Maharashtra', 'Punjab', 'Ladakh']));
    const spots = world.countries.flatMap(([, , lat, lon, list]) => [['', lat, lon], ...list]);
    expect(spots.every(([, lat, lon]) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180)).toBe(true);
  });

  it('zooms in on neighbours and stays out for far places', () => {
    const delhi = planTrip([28.7, 77.1], PUNE);
    expect(delhi.km).toBeGreaterThan(1100);
    expect(delhi.km).toBeLessThan(1300);
    expect(delhi.zoom).toBeGreaterThan(4);
    expect(planTrip([40.7, -74], PUNE).zoom).toBe(1);
    // the line really starts and ends at the two places
    delhi.at(0).forEach((x, i) => expect(x).toBeCloseTo(delhi.start[i]));
    delhi.at(1).forEach((x, i) => expect(x).toBeCloseTo(delhi.end[i]));
  });
});
