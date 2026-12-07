import { useEffect, useState } from 'react';

export const EMAIL = 'leesherman@live.com.sg';
export const LINKEDIN = 'https://www.linkedin.com/in/shrmnl/';
export const GITHUB = 'https://github.com/shermanleejm';

/** Files in /public, addressed so they load from any hash route. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const cache = new Map<string, Promise<unknown>>();

/** A JSON file from /public/data, fetched once per visit. */
export function useData<T>(name: string): { data: T | null; error: string } {
  const [state, set] = useState<{ data: T | null; error: string }>({ data: null, error: '' });
  useEffect(() => {
    let live = true;
    if (!cache.has(name)) {
      cache.set(name, fetch(asset(`data/${name}`)).then(r => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      }));
    }
    cache.get(name)!.then(
      d => live && set({ data: d as T, error: '' }),
      () => { cache.delete(name); if (live) set({ data: null, error: 'This data could not be loaded. Reload to try again.' }); },
    );
    return () => { live = false; };
  }, [name]);
  return state;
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

export type Offer = { s: string; p: number; l: boolean; c: string };
export type Sale = { d: string; p: number; post: number; t: string; a: boolean };
export type Card = {
  n: string; code: string; set: string; lang: string; img: string; mkt: number | null;
  src: string; read: string; avg: number; sales: Sale[]; offers: Offer[];
};
export type Cards = { snapshot: string; cards: Card[] };

export type Strategy = {
  key: string; group: string; name: string; from: string; to: string; years: number;
  cagr: number; vol: number; sharpe: number; max_dd: number;
  bench: string | null; bench_cagr: number | null; bench_max_dd: number | null;
  alpha_t: number | null; p_cash: number | null; costs: string; notes: string[];
  pts: [string, number, number][];
};
export type Strategies = { generated: string; strategies: Strategy[] };

/** An ask this far under the sold average is a placeholder price or a mislisting, not a deal. */
export const TOO_CHEAP = 0.4;
export const realOffers = (c: Card) => c.offers.filter(o => o.p >= TOO_CHEAP * c.avg);
