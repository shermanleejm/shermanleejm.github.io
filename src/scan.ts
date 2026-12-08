import { CardRow, Catalogue, asset } from './lib';

/**
 * A rough card scan, all in the browser: Tesseract (WebAssembly) reads the photo's text, and the collector number,
 * set code and name it finds are looked up in the catalogue. Nothing is uploaded.
 *
 * The number ("172/165") and set code ("sv2a") sit at the foot of a card and the name at the top, in small print,
 * so those two strips are read enlarged. The foot is read four ways, because the number is dark on light on some
 * cards and light on dark on others, and reads best when only digits are looked for. The reader knows English
 * letters and digits only: a Japanese card is found by its number and set code, not its name.
 *
 * A graded card is read off its slab instead. A PSA label prints the year and set ("2025 POKEMON SV11W JP"), the
 * card's number ("#168"), its English name and the grade ("GEM MT" over "10"), so a slab names its card better than
 * the card does, Japanese ones included, and the price shown is that grade's.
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

/** Everything Tesseract finds on the photo: the foot of the card four ways, the top twice (a slab's label is small
 *  print, so once enlarged more), then the whole card. */
export async function readText(file: Blob, progress: Progress): Promise<string> {
  progress('Loading the reader', 0);
  const { createWorker, PSM } = await import('tesseract.js');
  let part = 0;
  const PARTS = 7;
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
    await read(strip(src, 0, 0.3, 2), false);
    await read(strip(src, 0, 1, 0.8), false);
    return found.join('\n');
  } finally {
    await worker.terminate();
  }
}

/** A PSA slab's label, as far as it could be read. */
export type Slab = { grader: 'PSA'; grade: number | null; words: string; number: string; language: string; year: number | null; cert: string };
export type Match = { numbers: string[]; codes: string[]; cards: CardRow[]; slab: Slab | null };

