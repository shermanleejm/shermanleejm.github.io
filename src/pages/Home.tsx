import LineChart from '../components/LineChart';
import { CardDetail, CardRow, Catalogue, EMAIL, LINKEDIN, SetFile, Strategies, asset, picture, realShops, sgd, useData } from '../lib';

type Listings = { listings: { x: number | null; y: number | null; s: string }[] };
type SgMap = { w: number; h: number; areas: { d: string; n: string }[] };

function CardPic({ row, card }: { row: CardRow; card: CardDetail }) {
  const shops = realShops(card, row[4]).slice(0, 4);
  const top = Math.max(row[4], ...shops.map(o => o[1]));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '104px minmax(0,1fr)', gap: 14, padding: 14, height: '100%', alignItems: 'center' }}>
      <img src={picture(card.img)} alt={row[1]} style={{ borderRadius: 6, width: 104 }} onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
      <div className="rows minirows">
        <div className="small"><b>{row[1]}</b> <span className="mute">#{row[3]}</span></div>
        <div className="barrow"><span>Last 5 sold</span><div className="bar" style={{ width: `${(row[4] / top) * 100}%`, background: 'var(--s1)' }} /><span className="v">{sgd(row[4], false)}</span></div>
        {shops.map((o, i) => (
          <div key={o[0]} className={`barrow${i === 0 ? ' best' : ''}`}>
            <span>{o[0]}</span><div className="bar" style={{ width: `${(o[1] / top) * 100}%` }} /><span className="v">{sgd(o[1], false)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MapPic({ map, homes }: { map: SgMap; homes: Listings }) {
  return (
    <svg viewBox={`0 0 ${map.w} ${map.h}`} preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: '100%', padding: 10 }} role="img" aria-label="Map of Singapore with homes for sale">
      {map.areas.map(a => <path key={a.n} d={a.d} fill="var(--bg)" stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
      {homes.listings.map((h, i) => h.x != null && h.y != null && (
        <circle key={i} cx={h.x} cy={h.y} r={5} fill={h.s === 'HDB' ? 'var(--s1)' : 'var(--orange)'} />
      ))}
    </svg>
  );
}

const GIC = [
  'Quantitative trading infrastructure for portfolio allocation: Black-Litterman and GARCH models, with Cython and NLopt for fast approximations of MSCI Barra risk metrics.',
  'A production risk and liquidity platform that tracks projected commitments and net deployment.',
  'Full stack: React and TypeScript, Python, PostgreSQL, SQL Server and Oracle, Airflow pipelines, with Jenkins, Terraform, Playwright and Datadog.',
  'With quant researchers and portfolio managers, an AI tool that generates dashboards (ChatGPT and Tesseract OCR).',
];

const ACCREDIFY = [
  'Built Accredify Passport as a full-stack developer in Vue, TypeScript and Laravel.',
  'Applied machine learning with network graphs in Python to cluster clients for better product recommendations.',
  'Deployed and maintained the product on AWS (ECS, S3), with CI/CD through GitHub Actions.',
];

const count = (n: number | undefined) => (n == null ? '–' : n.toLocaleString('en-SG'));

export default function Home() {
  const catalogue = useData<Catalogue>('catalogue/index.json').data;
  const strategies = useData<Strategies>('strategies.json').data;
  const map = useData<SgMap>('map.json').data;
  const homes = useData<Listings>('listings.json').data;
  const featured = catalogue?.cards.find(c => c[0] === catalogue.featured);
  const set = useData<SetFile>(featured && catalogue ? `catalogue/sets/${catalogue.sets[featured[2]][3]}.json` : null).data;
  const main = strategies?.strategies.find(s => s.key === 'mix_inverse_vol');
  const helper = strategies?.helper;

  return (
    <main>
      <section className="band sky">
        <div className="in hero">
          <div>
            <h1>Software engineer in Singapore. I build pricing and research tools, then run them every day.</h1>
            <p className="lede">
              Three of them are below, working, on real data. Each began as my own problem: what a card is really worth at a show,
              whether a trading idea survives an honest test, and which homes a monthly budget can buy.
            </p>
            <div className="btns" style={{ marginTop: 20 }}>
              <a className="btn go" href={`mailto:${EMAIL}`}>Email me</a>
              <a className="btn" href={asset('Resume.pdf')} target="_blank" rel="noopener">Résumé</a>
              <a className="btn" href={LINKEDIN} target="_blank" rel="noopener">LinkedIn</a>
            </div>
          </div>
          <div className="figs">
            <div><b>{helper ? `${Math.round(helper.lines / 1000)}k` : '–'}</b><span>lines of Python in Helper, the platform behind all three</span></div>
            <div><b>{count(helper?.tests)}</b><span>automated tests</span></div>
            <div><b>{count(helper?.jobs)}</b><span>jobs on a schedule: scans, ledgers, alerts</span></div>
            <div><b>{count(helper?.writeups)}</b><span>trading ideas tested to a written verdict</span></div>
            <div><b>{count(catalogue?.counts.cards)}</b><span>cards priced, refreshed every week</span></div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="in cols3">
          <a className="panel proj" href="#/cards">
            <div className="pic">{featured && set?.[featured[0]] && <CardPic row={featured} card={set[featured[0]]} />}</div>
            <h3>Card comps for the show floor</h3>
            <p>Scan or type a Pokémon card and see what it last sold for and what the shops ask, landed in Singapore. A dealer's quote gets a verdict in a second.</p>
            <span className="open">Try the app</span>
          </a>
          <a className="panel proj" href="#/trading">
            <div className="pic">
              {main && <LineChart mini lines={[
                { name: main.name, color: 'var(--s1)', pts: main.pts.map(p => [p[0], p[1]]) },
                { name: 'VT', color: 'var(--s2)', pts: main.pts.filter(p => p[2] != null).map(p => [p[0], p[2]!]) },
              ]} />}
              {main && <div className="small" style={{ position: 'absolute', left: 12, top: 10, fontWeight: 600 }}>
                Main portfolio {main.pts[main.pts.length - 1][1].toFixed(1)}× <span className="mute">· world shares {(main.pts[main.pts.length - 1][2] ?? 0).toFixed(1)}×</span>
              </div>}
            </div>
            <h3>Trading research</h3>
            <p>ETF and macro, CME futures and crypto perp strategies on one test harness, each with its rules written before the result, and the fails published.</p>
            <span className="open">See the strategies</span>
          </a>
          <a className="panel proj" href="#/homes">
            <div className="pic">{map && homes && <MapPic map={map} homes={homes} />}</div>
            <h3>Singapore homes by monthly payment</h3>
            <p>857 homes for sale, 740 of them HDB flats, mapped by what each would cost a month at your rate, tenure and moving date.</p>
            <span className="open">Open the map</span>
          </a>
        </div>
      </section>

      <section className="band tint">
        <div className="in sect">
          <h2>How I work</h2>
          <p className="sub">The projects differ; the habits are the same in all of them.</p>
          <div className="cols3 how">
            <div className="panel">
              <h3>Rules before results</h3>
              <p>Every trading idea gets its rule, costs and pass marks written down and committed before the backtest runs. History is split into Train and Test, and repeated trials are corrected for. Most ideas fail, and the write-up says so.</p>
            </div>
            <div className="panel">
              <h3>Built to run unattended</h3>
              <p>Helper is one FastAPI and PostgreSQL service with {count(helper?.jobs)} scheduled jobs: price scans, paper-trading ledgers and Telegram alerts. One of them rebuilds this site's data every week.</p>
            </div>
            <div className="panel">
              <h3>Data from places without an API</h3>
              <p>Shop pages are read through a real browser, card photos by OCR with an image-matching fallback, government filings from their raw feeds. Every response is cached raw, so nothing is fetched twice.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="in cols2 sect">
          <div>
            <h2>Experience</h2>
            <div className="scroll" style={{ marginTop: 14 }}>
              <table>
                <tbody>
                  <tr>
                    <td style={{ width: '30%' }}><b>GIC</b><div className="mute small">2022 – present</div></td>
                    <td>Software Engineer
                      <ul className="tight">{GIC.map(line => <li key={line}>{line}</li>)}</ul>
                    </td>
                  </tr>
                  <tr>
                    <td><b>Accredify</b><div className="mute small">2021 – 2022</div></td>
                    <td>Software Engineer
                      <ul className="tight">{ACCREDIFY.map(line => <li key={line}>{line}</li>)}</ul>
                    </td>
                  </tr>
                  <tr>
                    <td><b>Earlier</b><div className="mute small">2021</div></td>
                    <td>Summer analyst in equities technology at Bank of America; front-end intern at Bambu.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h2>Education and stack</h2>
            <div className="scroll" style={{ marginTop: 14 }}>
              <table>
                <tbody>
                  <tr><td style={{ width: '30%' }}><b>Singapore Management University</b><div className="mute small">2018 – 2022</div></td>
                    <td>BSc Information Systems<div className="mute small">Majors in Software Development and Business Analytics</div></td></tr>
                  <tr><td><b>Python</b></td><td>pandas, NumPy, FastAPI, LangChain, Jinja templating</td></tr>
                  <tr><td><b>Front end</b></td><td>React and TypeScript (Ant Design, Highcharts, Handsontable, TanStack Query, Jotai, Redux), htmx, DaisyUI</td></tr>
                  <tr><td><b>Data</b></td><td>PostgreSQL, SQL Server, Oracle; Airflow pipelines; AWS S3, EKS, Fargate, Iceberg</td></tr>
                  <tr><td><b>Operations</b></td><td>Jenkins CI/CD, Terraform, Linux, Datadog; Playwright for end-to-end tests and workflow automation</td></tr>
                  <tr><td><b>Quant</b></td><td>GARCH, Black-Litterman, Cython, NLopt</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="band night">
        <div className="in split">
          <div>
            <h2>Have a role where tools like these matter?</h2>
            <p className="lede" style={{ marginTop: 10 }}>I'm happiest where engineering meets markets and data. Email is the fastest way to reach me.</p>
          </div>
          <div className="btns" style={{ justifyContent: 'flex-end' }}>
            <a className="btn go" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a className="btn" href={LINKEDIN} target="_blank" rel="noopener">LinkedIn</a>
          </div>
        </div>
      </section>
    </main>
  );
}
