import { MacroReading } from '../lib';

/** The measures the macro rotation reads, with this month's readings and past examples, all from Helper's export. */

const ECONOMIES: Record<string, string> = {
  USA: 'United States', JPN: 'Japan', DEU: 'Germany', GBR: 'United Kingdom', FRA: 'France', CAN: 'Canada',
  AUS: 'Australia', MEX: 'Mexico',
};

const CYCLE: [string, string][] = [
  ['Recovery', 'financials, discretionary, industrials, real estate, technology, materials'],
  ['Expansion', 'technology, industrials, materials, energy'],
  ['Slowdown', 'energy, materials, health care, staples, utilities'],
  ['Contraction', 'staples, utilities, health care'],
];

/** What each warning rule measures, by the start of its name. */
const LIGHTS: [string, string, string][] = [
  ['Sahm', 'Sahm rule (US jobs)',
    'How far the US unemployment rate\'s three-month average has risen above its low of the past year, in percentage points. It has crossed 0.50 at the start of every US recession since 1970.'],
  ['NFCI', 'Chicago Fed financial conditions',
    'A weekly index of over a hundred measures of US money, debt and equity markets. Zero is average; above zero, borrowing and funding are harder than usual.'],
  ['OFR', 'OFR financial stress',
    'A daily index from the US Office of Financial Research, built from 33 market measures: volatility, credit spreads, funding costs and valuations. Zero is average stress; above zero, markets are more strained than usual.'],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (ym: string, names = MONTHS) => `${names[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const next = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const span = ([a, b]: [string, string]) => (a === b ? month(a) : `${month(a)} – ${month(b)}`);
const signed = (x: number, dp = 2) => `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(x).toFixed(dp)}`;

/** Month-ends ("YYYY-MM") with two or more rules on: the strategy then held only cash for the month after. */
function cashMonths(rules: MacroReading['rules']): string[] {
  const count: Record<string, number> = {};
  for (const r of rules) for (const [a, b] of r.spells) for (let m = a; m <= b; m = next(m)) count[m] = (count[m] ?? 0) + 1;
  return Object.keys(count).filter(m => count[m] >= 2).sort();
}

/** Consecutive months joined into runs. */
function runs(months: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const m of months) {
    if (out.length && next(out[out.length - 1][1]) === m) out[out.length - 1][1] = m;
    else out.push([m, m]);
  }
  return out;
}

export default function MacroReads({ m }: { m: MacroReading }) {
  const ym = m.month_end.slice(0, 7);
  const holding = next(ym);
  const on = m.rules.filter(r => r.on).length;
  const equity = on === 0 ? 'fully invested' : on === 1 ? 'half in cash' : 'all in cash';
  const cash = cashMonths(m.rules);
  const crisis = runs(cash).find(([a, b]) => a <= '2008-10' && b >= '2008-10');
  const covid = cash.filter(x => x.startsWith('2020')).map(x => LONG[+next(x).slice(5, 7) - 1]);
  // When a rule's spell that covers a given month began.
  const firstIn = (prefix: string, during: string) =>
    m.rules.find(r => r.name.startsWith(prefix))?.spells.find(([a, b]) => a <= during && b >= during)?.[0];
  const growing = m.countries.filter(c => c.phase === 'expansion' || c.phase === 'recovery');
  const unheld = m.sectors.filter(s => !m.held[s.fund]);

  return (
    <div className="fields reads">
      <h3>What the macro rotation reads</h3>
      <p className="mute" style={{ maxWidth: '90ch', margin: '6px 0 14px' }}>
        Two kinds of measure, read at each month-end from figures published by then. The readings below are from the end
        of {month(ym, LONG)} and set what it holds in {month(holding, LONG)}.
      </p>

      <h4>1. Leading indicators: where each economy is in its cycle</h4>
      <p className="small" style={{ maxWidth: '90ch' }}>
        The OECD's composite leading indicator rolls early-moving data, such as business confidence, orders, building
        permits and share prices, into one index per economy that sits at 100 when the economy grows at its long-run
        trend. Above 100 and rising is <b>expansion</b>; below 100 and rising, <b>recovery</b>; above 100 and falling,
        <b> slowdown</b>; below 100 and falling, <b>contraction</b>. It holds a country's fund in expansion or recovery,
        and the US phase picks the US sectors. The figures are those the OECD had published at the time, before later revisions.
      </p>
      <div className="scroll">
        <table className="reads-table">
          <thead><tr><th>Economy</th><th>Indicator</th><th>Phase and weight</th></tr></thead>
          <tbody>
            {m.countries.map(c => (
              <tr key={c.iso}>
                <td><b>{ECONOMIES[c.iso] ?? c.iso}</b><div className="mute small">{c.fund}</div></td>
                <td>{c.value.toFixed(2)}<div className="mute small">{signed(c.value - c.prev)} in {month(c.month)}</div></td>
                <td><span style={{ textTransform: 'capitalize' }}>{c.phase}</span>
                  <div className="mute small">{m.held[c.fund] ? `${Math.round(m.held[c.fund] * 100)}% held` : 'not held'}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small mute" style={{ marginTop: 8 }}>
        US phase to sectors: {CYCLE.map(([p, s], i) => <span key={p}>{i > 0 && ' · '}<b>{p}</b>: {s}</span>)}.
      </p>

      <h4 style={{ marginTop: 22 }}>2. Three warning lights: how much to keep in cash</h4>
      <p className="small" style={{ maxWidth: '90ch' }}>
        None on: fully invested. One on: half in cash. Two or three on: all in cash. Each is a published rule with its
        author's own threshold; none was tuned here.
      </p>
      <div className="lights">
        {LIGHTS.map(([prefix, title, what]) => {
          const r = m.rules.find(x => x.name.startsWith(prefix));
          if (!r) return null;
          const long = r.spells.filter(([a, b]) => b > a);
          const short = r.spells.length - long.length;
          return (
            <div key={prefix} className="light">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                <b>{title}</b>
                <span className={`tag ${r.on ? 'lit' : 'unlit'}`}>{r.on ? 'On' : 'Off'}</span>
              </div>
              <p className="small mute" style={{ margin: '6px 0' }}>{what}</p>
              <p className="small" style={{ margin: '6px 0' }}>
                <b className="num">{signed(r.value)}</b> at the end of {month(ym)}; on above {r.threshold.toFixed(2)}.
              </p>
              <p className="small mute" style={{ margin: 0 }}>
                On {long.map(span).join(', ')}{short ? `, and ${short} single month${short > 1 ? 's' : ''}` : ''}.
              </p>
            </div>
          );
        })}
      </div>

      <h4 style={{ marginTop: 22 }}>Examples</h4>
      <ul className="tight small" style={{ maxWidth: '90ch' }}>
        {crisis && (
          <li>
            <b>2008.</b> The lights came on one by one: financial stress in {month(firstIn('OFR', '2008-10') ?? crisis[0])},
            financial conditions in {month(firstIn('NFCI', '2008-10') ?? crisis[0])} and the Sahm rule
            in {month(firstIn('Sahm', '2008-10') ?? crisis[0])}. Two or more were on at every month-end
            from {month(crisis[0])} to {month(crisis[1])}, so it held cash from {month(next(crisis[0]))} to {month(next(crisis[1]))}:
            out for the crash, and out for the 2009 rebound as well.
          </li>
        )}
        {covid.length > 0 && (
          <li>
            <b>2020.</b> The lights are read once a month. They turned on at the end of March, after the fall, and kept it in
            cash in {covid.join(', ').replace(/, ([^,]*)$/, ' and $1')} 2020, while markets recovered.
          </li>
        )}
        <li>
          <b>Now.</b> {on === 0 ? 'No light' : `${on} light${on > 1 ? 's' : ''}`} {on === 1 ? 'is' : on ? 'are' : 'is'} on, so it is {equity} for {month(holding, LONG)}.
          {' '}{growing.length} of {m.countries.length} economies are in expansion or recovery
          {m.us_phase && <>, and the US {m.us_phase} picks {m.sectors.map(s => `${s.name} (${s.fund})`).join(', ')}</>}.
          {' '}The optimiser then sizes them{unheld.length > 0 && <>; {unheld.map(s => s.name).join(' and ')} got nothing this month</>}.
        </li>
      </ul>
    </div>
  );
}