const plain = (n: string) => n.replace(/^0+(?=\d)/, '').toUpperCase();
const words = (text: string) => text.toLowerCase().match(/[a-z][a-z'é]{2,}/g) ?? [];
const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
const FILLER = new Set(['the', 'and', 'pokemon', 'card', 'cards', 'ex', 'gx', 'vmax', 'vstar', 'holo', 'rare', 'basic',
  'stage', 'trainer', 'energy', 'japanese', 'english', 'dark', 'light', 'call', 'full', 'art', 'mega', 'team', 'promo',
  'gem', 'mint', 'special', 'psa', 'jpn', 'edition', 'reverse', 'foil']);
/** Letters a reader mistakes for digits in a collector number. */
const digits = (s: string) => s.replace(/[OoQD]/g, '0').replace(/[lI|!]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8');

// PSA's names for its grades. The long ones are on no card; the short ones ("EX") are, so they need their number.
const GRADE_NAMES: [RegExp, number, boolean][] = [
  [/\b[GC]EM[ -]?M(?:IN)?T?\b/, 10, true], [/\bNM[ -]MT\b/, 8, true], [/\bEX[ -]MT\b/, 6, true], [/\bVG[ -]EX\b/, 4, true],
  [/\bMINT\b/, 9, true], [/\bNM\b/, 7, false], [/\bEX\b/, 5, false], [/\bVG\b/, 3, false], [/\bGOOD\b/, 2, false],
  [/\bFR\b/, 1.5, false], [/\bPR\b/, 1, false],
];
const LABEL_LANGUAGES: [RegExp, string][] = [
  [/\b(JAPANESE|JPN|JP)\b|P\.M\./, 'Japanese'], [/\b(KOREAN|KOR|KR)\b/, 'Korean'], [/\b(CHINESE|CHN|CN)\b/, 'Chinese'],
];

/**
 * The PSA label in what was read, or null for a raw card. A label is taken as read when two of its marks are there,
 * one of them the year line ("2014 P.M. JAPANESE", "2023 POKEMON ...") or a grade's name; the others are the card's
 * number ("#001"), the PSA logo and the certificate number, which stray print on a card can pass for. The grade is the number printed under its name; when that number does not fit the name
 * (a "10" read as "1O", or a number off the card) the name decides.
 */
export function label(text: string): Slab | null {
  const lines = text.toUpperCase().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const years = lines.map(l => /^((?:19|20)\d\d)\s+(?:POKEMON|P\.?M\.?)(?![A-Z])/.exec(l));
  const year = years.find(Boolean);
  // "#020" is read several times over, and so is stray print off the card ("#3"): the number beside the year line
  // wins, then the one read most often, then the longest.
  const hashes = lines.flatMap((l, i) => {
    const m = /(?:^|\s)#\s?([A-Z]{0,4}\d{1,3}[A-Z]?)(?![\dA-Z\/])/.exec(l);
    return m && !/^0+$/.test(m[1]) ? [{ n: plain(m[1]), length: m[1].length, beside: [0, 1, 2].some(back => !!years[i - back]) }] : [];
  });
  const pool = hashes.some(h => h.beside) ? hashes.filter(h => h.beside) : hashes;
  const times = (n: string) => pool.filter(h => h.n === n).length;
  const number = [...pool].sort((x, y) => times(y.n) - times(x.n) || y.length - x.length)[0]?.n ?? '';
  const cert = lines.map(l => /(?:^|\s)(\d{8,9})(?:\s|$)/.exec(l)).find(Boolean);
  const logo = lines.some(l => /(?:^|\s)PSA(?:\s|$)/.test(l));
  // A number that closes a line, as the grade does on the label's right-hand side.
  const closing = (l: string) => { const m = /(?:^|\s)(10|[1-9](?:\.5)?)$/.exec(l); return m ? +m[1] : null; };

  let grade: number | null = null, name = '';
  for (const [pattern, worth, sure] of GRADE_NAMES) {
    for (let i = 0; i < lines.length && !name; i++) {
      const m = pattern.exec(lines[i]);
      if (!m) continue;
      const near = [lines[i], lines[i + 1] ?? '', lines[i + 2] ?? ''].map(closing).filter((n): n is number => n != null);
      const fits = near.find(n => Math.abs(n - worth) <= 0.5);
      if (fits == null && !sure) continue;
      grade = fits ?? worth;
      name = m[0];
    }
    if (name) break;
  }
  const marks = [year, number, name, logo, cert].filter(Boolean).length;
  if (marks < 2 || !(year || name)) return null;
  const joined = lines.join(' ');
  const language = LABEL_LANGUAGES.find(l => l[0].test(joined))?.[1] ?? 'English';
  return { grader: 'PSA', grade, words: name, number, language, year: year ? +year[1] : null, cert: cert ? cert[1] : '' };
}

/**
 * The catalogue's cards that fit what was read, likeliest first. Points: the collector number (5), a set whose size
 * fits the printed total (4), the set code (6), each word of the name (3) and of the set's name (1). A card can
 * get in on its number or on its whole name; the plain printing leads its variants. A slab's label adds its own
 * number (4 more than the card's own), and its language counts for a set in that language (3) and against any
 * other; a set whose name the label prints run together ("SKYLEGEND") gets 3.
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
  // A total read without its number ("/100") still says which sets fit.
  const totals = new Set(pairs.map(p => p[1]).filter(t => /^\d+$/.test(t)));
  const slab = label(text);
  if (slab?.number) add(slab.number, '');
  const numbers = new Set(pairs.map(p => p[0]));
  for (const m of text.matchAll(/(?:^|[^\d\w])\/[ \t]*(\d{2,3})(?!\d)/gm)) totals.add(plain(m[1]));

  const read = new Set(words(text));
  const tokens = new Set(upper.match(/[A-Z0-9]+(?:-[A-Z0-9]+)?/g) ?? []);
  const codes = new Set<string>();
  // A slab prints the set's code beside "POKEMON" and the language, so there a code of two letters counts too.
  const labelled = new Set(slab ? upper.split(/\r?\n/).filter(l => /POKEMON|P\.M\./.test(l)).flatMap(l => l.match(/[A-Z0-9]+(?:-[A-Z0-9]+)?/g) ?? []) : []);
  catalogue.sets.forEach(s => {
    if ((s[2].length >= 3 && tokens.has(s[2])) || (s[2].length >= 2 && labelled.has(s[2]) && s[1] === slab!.language)) codes.add(s[2]);
  });
  const squashed = fold(text);
  const spelled = catalogue.sets.map(s => { const n = fold(s[0]); return !!slab && n.length >= 7 && squashed.includes(n); });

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
    const [own, family] = c[3].split('/');              // a promo is numbered "186/S-P"
    const byNumber = !!own && numbers.has(plain(own));
    const byName = name.length > 0 && nameRead === name.length && name.some(w => w.length >= 5);
    if (!byNumber && !byName) continue;
    let points = Math.min(9, nameRead * 3);
    if (byNumber) {
      points += 5;
      if (pairs.some(p => p[0] === plain(own) && /^\d+$/.test(p[1]) && fits(c[2], p[1]))) points += 4;
    } else if ([...totals].some(t => fits(c[2], t))) points += 2;
    if ((set[2] && codes.has(set[2])) || (family && family.length >= 3 && (tokens.has(family) || labelled.has(family)))) points += 6;
    // The label is large, clean print, so its number outweighs one made out through the plastic.
    if (slab) points += (set[1] === slab.language ? 3 : -3) + (spelled[c[2]] ? 3 : 0) + (byNumber && plain(own) === slab.number ? 4 : 0);
    points += Math.min(2, words(set[0]).filter(w => !FILLER.has(w) && read.has(w)).length);
    ranked.push({ c, points });
  }
  const variant = (c: CardRow) => (c[1].includes('[') ? 1 : 0);
  ranked.sort((a, b) => b.points - a.points || variant(a.c) - variant(b.c) || b.c[5] - a.c[5] || b.c[4] - a.c[4]);
  const best = ranked[0]?.points ?? 0;
  return { slab, numbers: [...numbers], codes: [...codes], cards: ranked.filter(r => r.points >= best - 6).slice(0, 12).map(r => r.c) };
}
