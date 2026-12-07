import { CardRow, Catalogue, asset } from './lib';

/**
 * A rough card scan, all in the browser: Tesseract (WebAssembly) reads the photo's text, and the collector number,
 * set code and name it finds are looked up in the catalogue. Nothing is uploaded.
 *
 * The number ("172/165") and set code ("sv2a") sit at the foot of a card and the name at the top, in small print,
 * so those two strips are read enlarged. The foot is read four ways, because the number is dark on light on some
 * cards and light on dark on others, and reads best when only digits are looked for. The reader knows English
 * letters and digits only: a Japanese card is found by its number and set code, not its name.
 */

export type Progress = (stage: string, share: number) => void;

const LONG_SIDE = 2000;         // the photo is brought to this size first, up or down
const MAX_ENLARGE = 3;

async function bitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall through to <img> */ }
  }
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  return img;
}

/** A piece of the photo (shares of its height), grey with its contrast stretched, enlarged; `invert` for light text. */
function strip(src: ImageBitmap | HTMLImageElement, top: number, bottom: number, scale: number, invert = false): HTMLCanvasElement {
  const fit = Math.min(MAX_ENLARGE, LONG_SIDE / Math.max(src.width, src.height));
  const sy = src.height * top, sh = src.height * (bottom - top);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(src.width * fit * scale);
  canvas.height = Math.round(sh * fit * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, sy, src.width, sh, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), d = pixels.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const grey = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    d[i] = grey; lo = Math.min(lo, grey); hi = Math.max(hi, grey);
  }
  const range = hi - lo || 1;
  for (let i = 0; i < d.length; i += 4) {
    const v = ((d[i] - lo) / range) * 255;
    d[i] = d[i + 1] = d[i + 2] = invert ? 255 - v : v;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/** Everything Tesseract finds on the photo: the foot of the card four ways, the top, then the whole card. */
export async function readText(file: Blob, progress: Progress): Promise<string> {
  progress('Loading the reader', 0);
  const { createWorker, PSM } = await import('tesseract.js');
  let part = 0;
  const PARTS = 6;
  const worker = await createWorker('eng', 1, {
    workerPath: asset('tesseract/worker.min.js'),
    corePath: asset('tesseract/core'),
    langPath: asset('tesseract/lang'),
    logger: m => {
      if (m.status === 'recognizing text') progress('Reading the card', (part + m.progress) / PARTS);
      else progress('Loading the reader', m.progress * 0.99);
    },
  });
  try {
    const src = await bitmap(file);
    const found: string[] = [];
    const read = async (piece: HTMLCanvasElement, digitsOnly: boolean) => {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, tessedit_char_whitelist: digitsOnly ? '0123456789/' : '' });
      found.push((await worker.recognize(piece)).data.text);
      part += 1;
    };
    const foot = strip(src, 0.72, 1, 1.6), footLight = strip(src, 0.72, 1, 1.6, true);
    await read(foot, true);
    await read(footLight, true);
    await read(foot, false);
    await read(footLight, false);
    await read(strip(src, 0, 0.24, 1.3), false);
    await read(strip(src, 0, 1, 0.8), false);
    return found.join('\n');
  } finally {
    await worker.terminate();
  }
}

export type Match = { numbers: string[]; codes: string[]; cards: CardRow[] };

