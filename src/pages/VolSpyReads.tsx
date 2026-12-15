import LineChart from '../components/LineChart';
import { VolSpyReading } from '../lib';

/** How Vol-managed SPY works and what it reads, with every month's reading, all from Helper's export. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (ym: string, names = MONTHS) => `${names[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const next = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const vol = (v: number) => `${(v * 100).toFixed(1)}%`;
const share = (v: number) => `${Math.round(v * 100)}%`;
const times = (v: number) => `${v.toFixed(2)}×`;

export default function VolSpyReads({ v }: { v: VolSpyReading }) {
  const ym = v.month_end.slice(0, 7);
  const capped = (e: number) => e >= v.cap - 1e-6;
  const atCap = v.months.filter(m => capped(m[1])).length / v.months.length;
  const mean = v.months.reduce((a, m) => a + m[1], 0) / v.months.length;
  const lowest = (from: string, to: string) =>
    v.months.filter(m => m[0] >= from && m[0] <= to).sort((a, b) => a[1] - b[1])[0];
  const crash = lowest('2008-01', '2009-12');
  const covid = lowest('2020-01', '2020-12');
  const calm2018 = v.months.find(m => m[0] === '2018-01');
  const jan2020 = v.months.find(m => m[0] === '2020-01');
  const ratio = v.longrun_vol / v.realised_vol;

  // The signal at each month-end it was read; the exposure in the month it was held.
  const end = (m: string) => `${m}-28`;
  const signal = [
    { name: 'Last month', color: 'var(--s1)', pts: v.months.map(m => [end(m[0]), +(m[2] * 100).toFixed(1)] as [string, number]) },
    { name: 'Long-run', color: 'var(--s2)', pts: v.months.map(m => [end(m[0]), +(m[3] * 100).toFixed(1)] as [string, number]) },
  ];
  const held = [
    { name: 'In SPY', color: 'var(--s1)', pts: v.months.map(m => [`${next(m[0])}-01`, m[1]] as [string, number]) },
    { name: 'SPY held (1×)', color: 'var(--s2)', pts: v.months.map(m => [`${next(m[0])}-01`, 1] as [string, number]) },
  ];

  return (
    <div className="fields reads">
      <h3>How Vol-managed SPY works</h3>
      <p className="mute" style={{ maxWidth: '90ch', margin: '6px 0 14px' }}>
        A published rule from Alan Moreira and Tyler Muir, <i>Volatility-Managed Portfolios</i> (Journal of Finance, 2017).
        Wild months in the stock market tend to be followed by more wild months, but not by higher returns. So the
        strategy holds less of the S&amp;P 500 after a volatile month and more after a calm one: it cuts risk when risk is
        poorly paid and takes more when it is cheap. One signal, read once a month; nothing was tuned here.
      </p>

      <h4>1. The signal: how much SPY moved last month</h4>
      <p className="small" style={{ maxWidth: '90ch' }}>
        At each month-end it squares each day's SPY return in the month and adds them up: the month's <b>realised
        variance</b>. Times twelve gives a yearly figure; its square root is the <b>realised volatility</b> shown below.
        It is compared with the <b>long-run</b> level: the average variance of every month before, back to 1993, so each
        reading uses only what was known at the time.
      </p>

      <h4>2. The rule: exposure = long-run variance ÷ last month's variance</h4>
      <p className="small" style={{ maxWidth: '90ch' }}>
        Variance is volatility squared, so a month twice as volatile as usual leaves a quarter of the money in SPY, and a
        month half as volatile would call for four times as much. That is capped at {v.cap}×: above 1× the extra is
        borrowed. The rest sits in Treasury bills. It trades once a month, at the last close, back to the new exposure;
        between month-ends nothing is touched. The backtest charges 10 bp per dollar of SPY traded, and the T-bill rate
        on money borrowed.
      </p>

      <div className="lights" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(12em,1fr))' }}>
        <div className="light">
          <b>{month(ym, LONG)}</b>
          <p className="small" style={{ margin: '6px 0 0' }}>SPY's realised volatility <b className="num">{vol(v.realised_vol)}</b></p>
          <p className="small mute" style={{ margin: 0 }}>long-run {vol(v.longrun_vol)}</p>
        </div>
        <div className="light">
          <b>The sum</b>
          <p className="small" style={{ margin: '6px 0 0' }}>({vol(v.longrun_vol)} ÷ {vol(v.realised_vol)})² = <b className="num">{(ratio * ratio).toFixed(2)}</b></p>
          <p className="small mute" style={{ margin: 0 }}>{ratio * ratio > v.cap ? `over the cap, so ${v.cap}×` : 'under the cap'}</p>
        </div>
        <div className="light">
          <b>Held in {month(next(ym), LONG)}</b>
          <p className="small" style={{ margin: '6px 0 0' }}><b className="num">{share(v.exposure)}</b> in SPY</p>
          <p className="small mute" style={{ margin: 0 }}>{v.exposure > 1 ? `${share(v.exposure - 1)} of it borrowed` : `${share(1 - v.exposure)} in T-bills`}</p>
        </div>
      </div>

      <div className="vol-charts">
        <div>
          <h4>SPY's realised volatility each month</h4>
          <div className="key">
            <span><i style={{ background: 'var(--s1)' }} />Last month</span>
            <span><i style={{ background: 'var(--s2)' }} />Long-run</span>
          </div>
          <LineChart lines={signal} unit="%" when={iso => month(iso)} fmt={x => `${x.toFixed(1)}%`} label="yearly volatility" />
        </div>
        <div>
          <h4>The share it held in SPY</h4>
          <div className="key">
            <span><i style={{ background: 'var(--s1)' }} />In SPY</span>
            <span><i style={{ background: 'var(--s2)' }} />SPY held (1×)</span>
          </div>
          <LineChart lines={held} when={iso => month(iso)} label="share of the money in SPY" />
        </div>
      </div>

      <h4 style={{ marginTop: 22 }}>Examples</h4>
      <ul className="tight small" style={{ maxWidth: '90ch' }}>
        <li>
          <b>Most months are calm.</b> In {share(atCap)} of months since {month(v.months[0][0])} it held the {v.cap}× cap;
          on average it held {times(mean)}.
        </li>
        {crash && (
          <li>
            <b>2008.</b> SPY's volatility reached {vol(crash[2])} in {month(crash[0], LONG)}, against a long-run {vol(crash[3])},
            so it held {share(crash[1])} in {month(next(crash[0]), LONG)} and stayed mostly in T-bills until the
            swings calmed in 2009.
          </li>
        )}
        {covid && (
          <li>
            <b>2020.</b> It reads once a month. A calm January had it at {times(jan2020?.[1] ?? v.cap)} going into February's
            fall. March's volatility of {vol(covid[2])} then put it at {share(covid[1])} for {month(next(covid[0]), LONG)},
            the month the market bounced back, and it was back at the cap by summer.
          </li>
        )}
        {calm2018 && (
          <li>
            <b>February 2018.</b> January 2018 was calm ({vol(calm2018[2])}), so it went into February at {times(calm2018[1])} and
            took that month's sudden fall at that size. A shock out of a quiet month is this rule's weak spot.
          </li>
        )}
        <li>
          <b>Slow bear markets.</b> A long, orderly fall such as 2000–02 barely moves the signal, so it stays largely
          invested on the way down. Its worst fall came then, not in 2008.
        </li>
      </ul>
    </div>
  );
}
