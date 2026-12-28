// A poster redrawn as pixels: four blues with an ordered dither.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BLUES = [[11, 30, 48], [38, 84, 122], [134, 184, 216], [246, 251, 255]];

export function drawPixels(canvas, img, W) {
  const H = W * 1.5 | 0, iw = img.naturalWidth, ih = img.naturalHeight, s = Math.min(iw / W, ih / H);
  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const x = small.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, (iw - W * s) / 2, (ih - H * s) / 2, W * s, H * s, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), p = d.data, L = new Float32Array(W * H);
  for (let j = 0; j < L.length; j++) L[j] = .3 * p[j * 4] + .59 * p[j * 4 + 1] + .11 * p[j * 4 + 2];
  const o = [...L].sort((a, b) => a - b), lo = o[o.length * .03 | 0], hi = Math.max(lo + 1, o[o.length * .97 | 0]);
  const mid = Math.max(.05, Math.min(.95, (o[o.length >> 1] - lo) / (hi - lo))), g = Math.max(.6, Math.min(1.35, Math.log(.45) / Math.log(mid)));
  for (let j = 0; j < L.length; j++) {
    const v = Math.pow(Math.max(0, Math.min(1, (L[j] - lo) / (hi - lo))), g) * 3;
    const q = BLUES[Math.min(3, Math.floor(v + (BAYER[(j / W | 0) % 4 * 4 + j % W % 4] + .5) / 16))];
    p[j * 4] = q[0]; p[j * 4 + 1] = q[1]; p[j * 4 + 2] = q[2];
  }
  // whole-number upscale keeps the pixels crisp when the browser resizes the canvas
  x.putImageData(d, 0, 0);
  canvas.width = W * 4; canvas.height = H * 4;
  const y = canvas.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(small, 0, 0, W * 4, H * 4);
}
