import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCursor } from '../../src/scripts/cursor.js';

/** A finger drags and taps, then a while passes; says whether any point was moved. */
function stirs({ coarse, width }) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches:
      (!query.includes('coarse') || coarse) &&
      width <= Number(query.match(/max-width: (\d+)px/)?.[1] ?? Infinity),
  }));
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 16));
  const stage = document.createElement('div');
  Object.defineProperties(stage, { clientWidth: { value: width }, clientHeight: { value: 800 } });
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width, height: 800 });
  const cursor = createCursor(stage);
  const quiet = cursor.shock.age;
  const touch = (type, x) =>
    stage.dispatchEvent(
      Object.assign(new Event(type), { touches: [{ clientX: x, clientY: 300 }] }),
    );
  touch('touchstart', 50);
  touch('touchmove', 150);
  touch('touchmove', 250);
  const dragged = cursor.sparks.some(Boolean) && cursor.wake.some(Boolean);
  touch('touchend', 250);
  stage.dispatchEvent(new MouseEvent('click', { clientX: 250, clientY: 300 }));
  const tapped = cursor.shock.age !== quiet;
  for (let i = 0; i < 300; i++) cursor.update(0.034); // long enough for the passing light
  return { dragged, tapped, any: cursor.sparks.some(Boolean) || cursor.wake.some(Boolean) };
}

describe('points under a finger', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([390, 844])('stay calm on a phone %ipx wide', (width) => {
    expect(stirs({ coarse: true, width })).toEqual({ dragged: false, tapped: false, any: false });
  });

  it('move again when the phone shows the desktop site', () => {
    expect(stirs({ coarse: true, width: 980 })).toMatchObject({ dragged: true, tapped: true });
  });
});
