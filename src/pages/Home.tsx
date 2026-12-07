import LineChart from '../components/LineChart';
import { Card, Cards, EMAIL, GITHUB, LINKEDIN, Strategies, asset, realOffers, sgd, useData } from '../lib';

type Listings = { listings: { x: number | null; y: number | null; s: string }[] };
type SgMap = { w: number; h: number; areas: { d: string; n: string }[] };

function CardPic({ card }: { card: Card }) {
  const offers = realOffers(card).slice(0, 4);
  const top = Math.max(card.avg, ...offers.map(o => o.p));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '104px minmax(0,1fr)', gap: 14, padding: 14, height: '100%', alignItems: 'center' }}>
      <img src={asset(`img/cards/${card.img}`)} alt={card.n} style={{ borderRadius: 6, width: 104 }} />
      <div className="rows minirows">
        <div className="small"><b>{card.n}</b> <span className="mute">{card.code}</span></div>
        <div className="barrow"><span>Last 5 sold</span><div className="bar" style={{ width: `${(card.avg / top) * 100}%`, background: 'var(--s1)' }} /><span className="v">{sgd(card.avg, false)}</span></div>
        {offers.map((o, i) => (
          <div key={o.s} className={`barrow${i === 0 ? ' best' : ''}`}>
            <span>{o.s}</span><div className="bar" style={{ width: `${(o.p / top) * 100}%` }} /><span className="v">{sgd(o.p, false)}</span>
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

const ROLES = [
  ['GIC', 'Analyst, GIC Professionals Programme', 'From Aug 2022', ''],
  ['Accredify', 'Software Engineer', 'Sep 2021 – Jul 2022', 'Full-stack on Accredify Passport in Vue, TypeScript and Laravel; machine learning on transcripts in Python; AWS ECS and S3 with GitHub Actions.'],
  ['Bank of America', 'Summer Analyst, Equities Technology', 'Jun – Aug 2021', 'Order-workflow fixes and features in C#, with Jenkins, SpecFlow and Ansible Tower.'],
  ['Bambu', 'Front-end Web Developer', 'Feb – May 2021', 'Robo-advisor interface in React and TypeScript; automated tests with Selenium and React Testing Library.'],
];

export default function Home() {
  const cards = useData<Cards>('cards.json').data;
  const strategies = useData<Strategies>('strategies.json').data;
  const map = useData<SgMap>('map.json').data;
  const homes = useData<Listings>('listings.json').data;
  const card = cards?.cards.find(c => c.code === 'SV2A 200') ?? cards?.cards.find(c => c.offers.length >= 5);
  const main = strategies?.strategies.find(s => s.key === 'mix_inverse_vol');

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
            <a className="btn" href={GITHUB} target="_blank" rel="noopener">GitHub</a>
          </div>
          </div>
          <div className="figs">
            <div><b>153k</b><span>lines of Python in Helper, the platform behind all three</span></div>
            <div><b>1,704</b><span>automated tests</span></div>
            <div><b>47</b><span>jobs on a schedule: scans, ledgers, alerts</span></div>
            <div><b>31</b><span>trading ideas tested to a written verdict</span></div>
            <div><b>949</b><span>commits since June 2026</span></div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="in cols3">
          <a className="panel proj" href="#/cards">
            <div className="pic">{card && <CardPic card={card} />}</div>
            <h3>Card comps for the show floor</h3>
            <p>Scan or type a Pokémon card and see what it last sold for and what every shop asks, landed in Singapore. A dealer's quote gets a verdict in a second.</p>
            <span className="open">Try the app</span>
          </a>
          <a className="panel proj" href="#/trading">
            <div className="pic">
              {main && <LineChart mini lines={[
                { name: main.name, color: 'var(--s1)', pts: main.pts.map(p => [p[0], p[1]]) },
                { name: 'VT', color: 'var(--s2)', pts: main.pts.map(p => [p[0], p[2]]) },
              ]} />}
              {main && <div className="small" style={{ position: 'absolute', left: 12, top: 10, fontWeight: 600 }}>
                Main portfolio {main.pts[main.pts.length - 1][1].toFixed(1)}× <span className="mute">· world shares {main.pts[main.pts.length - 1][2].toFixed(1)}×</span>
              </div>}
            </div>
            <h3>Trading research and bot</h3>
            <p>Macro rotation, ETF, CME futures and crypto perp strategies on one test harness, each with its rules written before the result, and the fails published.</p>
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
              <p>Helper is one FastAPI and PostgreSQL service with 47 scheduled jobs: price scans, paper-trading ledgers and Telegram alerts. When something breaks, a bot holds its orders and retries; it never guesses.</p>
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
                  {ROLES.map(([firm, role, when, what]) => (
                    <tr key={firm}>
                      <td style={{ width: '38%' }}><b>{firm}</b><div className="mute small">{when}</div></td>
                      <td>{role}{what && <div className="mute small">{what}</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h2>Education and stack</h2>
            <div className="scroll" style={{ marginTop: 14 }}>
              <table>
                <tbody>
                  <tr><td style={{ width: '38%' }}><b>Singapore Management University</b><div className="mute small">2018 – 2022</div></td>
                    <td>BSc Information Systems<div className="mute small">Double major in Software Development and Business Analytics</div></td></tr>
                  <tr><td><b>AWS</b><div className="mute small">Nov 2020</div></td><td>Certified Solutions Architect, Associate</td></tr>
                  <tr><td><b>Daily</b></td><td>Python, FastAPI, PostgreSQL, TypeScript, React, htmx, browser automation, pandas</td></tr>
                  <tr><td><b>Also shipped in</b></td><td>Vue, Laravel, C#, Go, Java, AWS, Docker, Terraform</td></tr>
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
