import { useState } from 'react';
import LineChart from '../components/LineChart';
import { Strategies, Strategy, day, pct, useData } from '../lib';

const GROUPS = [
  { key: 'macro', label: 'Macro rotation' },
  { key: 'etf', label: 'ETF strategies' },
  { key: 'futures', label: 'CME futures' },
  { key: 'crypto', label: 'Crypto and perps' },
];

/** What each strategy does and where it stands: [rule in a sentence, status]. */
const ABOUT: Record<string, [string, string]> = {
  macro_rotation: ['Country and US-sector ETFs picked by OECD leading indicators as published at the time, with a three-rule risk switch into cash. Rule fixed before the first run.', 'Beats cash; the signals add nothing'],
  macro_rotation_v2: ['The Train-period pick from 20 pre-registered weighting and cash settings: max-Sharpe weights with the same switch.', 'Failed its Test rules'],
  mix_inverse_vol: ['The main portfolio: world shares, quality sectors and the listing fade, sized by inverse volatility each month from past data only.', 'Backtest, parts picked in-sample'],
  quality: ['The five US sector ETFs whose companies score highest on a quality composite built from SEC filings, re-picked each quarter.', 'Backtest, in-sample'],
  value_quality: ['A fixed pairing of value and quality factor ETFs.', 'Backtest, in-sample'],
  factor_momentum: ['Rotates among factor ETFs by their recent momentum; cash when there is no signal.', 'Backtest, in-sample'],
  capital: ['The five sectors returning the most to shareholders, by breadth across their companies, re-picked each quarter.', 'Backtest, in-sample'],
  vol_targeted_qqq: ['Nasdaq 100 scaled to a 10% volatility target from 20-day realised volatility, up to 1.5×, the rest in short Treasuries.', 'Backtest'],
  mix_risk_parity: ['Every strategy in the catalogue with a history, each sized to add the same risk.', 'Backtest'],
  vt: ['Vanguard Total World Stock, bought and held. The benchmark the ETF strategies have to beat.', 'Benchmark'],
  paper_flows: ['Two published month-end rebalancing rules on equity and Treasury futures (ES, ZN, ZB), held in micro contracts and never into delivery.', 'Paper trading since Oct 2026, decision Oct 2028'],
  farm_russia_wheat: ['Kansas City wheat futures, long or short from one USDA report to the next, on satellite greenness over Russia\'s southern wheat belt.', 'Pre-registered; not yet on paper'],
  paper_trend_overlay: ['Trend following across equity, bond, currency and commodity futures at 10% volatility, as an overlay on a world-share core.', 'Failed the deflated Sharpe rule; paper tracked'],
  paper_listing_fade: ['Short a coin a day after its Coinbase or Upbit listing notice, hedged with BTC, held 30 or 3 days. Chosen on Train, then one look at Test.', 'Passed its one-shot Test; paper trading'],
  btc_eth_vol_momentum: ['BTC and ETH sized by volatility-scaled momentum: decide at one daily close, fill at the next.', 'The rule the bot runs'],
  perp_gold_carry: ['Short the gold perpetual, hold tokenised gold, collect funding when it has been positive for 30 and 7 days.', 'Paper bot'],
  paper_index_carry: ['The same carry rule on newly listed S&P 500, Nasdaq and silver perpetuals against their ETFs.', 'Paper; far too short to judge'],
};

const DETECTORS = [
  ['Gatekeepers', 'Auditor changes, non-reliance on past statements, delisting notices and late filings, from EDGAR full-text search', '3,342'],
  ['Enforcement', 'DOJ press releases, SEC litigation releases and export-control notices, matched to listed companies by name', '692'],
  ['Forensics', 'Accruals and receivables outrunning revenue, from XBRL data across every filer', '120'],
  ['Short sellers', "Short sellers' own published reports, also the labels for testing the rest", '23'],
  ['Borrow', 'Jumps in stock borrow fees; context only, never a trigger alone', '852'],
];

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div><b>{value}</b><span>{label}{sub && <><br />{sub}</>}</span></div>;
}

