// A number made of points that can count: every digit is sampled from the site's own font, and each
// character keeps its own share of the points, so the "%" stays put while the digits run.
const ACCENT = 2; // look of the "." and "%", see film-shapes.js
const [WIDTH, HEIGHT, LEFT, BASE] = [400, 360, 10, 300]; // where a digit is drawn to be sampled
const share = (char) => (char === '.' ? 0.18 : char === '%' ? 1.25 : 1);

function sampleDigits() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.font = '700 340px Poppins';
  const digits = {};
  for (const char of '0123456789.%') {
    pen.clearRect(0, 0, WIDTH, HEIGHT);
    pen.fillText(char, LEFT, BASE);
    const { data } = pen.getImageData(0, 0, WIDTH, HEIGHT);
    const spots = [];
    for (let i = 0; i < WIDTH * HEIGHT; i++)
      if (data[i * 4 + 3] > 110)
        spots.push([(i % WIDTH) - LEFT, HEIGHT / 2 - Math.floor(i / WIDTH)]);
    digits[char] = { spots, width: pen.measureText(char).width };
  }
  return digits;
}

/** The text to draw for a running value: as many digits from start to end, so nothing jumps. */
export function padNumber(text, final) {
  return text.padStart(final.length, '0');
}

export function createNumber(count) {
  const digits = sampleDigits();
  const data = new Float32Array(count * 4);
  const goal = new Float32Array(count * 4);
  let written = '';

  function write(text) {
    if (text === written) return;
    written = text;
    const chars = [...text].map((char) => ({ ...digits[char], char, share: share(char) }));
    const wide = chars.reduce((sum, c) => sum + c.width, 0);
    const shares = chars.reduce((sum, c) => sum + c.share, 0);
    const scale = Math.min(3.7 / wide, 0.0048);
    let left = -wide / 2;
    let i = 0;
    chars.forEach(({ char, spots, width, share: part }, n) => {
      const end = n === chars.length - 1 ? count : i + Math.round((part / shares) * count);
      const accent = char === '.' || char === '%';
      for (let k = 0; i < end; i++, k++) {
        const [x, y] = spots[(k * 7919 + 13) % spots.length]; // spread evenly, in no visible order
        const at = ((i * 7919) % count) * 4; // mixed, so drawing only some points thins all digits
        goal[at] = (x + left + (i % 7) / 7) * scale;
        goal[at + 1] = (y + (i % 5) / 5) * scale;
        goal[at + 2] = (((i * 37) % 100) / 100 - 0.5) * 0.07;
        goal[at + 3] = accent ? ACCENT : 0.5 + ((i * 61) % 100) / 200;
      }
      left += width;
    });
  }

  /** Moves the points towards the digits just written; true while something still moves. */
  function flow(dt) {
    const step = 1 - Math.exp(-dt * 45);
    let moving = false;
    for (let i = 0; i < data.length; i++) {
      const gap = goal[i] - data[i];
      if (i % 4 === 3) data[i] = goal[i];
      else if (Math.abs(gap) > 0.002) {
        data[i] += gap * step;
        moving = true;
      }
    }
    return moving;
  }

  write('0.00');
  data.set(goal);
  return { data, write, flow };
}
