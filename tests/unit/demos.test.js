import { describe, expect, it } from 'vitest';
import { checkUrl, convert, hourly, hourName } from '../../src/scripts/demos.js';

describe('project demos', () => {
  it('checks links the way the real shortener does', () => {
    expect(checkUrl('  ')).toEqual({ error: 'URL is required' });
    expect(checkUrl('example.com/a')).toEqual({ url: 'http://example.com/a' });
    expect(checkUrl('https://example.com')).toEqual({ url: 'https://example.com' });
    expect(checkUrl('http://')).toEqual({ error: 'Invalid URL format' });
  });

  it('converts through USD and treats bad amounts as zero', () => {
    expect(convert(100, 'USD', 'INR')).toBe(8300);
    expect(convert(8300, 'INR', 'USD')).toBeCloseTo(100);
    expect(convert('', 'USD', 'EUR')).toBe(0);
    expect(convert(-5, 'USD', 'EUR')).toBe(0);
  });

  it('spreads messages over the day with the peak at the busiest hour', () => {
    for (const peak of [21, 22, 9]) {
      const hours = hourly(12480, peak);
      expect(hours).toHaveLength(24);
      expect(hours.indexOf(Math.max(...hours))).toBe(peak);
      expect(Math.abs(hours.reduce((a, b) => a + b, 0) - 12480)).toBeLessThan(24);
    }
    expect([0, 9, 12, 21].map(hourName)).toEqual(['12 am', '9 am', '12 pm', '9 pm']);
  });
});
