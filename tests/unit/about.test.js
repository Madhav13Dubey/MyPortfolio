import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STOPS, chapterAt, sceneAt } from '../../src/scripts/about-film.js';
import { padNumber } from '../../src/scripts/film-numbers.js';
import { JIGSAW, NUMBER, createShapes } from '../../src/scripts/film-shapes.js';

const html = readFileSync('index.html', 'utf8');

describe('about film', () => {
  it('turns the scroll position into a place in the story, never outside it', () => {
    expect(sceneAt(-300, 4000, 5)).toBe(0);
    expect(sceneAt(2000, 4000, 5)).toBe(2.5);
    expect(sceneAt(9000, 4000, 5)).toBe(5);
    expect(sceneAt(100, 0, 5)).toBe(0);
  });

  it('shows a chapter near its stops, and none while the points are between two', () => {
    expect(chapterAt(0.2)).toBe(0);
    expect(chapterAt(0.5)).toBe(-1);
    expect(chapterAt(4.5)).toBe(3); // still education, between two grades
    expect(chapterAt(STOPS.length - 1)).toBe(6);
  });

  it('has words for every chapter and a row for every fact it points at', () => {
    const about = new DOMParser().parseFromString(html, 'text/html').getElementById('about');
    const chapters = [...about.querySelectorAll('.chapter')];
    expect(chapters).toHaveLength(Math.max(...STOPS.map((s) => s.chapter)) + 1);
    for (const { chapter, row } of STOPS)
      if (row !== undefined) expect(chapters[chapter].querySelectorAll('.fact')[row]).toBeTruthy();
    expect(about.querySelectorAll('.badge-qualities li')).toHaveLength(4);
  });

  it('keeps a running number as long as its final value', () => {
    expect(padNumber('5%', '98%')).toBe('05%');
    expect(padNumber('3.2%', '97.6%')).toBe('03.2%');
    expect(padNumber('8.51', '8.51')).toBe('8.51');
  });

  it('builds every picture from the same number of real points', async () => {
    const shapes = await createShapes(400);
    expect(shapes).toHaveLength(JIGSAW + 1);
    shapes.forEach((data, i) => {
      if (i === NUMBER) return;
      expect(data, i).toHaveLength(1600);
      expect(data.every(Number.isFinite), `picture ${i}`).toBe(true);
    });
  });
});