const plain = (n: string) => n.replace(/^0+(?=\d)/, '').toUpperCase();
const words = (text: string) => text.toLowerCase().match(/[a-z][a-z'é]{2,}/g) ?? [];
const FILLER = new Set(['the', 'and', 'pokemon', 'card', 'cards', 'ex', 'gx', 'vmax', 'vstar', 'holo', 'rare', 'basic',
  'stage', 'trainer', 'energy', 'japanese', 'english', 'dark', 'light', 'call', 'full', 'art', 'mega', 'team', 'promo']);
/** Letters a reader mistakes for digits in a collector number. */
const digits = (s: string) => s.replace(/[OoQD]/g, '0').replace(/[lI|!]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8');

/**
 * The catalogue's cards that fit what was read, likeliest first. Points: the collector number (5), a set whose size
 * fits the printed total (4), the set code (6), each word of the name (3) and of the set's name (1). A card can
 * get in on its number or on its whole name; the plain printing leads its variants.
 */
export function match(text: string, catalogue: Catalogue): Match {
  const upper = text.toUpperCase();
  const pairs: [string, string][] = [];
  const add = (n: string, total: string) => {
    if (n !== '0' && !/^0+$/.test(n) && !pairs.some(p => p[0] === n && p[1] === total)) pairs.push([n, total]);
  };
  // On one line: "172/165", "001/021", "TG12/TG30", "272/S-P"; then with look-alike letters read as digits ("l42/I49").
  for (const m of upper.matchAll(/(?<![\dA-Z])([A-Z]{0,4}\d{1,3})[ \t]*\/[ \t]*([A-Z]{0,4}\d{1,3}|[A-Z]{1,3}-P)(?![\dA-Z])/g)) add(plain(m[1]), plain(m[2]));
  for (const m of text.matchAll(/(?<![\w])([\dOoQDlI|!SsB]{1,3})[ \t]*\/[ \t]*([\dOoQDlI|!SsB]{2,3})(?![\w])/g)) {
    if (/\d/.test(m[1]) && /\d/.test(m[2])) add(plain(digits(m[1])), plain(digits(m[2])));
  }
  for (const m of upper.matchAll(/\b(SWSH|SVP|SM|XY|BW|TG|GG)[ \t]?(\d{1,3})\b/g)) add(m[1] + plain(m[2]), '');
  const numbers = new Set(pairs.map(p => p[0]));
  // A total read without its number ("/100") still says which sets fit.
  const totals = new Set(pairs.map(p => p[1]).filter(t => /^\d+$/.test(t)));
  for (const m of text.matchAll(/(?:^|[^\d\w])\/[ \t]*(\d{2,3})(?!\d)/gm)) totals.add(plain(m[1]));

  const read = new Set(words(text));
  const tokens = new Set(upper.match(/[A-Z0-9]+(?:-[A-Z0-9]+)?/g) ?? []);
  const codes = new Set<string>();
  catalogue.sets.forEach(s => { if (s[2].length >= 3 && tokens.has(s[2])) codes.add(s[2]); });

  const largest = new Map<number, number>();           // a set's highest card number, to weigh a printed total against
  for (const c of catalogue.cards) {
    const n = parseInt(c[3], 10);
    if (n > (largest.get(c[2]) ?? 0)) largest.set(c[2], n);
  }
  // Secret rares run past the printed total, and the catalogue may lack a set's last cards.
  const fits = (set: number, total: string) => { const most = largest.get(set) ?? 0; return most >= +total * 0.6 && most <= +total * 2.2; };
  const named = (c: CardRow) => words(c[1].replace(/\[.*?\]/g, '')).filter(w => !FILLER.has(w));

  const ranked: { c: CardRow; points: number }[] = [];
  for (const c of catalogue.cards) {
    const set = catalogue.sets[c[2]];
    const name = named(c);
    const nameRead = name.filter(w => read.has(w)).length;
    const byNumber = !!c[3] && numbers.has(plain(c[3]));
    const byName = name.length > 0 && nameRead === name.length && name.some(w => w.length >= 5);
    if (!byNumber && !byName) continue;
    let points = Math.min(9, nameRead * 3);
    if (byNumber) {
      points += 5;
      if (pairs.some(p => p[0] === plain(c[3]) && /^\d+$/.test(p[1]) && fits(c[2], p[1]))) points += 4;
    } else if ([...totals].some(t => fits(c[2], t))) points += 2;
    if (set[2] && codes.has(set[2])) points += 6;
    points += Math.min(2, words(set[0]).filter(w => !FILLER.has(w) && read.has(w)).length);
    ranked.push({ c, points });
  }
  const variant = (c: CardRow) => (c[1].includes('[') ? 1 : 0);
  ranked.sort((a, b) => b.points - a.points || variant(a.c) - variant(b.c) || b.c[5] - a.c[5] || b.c[4] - a.c[4]);
  const best = ranked[0]?.points ?? 0;
  return { numbers: [...numbers], codes: [...codes], cards: ranked.filter(r => r.points >= best - 6).slice(0, 12).map(r => r.c) };
}
