import { useEffect, useRef, useState } from 'react';
import LineChart from '../components/LineChart';
import { MacroReading, Strategies, Strategy, VolSpyReading, asset, day, pct, useData } from '../lib';
import MacroReads from './MacroReads';
import OptionLength from './OptionLength';
import VolSpyReads from './VolSpyReads';

// Each group has its own link: "#wheat" (or "#/trading/wheat") opens the page on that tab.
// ETF and macro strategies share one tab since 16 Dec 2026; "#macro" still opens it.
const GROUPS = [
  { key: 'etf', label: 'ETFs and macro', hash: 'etf', also: ['macro'] },
  { key: 'futures', label: 'CME futures', hash: 'wheat' },
  { key: 'crypto', label: 'Crypto and perps', hash: 'crypto' },
];
/** Hashes that belong to this page, for the router: each group's link and its key. */
export const TRADING_HASHES = GROUPS.flatMap(g => [g.hash, g.key, ...(g.also ?? [])]);

/** The group named in the URL, if any. */
function groupFromHash() {
  const [first, second] = window.location.hash.replace(/^#\/?/, '').split(/[/?]/);
  const h = first === 'trading' ? second : first;
  return GROUPS.find(g => g.hash === h || g.key === h || (g.also ?? []).includes(h))?.key;
}

/** What each strategy does and where it stands: [rule in a sentence, status]. */
const ABOUT: Record<string, [string, string]> = {
  macro_rotation_v2: ['Country and US-sector ETFs picked each month by OECD leading indicators as published at the time, weighted for the best return per unit of risk, with three warning rules that move part or all of it into cash. The version picked on Train from 20 pre-registered weighting and cash settings.', 'Beats cash; failed its Test rules'],
  mix_inverse_vol: ['The main portfolio: world shares, quality sectors and the listing fade, sized by inverse volatility each month from past data only.', 'Backtest, parts picked in-sample'],
  quality: ['The five US sector ETFs whose companies score highest on a quality composite built from SEC filings, re-picked each quarter.', 'Backtest, in-sample'],
  factor_momentum: ['Rotates among factor ETFs by their recent momentum; cash when there is no signal.', 'Backtest, in-sample'],
  vol_targeted_qqq: ['Nasdaq 100 scaled to a 10% volatility target from 20-day realised volatility, up to 1.5×, the rest in short Treasuries.', 'Backtest'],
  vol_managed_spy: ['The S&P 500 (SPY) held in proportion to 1 ÷ last month’s realised variance against its long-run average, re-set each month-end, up to 1.5×, the rest in T-bills. A published rule (Moreira & Muir, 2017), run with only data known at each month-end.', 'Published 2017; the years since are out of sample'],
  paper_flows: ['Two published month-end rebalancing rules on equity and Treasury futures (ES, ZN, ZB), held in micro contracts and never into delivery.', 'Paper trading since Oct 2026, decision Oct 2028'],
  farm_russia_wheat: ['Kansas City wheat futures, long or short from one USDA report to the next, on satellite greenness over Russia\'s southern wheat belt.', 'Pre-registered; not yet on paper'],
  paper_trend_overlay: ['Trend following across equity, bond, currency and commodity futures at 10% volatility, as an overlay on a world-share core.', 'Failed the deflated Sharpe rule; paper tracked'],
  paper_listing_fade: ['Short a coin a day after its Coinbase or Upbit listing notice, hedged with BTC, held 30 or 3 days. Chosen on Train, then one look at Test.', 'Passed its one-shot Test; paper trading'],
  top_crypto_breakout: ['Six of the most traded coins, each bought when its daily close breaks 1.5 standard deviations above its 20-day average and sold when it closes back under the average. Chosen on Train (2017–22), then one look at Test.', 'Passed its one-shot Test'],
  btc_eth_vol_momentum: ['BTC and ETH sized by volatility-scaled momentum: decide at one daily close, fill at the next.', 'The rule the bot runs'],
  perp_gold_carry: ['Short the gold perpetual, hold tokenised gold, collect funding when it has been positive for 30 and 7 days.', 'Paper bot'],
};

const FIELDS = [
  { file: 'russia_0.jpg', when: '30 Apr 2026', stage: 'Spring regrowth', ndvi: '0.71' },
  { file: 'russia_1.jpg', when: '10 May 2026', stage: 'Peak green', ndvi: '0.68' },
  { file: 'russia_2.jpg', when: '2 Jul 2026', stage: 'Ripening', ndvi: '0.30' },
  { file: 'russia_3.jpg', when: '8 Aug 2026', stage: 'Harvested', ndvi: '0.24' },
];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Helper's notes write a compound return as "15.9% a year"; the page calls it CAGR throughout. */
const asCagr = (note: string) => note.replace(/(\d%) a year\b/g, '$1 CAGR');
const fall = (v: number) => pct(v, 0).replace('-', '−');

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div><b>{value}</b><span>{label}{sub && <><br />{sub}</>}</span></div>;
}

