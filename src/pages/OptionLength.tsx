import LineChart from '../components/LineChart';
import { useData } from '../lib';

/** One failed test in full: matching option length to the macro signal (Helper, 23 Dec 2026). A fixed result, so the
 *  curves are a snapshot in public/data/option_length.json: [date, matched options, same exposure in ETFs, VT]. */

type Test = { from: string; to: string; pts: [string, number, number, number][] };

const RESULTS: [string, string, string][] = [
  ['World shares alone (VT)', '8.4%', '−50%'],
  ['Same exposure held in the ETFs', '8.0%', '−43%'],
  ['Options, one length for every signal (1, 3, 6 or 12 months)', '6.5 to 6.8%', '−38 to −42%'],
  ['Options, length matched to the signal', '6.5%', '−40%'],
];

const LENGTHS: [string, string][] = [
  ['Fear: VIX at or above its 3-month level', '1 month'],
  ['200-day trend', '3 months'],
  ['Credit spreads widening; inflation rising', '6 months'],
  ['Yield curve inverted; unemployment rising', '12 months'],
];

export default function OptionLength() {
  const { data, error } = useData<Test>('option_length.json');
  const line = (i: 1 | 2 | 3) => data!.pts.map(p => [p[0], p[i]] as [string, number]);
  const lines = data ? [
    { name: 'Options, matched', color: 'var(--s1)', pts: line(1) },
    { name: 'VT', color: 'var(--s2)', pts: line(3) },
  ] : [];
  return (
    <section className="band">
      <div className="in sect">
        <h2>A test that failed: matching option length to the signal</h2>
        <p className="sub">
          Some macro signals play out in weeks, others over a year. Does buying options that last as long as the signal
          should beat simply holding world shares? No: its CAGR was 6.5% against 8.4%.
        </p>
        <div className="cols2">
          <div className="panel">
            <div className="key">
              <span><i style={{ background: 'var(--s1)' }} />VT plus options, length matched</span>
              <span><i style={{ background: 'var(--s2)' }} />VT</span>
            </div>
            {error && <p className="bad">{error}</p>}
            {data && <LineChart lines={lines} />}
            <p className="mute small" style={{ margin: '8px 0 0' }}>Growth of 1 after costs, July 2008 to December 2026. Backtest, never traded.</p>
          </div>
          <div>
            <div className="scroll">
              <table>
                <thead><tr><th>Portfolio</th><th className="r">CAGR</th><th className="r">Worst fall</th></tr></thead>
                <tbody>
                  {RESULTS.map(([name, cagr, dd]) => <tr key={name}><td>{name}</td><td className="r">{cagr}</td><td className="r">{dd}</td></tr>)}
                </tbody>
              </table>
            </div>
            <div className="scroll" style={{ marginTop: 18 }}>
              <table>
                <thead><tr><th>Signal</th><th className="r">Option length</th></tr></thead>
                <tbody>
                  {LENGTHS.map(([signal, length]) => <tr key={signal}><td>{signal}</td><td className="r">{length}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <ul className="tight" style={{ marginTop: 18, maxWidth: '90ch' }}>
          <li>The rules were written down first: while a signal is on, hold options on US shares (SPY), long Treasuries (TLT) and energy (XLE) on top of VT, each worth 10% of the portfolio.</li>
          <li>Length made no reliable difference. All 4,096 ways of giving the six signals a length of 1, 3, 6 or 12 months trailed VT; the best, picked with hindsight, had a CAGR of 7.2%.</li>
          <li>The signals added nothing either: with their dates shifted at random, the same options had a CAGR of 6.6%.</li>
          <li>Option prices are modelled, not historical quotes. The model is close to live SPY and TLT prices and too high on some short energy options. The yield curve and unemployment signals fired only a few times.</li>
        </ul>
      </div>
    </section>
  );
}
