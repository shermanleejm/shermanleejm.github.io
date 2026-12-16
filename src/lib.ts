import { useEffect, useState } from 'react';

export const EMAIL = 'leesherman@outlook.sg';
export const LINKEDIN = 'https://www.linkedin.com/in/shrmnl/';

/** Files in /public, addressed so they load from any hash route. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const cache = new Map<string, Promise<unknown>>();

/** A JSON file under /public/data, fetched once per visit. */
export function load<T>(name: string): Promise<T> {
  if (!cache.has(name)) {
    const request = fetch(asset(`data/${name}`)).then(r => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json();
    });
    request.catch(() => cache.delete(name));
    cache.set(name, request);
  }
  return cache.get(name) as Promise<T>;
}

export function useData<T>(name: string | null): { data: T | null; error: string } {
  const [state, set] = useState<{ name: string | null; data: T | null; error: string }>({ name: null, data: null, error: '' });
  useEffect(() => {
    if (!name) return;
    let live = true;
    load<T>(name).then(
      data => live && set({ name, data, error: '' }),
      () => live && set({ name, data: null, error: 'This data could not be loaded. Reload to try again.' }),
    );
    return () => { live = false; };
  }, [name]);
  // A file asked for a moment ago must not show under the next one's name.
  return state.name === name ? { data: state.data, error: state.error } : { data: null, error: '' };
}

export const sgd = (v: number, cents = true) =>
  'S$' + v.toLocaleString('en-SG', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
export const pct = (v: number, digits = 1) => (v * 100).toFixed(digits) + '%';
export const signed = (v: number, digits = 0) => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(digits) + '%';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-06" as "6 Dec 2026", read as a plain calendar date. */
export function day(iso: string, year = true) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${year ? ' ' + y : ''}`;
}

// --- the card catalogue (public/data/catalogue, written weekly by Helper) ---

/** [id, name, set (position in `sets`), number, what it sells for in S$ (0 if unknown), shops that stock it] */
export type CardRow = [number, string, number, string, number, number];
/** [name, language, the code printed on its cards ("SV2A") or "", file name] */
export type SetRow = [string, string, string, string];
export type Catalogue = {
  generated: string; usd_to_sgd: number; grades: string[]; featured: number;
  counts: { cards: number; with_sales: number; with_shops: number; shop_prices: number; slabs: number };
  sets: SetRow[]; cards: CardRow[];
  /** Groups of card ids printing the same art (English, Japanese and Chinese copies, reprints): Tag Team GX so far. */
  twins?: number[][];
};
/** One card in its set's file. */
export type CardDetail = {
  img: string;
  p: (number | null)[];                         // S$ per grade, in the catalogue's `grades` order
  s: [string, number, string, string][];        // last raw sales: date, S$, title, "e" eBay or "t" TCGplayer
  o: [string, number, number, string][];        // shops: name, S$ landed, 1 if in Singapore, note
  g: [string, string, number][];                // slabs on sale: shop, grade, S$ landed
};
export type SetFile = Record<string, CardDetail>;

/** An ask this far under what the card sells for is a placeholder price or another card, not a deal. */
export const TOO_CHEAP = 0.4;
export const realShops = (d: CardDetail, sells: number) => d.o.filter(o => !sells || o[1] >= TOO_CHEAP * sells);

/** A catalogue picture at a width that suits a card on screen; the stored address is the full-size one. */
export const picture = (url: string, width: 240 | 1600 = 240) => url.replace(/\/1600\.jpg$/, `/${width}.jpg`);

export type Strategy = {
  key: string; group: string; name: string; from: string; to: string; years: number;
  cagr: number; vol: number; sharpe: number; max_dd: number;
  bench: string | null; bench_cagr: number | null; bench_max_dd: number | null;
  /** The first day the benchmark (VT, from June 2008) and the strategy share; both are measured from it. */
  bench_from?: string; same_cagr?: number; same_max_dd?: number;
  /** One of its tab's four best by yearly return; the rest are exported for the headline figures only. */
  shown?: boolean;
  p_cash: number | null; costs: string; notes: string[];
  pts: [string, number, number | null][];      // date, strategy, benchmark (null before the benchmark starts)
};
export type Strategies = {
  generated: string; total: number;
  helper: { lines: number; tests: number; jobs: number; writeups: number; commits: number };
  strategies: Strategy[];
  macro?: MacroReading | null;
  vol_spy?: VolSpyReading | null;
};

/** What Vol-managed SPY read at the last month-end (Helper's vol_spy_reading). */
export type VolSpyReading = {
  month_end: string; realised_vol: number; longrun_vol: number; exposure: number; cap: number; warmup: number;
  months: [string, number, number, number][];   // month decided ("YYYY-MM"), exposure set, realised vol, long-run vol
};

/** What the macro rotation read at the last month-end (Helper's macro_reading). */
export type MacroReading = {
  month_end: string; held_from: string; us_phase: string | null;
  rules: { name: string; value: number; threshold: number; on: boolean; spells: [string, string][] }[];
  countries: { iso: string; fund: string; month: string; value: number; prev: number; phase: string }[];
  sectors: { name: string; fund: string }[];
  held: Record<string, number>;
};