function Explorer({ all }: { all: Strategy[] }) {
  const [group, setGroup] = useState('etf');
  const [key, setKey] = useState('mix_inverse_vol');
  const inGroup = all.filter(s => s.group === group);
  const s = inGroup.find(x => x.key === key) ?? inGroup[0];
  const bench = s.bench ?? 'Cash';
  const showBench = s.key !== 'vt';
  const lines = [
    { name: s.name.split(' · ')[0], color: 'var(--s1)', pts: s.pts.map(p => [p[0], p[1]] as [string, number]) },
    ...(showBench ? [{ name: bench, color: 'var(--s2)', pts: s.pts.map(p => [p[0], p[2]] as [string, number]) }] : []),
  ];
  const [about, status] = ABOUT[s.key] ?? ['', ''];

  return (
    <div>
      <div className="seg wrap" role="group" aria-label="Strategy group">
        {GROUPS.map(g => (
          <button key={g.key} type="button" aria-pressed={g.key === group}
                  onClick={() => { setGroup(g.key); setKey(all.find(x => x.group === g.key)!.key); }}>{g.label}</button>
        ))}
      </div>
      <div className="explore">
        <div className="picklist" role="listbox" aria-label="Strategies">
          {inGroup.map(x => (
            <button key={x.key} type="button" role="option" aria-selected={x === s} onClick={() => setKey(x.key)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span><b>{x.name}</b><span className="mute small" style={{ display: 'block' }}>{x.from.slice(0, 4)} – {x.to.slice(0, 4)} · Sharpe {x.sharpe.toFixed(2)}</span></span>
              <span className="num" style={{ fontWeight: 600 }}>{pct(x.cagr)}</span>
            </button>
          ))}
        </div>
        <div className="panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 16px', alignItems: 'baseline' }}>
            <h3>{s.name}: 1 grew to {s.pts[s.pts.length - 1][1].toFixed(2)}{showBench && <span className="mute" style={{ fontWeight: 400 }}> · {bench} {s.pts[s.pts.length - 1][2].toFixed(2)}</span>}</h3>
            <span className="tag">{status}</span>
          </div>
          <p className="mute small" style={{ margin: '6px 0 10px', maxWidth: '80ch' }}>{about}</p>
          <div className="key">
            <span><i style={{ background: 'var(--s1)' }} />{s.name}</span>
            {showBench && <span><i style={{ background: 'var(--s2)' }} />{bench}</span>}
          </div>
          <LineChart lines={lines} />
          <div className="figs five" style={{ marginTop: 10, borderTopColor: 'var(--line)' }}>
            <Stat label="a year, after costs" value={pct(s.cagr)} sub={s.bench_cagr != null && showBench ? `${bench} ${pct(s.bench_cagr)}` : undefined} />
            <Stat label="Sharpe over T-bills" value={s.sharpe.toFixed(2)} />
            <Stat label="worst fall" value={pct(s.max_dd, 0).replace('-', '−')} sub={s.bench_max_dd && showBench ? `${bench} ${pct(s.bench_max_dd, 0).replace('-', '−')}` : undefined} />
            <Stat label="volatility" value={pct(s.vol)} />
            <Stat label="of history" value={`${s.years.toFixed(1)} yrs`} sub={`to ${day(s.to)}`} />
          </div>
          <ul className="tight">
            <li>Costs charged: {s.costs}.</li>
            {s.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function Trading() {
  const { data, error } = useData<Strategies>('strategies.json');
  return (
    <main>
      <section className="band sky">
        <div className="in">
          <a className="back" href="#/">← All projects</a>
          <div className="split">
            <h1>Trading research and bot</h1>
            <p className="lede" style={{ margin: 0 }}>
              One harness runs every strategy with the same costs and the same tests. An idea's rule and pass marks are committed before its backtest runs, and the result is published whichever way it falls.
            </p>
          </div>
          <div className="figs">
            <Stat value="14.9%" label="a year, main portfolio, 2009–26" sub="world shares 10.9%" />
            <Stat value="0.95" label="Sharpe, rebalancing flows on CME futures, 2010–26" />
            <Stat value="−39%" label="macro rotation's worst fall" sub="same funds held: −58%" />
            <Stat value="30" label="strategies in the catalogue, one harness" />
            <Stat value="31" label="written tests, most of them fails" />
          </div>
        </div>
      </section>

      <section className="band">
        <div className="in sect">
          <h2>Every strategy, with its caveats attached</h2>
          <p className="sub">Growth of 1 after costs, against each strategy's own benchmark. The notes under the chart are the ones the catalogue shows me; nothing is trimmed for this page.</p>
          {error && <p className="bad">{error}</p>}
          {data && <Explorer all={data.strategies} />}
        </div>
      </section>

      <section className="band tint">
        <div className="in sect">
          <h2>Macro rotation: it beats cash, and I can say exactly why</h2>
          <p className="sub">Country and sector ETFs steered by the business cycle. The rule was written down before any result was computed, then tested against a twin that holds the same funds with no signal at all.</p>
          <div className="cols2">
            <div>
              <h3>The rule</h3>
              <ul className="tight" style={{ fontSize: 16 }}>
                <li><b style={{ color: 'var(--ink)' }}>Risk switch.</b> Count three published alarms: the Sahm rule, the Chicago Fed's financial conditions index and the OFR stress index. None on: fully invested. One: half. Two or more: cash.</li>
                <li><b style={{ color: 'var(--ink)' }}>Countries.</b> Eight economies, equal weight in those whose OECD leading indicator is rising.</li>
                <li><b style={{ color: 'var(--ink)' }}>Sectors.</b> The US cycle phase picks the sectors, by the textbook map: recovery, expansion, slowdown, contraction.</li>
                <li><b style={{ color: 'var(--ink)' }}>No hindsight.</b> Each month uses the indicator vintage that was public that month, which is why the test starts in 2001 and not earlier.</li>
                <li><b style={{ color: 'var(--ink)' }}>Costs.</b> 10 bp per traded dollar, monthly, next-day close.</li>
              </ul>
            </div>
            <div>
              <h3>The result, 2001 – 2026</h3>
              <div className="scroll">
                <table style={{ marginTop: 8 }}>
                  <thead><tr><th>Book</th><th className="r">A year</th><th className="r">Vol</th><th className="r">Sharpe</th><th className="r">Worst fall</th></tr></thead>
                  <tbody>
                    <tr><td><b>Macro rotation</b></td><td className="r">6.2%</td><td className="r">12.4%</td><td className="r">0.39</td><td className="r">−39%</td></tr>
                    <tr><td>Twin: same funds, always in</td><td className="r">7.6%</td><td className="r">18.9%</td><td className="r">0.38</td><td className="r">−58%</td></tr>
                    <tr><td>Cash</td><td className="r">1.9%</td><td className="r"></td><td className="r"></td><td className="r"></td></tr>
                  </tbody>
                </table>
              </div>
              <div className="scroll">
                <table style={{ marginTop: 14 }}>
                  <thead><tr><th>Pass rule, set in advance</th><th>Result</th><th className="r">Verdict</th></tr></thead>
                  <tbody>
                    <tr><td>Beats cash</td><td>+4.2% a year, p 0.008</td><td className="r"><b className="good">Pass</b></td></tr>
                    <tr><td>Signals beat the twin</td><td>Sharpe +0.007, p 0.48</td><td className="r"><b className="bad">Fail</b></td></tr>
                    <tr><td>Holds in both halves</td><td>Train +0.39, Test −0.30</td><td className="r"><b className="bad">Fail</b></td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <p style={{ marginTop: 20, maxWidth: '90ch' }}>
            <b>What it means.</b> The switch kept the book in cash through 2008 and a third less volatile throughout, but it also missed 2009 and fired late in 2020.
            Choosing countries and sectors added nothing: a long-short book of favoured against unfavoured funds earned 1.2% a year, less than T-bills.
            I then ran 20 pre-registered weighting and cash settings and two rounds with inverse ETFs in place of cash. None passed, so the first rule stands unchanged, labelled with its verdict.
          </p>
        </div>
      </section>

      <section className="band">
        <div className="in cols2 sect">
          <div>
            <h2>The bot</h2>
            <p className="sub" style={{ marginBottom: 10 }}>New rules run on paper before they run with money. The engineering goal is that nothing surprising happens while I'm asleep.</p>
            <ul className="tight" style={{ fontSize: 16, display: 'grid', gap: 8 }}>
              <li><b style={{ color: 'var(--ink)' }}>Spot and perpetuals.</b> BTC and ETH momentum on Coinbase spot; carry and listing trades on its derivatives venue, where funding is part of the return.</li>
              <li><b style={{ color: 'var(--ink)' }}>Paper first, with a decision date.</b> Each new rule gets a paper ledger, a first read and a keep-or-drop date registered before day one. A changed rule restarts the clock.</li>
              <li><b style={{ color: 'var(--ink)' }}>Errors hold, never guess.</b> A failed call holds orders and retries. Only my Stop turns a bot off, and switching one back on never trades by itself.</li>
              <li><b style={{ color: 'var(--ink)' }}>Honest costs.</b> Backtests charge 30 bp a trade against about 11 bp measured, and futures pay fee plus a tick on every change and roll.</li>
              <li><b style={{ color: 'var(--ink)' }}>Never to delivery.</b> Futures roll on fixed deadlines, in micro contracts.</li>
            </ul>
          </div>
          <div>
            <h2>Short Kings</h2>
            <p className="sub" style={{ marginBottom: 10 }}>An early-warning screen for listed companies whose public record starts to disagree with their story. Research only; it places no trades.</p>
            <div className="scroll">
              <table>
                <thead><tr><th>Detector</th><th>What it reads</th><th className="r">Flags</th></tr></thead>
                <tbody>{DETECTORS.map(d => <tr key={d[0]}><td><b>{d[0]}</b></td><td className="small">{d[1]}</td><td className="r">{d[2]}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="mute small" style={{ marginTop: 10 }}>
              10,368 listed companies and about 20,000 enforcement documents are matched daily. A company's score is its flags' severities with a 90-day half-life,
              doubled when two independent detector families fire within 180 days. A trade-data detector also watches controlled goods moving through transshipment hubs.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