/** Names as the page shows them: one version of each strategy is shown, so its version number is left off. */
const NAMES: Record<string, string> = { macro_rotation_v2: 'Macro rotation' };
const named = (s: Strategy) => NAMES[s.key] ?? s.name;

function Explorer({ all, macro, volSpy }: { all: Strategy[]; macro?: MacroReading | null; volSpy?: VolSpyReading | null }) {
  const [group, setGroup] = useState(() => groupFromHash() ?? 'etf');
  const [key, setKey] = useState('mix_inverse_vol');
  const top = useRef<HTMLDivElement>(null);
  // Opened from a group's link: show that tab and scroll to it, clear of the sticky header.
  useEffect(() => {
    const go = () => {
      const g = groupFromHash();
      if (!g || !top.current) return;
      setGroup(g);
      const scroll = () => {
        if (!top.current) return;
        const header = document.querySelector('.nav')?.getBoundingClientRect().height ?? 0;
        window.scrollTo({ top: top.current.getBoundingClientRect().top + window.scrollY - header - 12 });
      };
      scroll();
      document.fonts?.ready.then(scroll);   // on a first visit the web fonts land after this and push the tabs down
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);
  // Each tab lists its strategies by CAGR, highest first.
  const ranked = (g: string) => all.filter(x => x.group === g && x.shown !== false).sort((a, b) => b.cagr - a.cagr);
  const inGroup = ranked(group);
  const s = inGroup.find(x => x.key === key) ?? inGroup[0];
  const bench = s.bench ?? 'VT';
  // VT starts in June 2008: an older strategy is compared with it over the years they share.
  const late = !!s.bench_from && s.bench_from > s.from;
  const since = late ? `${MON[+s.bench_from!.slice(5, 7) - 1]} ${s.bench_from!.slice(0, 4)}` : '';
  const last = s.pts[s.pts.length - 1];
  const showBench = s.key !== 'vt';
  const lines = [
    { name: named(s).split(' · ')[0], color: 'var(--s1)', pts: s.pts.map(p => [p[0], p[1]] as [string, number]) },
    ...(showBench ? [{ name: bench, color: 'var(--s2)', pts: s.pts.filter(p => p[2] != null).map(p => [p[0], p[2]!] as [string, number]) }] : []),
  ];
  const [about, status] = ABOUT[s.key] ?? ['', ''];

  return (
    <div ref={top}>
      <div className="seg wrap" role="group" aria-label="Strategy group">
        {GROUPS.map(g => (
          <button key={g.key} type="button" aria-pressed={g.key === group}
                  onClick={() => {
                    setGroup(g.key); setKey(ranked(g.key)[0].key);
                    history.replaceState(null, '', `#${g.hash}`);   // the tab's own link, without a jump
                  }}>{g.label}</button>
        ))}
      </div>
      <div className="explore">
        <div className="picklist" role="listbox" aria-label="Strategies">
          {inGroup.map(x => (
            <button key={x.key} type="button" role="option" aria-selected={x === s} onClick={() => setKey(x.key)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span><b>{named(x)}</b><span className="mute small" style={{ display: 'block' }}>{x.from.slice(0, 4)} – {x.to.slice(0, 4)} · Sharpe {x.sharpe.toFixed(2)}</span></span>
              <span className="num" style={{ fontWeight: 600, textAlign: 'right' }}>{pct(x.cagr)}<span className="mute small" style={{ display: 'block', fontWeight: 400 }}>CAGR</span></span>
            </button>
          ))}
        </div>
        <div className="panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 16px', alignItems: 'baseline' }}>
            <h3>{named(s)}: 1 grew to {last[1].toFixed(2)}{showBench && !late && last[2] != null && <span className="mute" style={{ fontWeight: 400 }}> · {bench} {last[2].toFixed(2)}</span>}</h3>
            <span className="tag">{status}</span>
          </div>
          <p className="mute small" style={{ margin: '6px 0 10px', maxWidth: '80ch' }}>{about}</p>
          <div className="key">
            <span><i style={{ background: 'var(--s1)' }} />{named(s)}</span>
            {showBench && <span><i style={{ background: 'var(--s2)' }} />{bench}{late && `, from ${since}, starting level with it`}</span>}
          </div>
          <LineChart lines={lines} />
          <div className="figs five" style={{ marginTop: 10, borderTopColor: 'var(--line)' }}>
            <Stat label="CAGR, after costs" value={pct(s.cagr)} sub={s.bench_cagr != null && showBench ? (late ? `from ${since}: ${pct(s.same_cagr!)}, ${bench} ${pct(s.bench_cagr)}` : `${bench} ${pct(s.bench_cagr)}`) : undefined} />
            <Stat label="Sharpe over T-bills" value={s.sharpe.toFixed(2)} />
            <Stat label="worst fall" value={pct(s.max_dd, 0).replace('-', '−')} sub={s.bench_max_dd != null && showBench ? (late ? `from ${since}: ${fall(s.same_max_dd!)}, ${bench} ${fall(s.bench_max_dd)}` : `${bench} ${fall(s.bench_max_dd)}`) : undefined} />
            <Stat label="volatility" value={pct(s.vol)} />
            <Stat label="of history" value={`${s.years.toFixed(1)} yrs`} sub={`to ${day(s.to)}`} />
          </div>
          <ul className="tight">
            <li>Costs charged: {s.costs}.</li>
            {s.notes.map((n, i) => <li key={i}>{asCagr(n)}</li>)}
          </ul>
        </div>
      </div>
      {s.key === 'macro_rotation_v2' && macro && <MacroReads m={macro} />}
      {s.key === 'vol_managed_spy' && volSpy && <VolSpyReads v={volSpy} />}
      {group === 'futures' && (
        <div className="fields">
          <h3>What the wheat signal looks at</h3>
          <p className="mute" style={{ maxWidth: '90ch', margin: '6px 0 14px' }}>
            One 6 km square of winter wheat in southern Russia through the 2026 season, seen by Sentinel-2 at 10 m a pixel.
            The Russian wheat strategy averages greenness like this over every cropland cell in the gold area, compares it with the last five seasons,
            and holds Kansas City wheat futures, long or short, from one USDA crop report to the next.
          </p>
          <div className="frames">
            {FIELDS.map(f => (
              <figure key={f.file}>
                <img src={asset(`img/fields/${f.file}`)} alt={`Wheat fields from orbit, ${f.when}`} loading="lazy" />
                <figcaption><b>{f.stage}</b><span className="mute small">{f.when} · greenness {f.ndvi}</span></figcaption>
              </figure>
            ))}
            <figure>
              <img src={asset('img/fields/russia_map.jpg')} alt="Map of southern Russia's cropland cells" loading="lazy" />
              <figcaption><b>Where it looks</b><span className="mute small">Gold: the cropland cells averaged. Ring: the square shown</span></figcaption>
            </figure>
          </div>
          <p className="mute small" style={{ marginTop: 8 }}>Greenness is NDVI, from 0 (bare soil) to 1 (dense crop). Contains modified Copernicus Sentinel data, 2026.</p>
        </div>
      )}
    </div>
  );
}

export default function Trading() {
  const { data, error } = useData<Strategies>('strategies.json');
  const pick = (key: string) => data?.strategies.find(s => s.key === key);
  const main = pick('mix_inverse_vol'), flows = pick('paper_flows');
  const span = (s: Strategy) => `${s.from.slice(0, 4)}–${s.to.slice(2, 4)}`;
  return (
    <main>
      <section className="band sky">
        <div className="in">
          <a className="back" href="#/">← All projects</a>
          <div className="split">
            <h1>Trading research</h1>
            <p className="lede" style={{ margin: 0 }}>
              One harness runs every strategy with the same costs and the same tests. An idea's rule and pass marks are committed before its backtest runs, and the result is published whichever way it falls.
            </p>
          </div>
          <div className="figs">
            <Stat value={main ? pct(main.cagr) : '–'} label={`CAGR, main portfolio, ${main ? span(main) : ''}`} sub={main?.bench_cagr != null ? `world shares ${pct(main.bench_cagr)}` : undefined} />
            <Stat value={flows ? flows.sharpe.toFixed(2) : '–'} label={`Sharpe, rebalancing flows on CME futures, ${flows ? span(flows) : ''}`} />
            <Stat value={main ? fall(main.max_dd) : '–'} label="main portfolio's worst fall" sub={main?.bench_max_dd != null ? `world shares ${fall(main.bench_max_dd)}` : undefined} />
            <Stat value={data ? String(data.total) : '–'} label="strategies in the catalogue, one harness" />
            <Stat value={data ? String(data.helper.writeups) : '–'} label="written tests, most of them fails" />
          </div>
        </div>
      </section>

      <section className="band">
        <div className="in sect">
          <h2>Selected strategies, caveats attached</h2>
          <p className="sub">Up to four per area, the best by CAGR (compound yearly growth){data ? `, from the ${data.total} in the catalogue` : ''}. Growth of 1 after costs, against world shares (VT) throughout. The notes under the chart are the ones the catalogue shows me; nothing is trimmed for this page.</p>
          {error && <p className="bad">{error}</p>}
          {data && <Explorer all={data.strategies} macro={data.macro} volSpy={data.vol_spy} />}
        </div>
      </section>

      <OptionLength />
    </main>
  );
}
