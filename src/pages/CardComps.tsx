import { useMemo, useRef, useState } from 'react';
import { CardDetail, CardRow, Catalogue, SetFile, SetRow, TOO_CHEAP, day, picture, realShops, sgd, signed, useData } from '../lib';
import { Match, match, readText } from '../scan';

type Mode = 'buy' | 'sell';
type Scan = { state: 'idle' } | { state: 'reading'; stage: string; share: number } | { state: 'done'; found: Match; text: string } | { state: 'failed'; why: string; text: string };

const EXAMPLES = ['Charizard', 'Umbreon', 'SV2A 200', 'Gengar 30th', 'Pikachu promo'];
const SHOWN = 60;

const LANDED = [
  ['Cardian', 'Singapore', 'S$1.99 postage, free from S$80'],
  ['KyoCards', 'Singapore', 'Shelf price and local postage; no import GST'],
  ['Carousell', 'Singapore', 'Asking price; meet-up or local post'],
  ['SNKRDUNK', 'Japan', '3.5% fee, S$9 postage, then 9% GST'],
  ['Tsuruokaya', 'Japan', 'S$9 postage, then 9% GST'],
  ['Fandom', 'Japan', 'S$8 postage, then 9% GST'],
  ['CardRush', 'Japan', 'Forwarding and postage, then 9% GST'],
];

const plain = (n: string) => n.replace(/^0+(?=\d)/, '').toLowerCase();

/** What a quoted price means against what the card sells for and the cheapest copy on sale now. */
function verdict(mode: Mode, quote: number, sells: number, cheapest: number | null) {
  const vsSold = quote / sells - 1;
  const vsShop = cheapest ? quote / cheapest - 1 : null;
  if (mode === 'buy') {
    if (vsSold <= -0.1 && (vsShop == null || vsShop <= 0)) return { word: 'Good buy', tone: 'good', vsSold, vsShop };
    if (vsSold <= 0.1 && (vsShop == null || vsShop <= 0.05)) return { word: 'Fair', tone: '', vsSold, vsShop };
    return { word: vsShop != null && vsShop > 0.05 ? 'Cheaper elsewhere' : 'Over the market', tone: 'bad', vsSold, vsShop };
  }
  if (vsSold >= 0) return { word: 'Take it', tone: 'good', vsSold, vsShop };
  if (vsSold >= -0.15) return { word: 'Fair offer', tone: '', vsSold, vsShop };
  return { word: 'Low offer', tone: 'bad', vsSold, vsShop };
}

function Picture({ url, name }: { url: string; name: string }) {
  const [step, setStep] = useState(0);            // the small picture, then the full one, then none
  if (!url || step > 1) return <div className="noimg">No picture</div>;
  return <img src={picture(url, step === 0 ? 240 : 1600)} alt={name} onError={() => setStep(step + 1)} style={{ borderRadius: 8, width: '100%' }} />;
}

function Detail({ row, set, grades, mode, generated }: { row: CardRow; set: SetRow; grades: string[]; mode: Mode; generated: string }) {
  const { data, error } = useData<SetFile>(`catalogue/sets/${set[3]}.json`);
  const [quote, setQuote] = useState('');
  const card: CardDetail | undefined = data?.[row[0]];
  const sells = row[4];
  const shops = card ? realShops(card, sells) : [];
  const best = shops[0], local = shops.find(o => o[2] === 1);
  const top = Math.max(sells, ...shops.map(o => o[1]), 1);
  const q = parseFloat(quote);
  const v = q > 0 && sells > 0 ? verdict(mode, q, sells, best ? best[1] : null) : null;
  const fromSales = !!card && card.s.length > 0;

  return (
    <div className="panel" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'clamp(84px,26vw,150px) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        {card ? <Picture key={row[0]} url={card.img} name={row[1]} /> : <div className="noimg">{error ? '' : 'Loading…'}</div>}
        <div style={{ display: 'grid', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: 'clamp(22px,2.6vw,30px)' }}>{row[1]}</h2>
            <div className="mute small">{[row[3] && `#${row[3]}`, set[0], set[2], set[1], 'raw'].filter(Boolean).join(' · ')}</div>
          </div>
          {error && <p className="bad">{error}</p>}
          {card && !sells && <p>No price is recorded for this card yet.</p>}
          {card && sells > 0 && (mode === 'buy' ? (
            <p>
              {fromSales ? 'Sells for about' : 'Listed by PriceCharting at'} <b className="num">{sgd(sells)}</b>.{' '}
              {best ? <>Cheapest copy now is <b className="num">{sgd(best[1])}</b> at {best[0]}{best[2] ? ', in Singapore' : ', landed'}:{' '}
                <b className={best[1] <= sells ? 'good' : 'bad'}>{signed(best[1] / sells - 1)}</b> against that.</> : 'None of the shops read has it in stock.'}
            </p>
          ) : (
            <p>
              Buyers have been paying about <b className="num">{sgd(sells)}</b>.{' '}
              {local ? <>The cheapest copy a walk-up buyer can find in Singapore is <b className="num">{sgd(local[1])}</b> at {local[0]}, so a table price
                {local[1] < sells ? <> near <b className="num">{sgd(local[1])}</b> moves it today and up to <b className="num">{sgd(sells)}</b> is still fair.</>
                  : <> up to <b className="num">{sgd(sells)}</b> undercuts every local shop.</>}</> : 'No Singapore shop read has one, so yours may be the only copy in the room.'}
            </p>
          ))}
          {sells > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px', alignItems: 'center' }}>
              <label htmlFor="quote" className="small" style={{ fontWeight: 600 }}>{mode === 'buy' ? "Dealer's price" : 'Offer you got'}</label>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>S$
                <input id="quote" inputMode="decimal" value={quote} onChange={e => setQuote(e.target.value.replace(/[^\d.]/g, ''))}
                       placeholder={Math.max(1, Math.round(sells * 0.9)).toString()} className="field" style={{ width: '6.5em' }} />
              </span>
              {v && (
                <span role="status">
                  <b className={v.tone} style={{ fontSize: 18 }}>{v.word}</b>{' '}
                  <span className="small mute">{signed(v.vsSold)} vs sold{v.vsShop != null && <>, {signed(v.vsShop)} vs cheapest shop</>}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {card && (
        <div className="cols2" style={{ gap: 24 }}>
          <div>
            <h3>{fromSales ? <>Last {card.s.length} sold <span className="mute small" style={{ fontWeight: 400 }}>· average {sgd(sells)}</span></> : 'No recent raw sales'}</h3>
            {fromSales && (
              <table style={{ marginTop: 8 }}>
                <tbody>
                  {card.s.map((s, i) => (
                    <tr key={i}>
                      <td className="num mute" style={{ width: '4.2em' }}>{day(s[0], false)}</td>
                      <td className="small" style={{ overflowWrap: 'anywhere' }}>{s[2]}</td>
                      <td className="r"><b>{sgd(s[1])}</b><div className="mute" style={{ fontSize: 12 }}>{s[3] === 't' ? 'TCGplayer' : 'eBay'}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mute small" style={{ marginTop: 6 }}>
              Raw copies, as PriceCharting recorded the sales, in US$ turned into S$. Slabs, lots, other languages and a sale far under the rest are left out.
            </p>
            <h3 style={{ marginTop: 16 }}>Price by grade</h3>
            <div className="grades">
              {grades.map((g, i) => <div key={g}><span className="mute small">{g === 'Ungraded' ? 'Raw' : g}</span><b className="num">{card.p[i] ? sgd(card.p[i]!, false) : '–'}</b></div>)}
            </div>
          </div>
          <div>
            <h3>Shops now <span className="mute small" style={{ fontWeight: 400 }}>· landed in Singapore</span></h3>
            {shops.length ? (
              <div className="rows" style={{ marginTop: 12 }}>
                {sells > 0 && <div className="barrow"><span className="mute">{fromSales ? 'Sold average' : 'Listed price'}</span><div className="bar" style={{ width: `${(sells / top) * 100}%`, background: 'var(--s1)' }} /><span className="v">{sgd(sells)}</span></div>}
                {shops.map((o, i) => (
                  <div key={o[0]} className={`barrow${i === 0 ? ' best' : ''}`}>
                    <span>{o[0]}{o[2] === 1 && <span className="sg">SG</span>}{o[3] && <div className="mute" style={{ fontSize: 12 }}>{o[3]}</div>}</span>
                    <div className="bar" style={{ width: `${(o[1] / top) * 100}%` }} />
                    <span className="v">{sgd(o[1])}</span>
                  </div>
                ))}
              </div>
            ) : <p className="mute" style={{ marginTop: 8 }}>None of the shops read has a raw copy in stock.</p>}
            {card.o.length > shops.length && (
              <p className="mute small" style={{ marginTop: 8 }}>
                Left out: {card.o.filter(o => o[1] < TOO_CHEAP * sells).map(o => `${o[0]} at ${sgd(o[1])}`).join(', ')}.
                An ask under {TOO_CHEAP * 100}% of what the card sells for is a placeholder price or a different card.
              </p>
            )}
            {card.g.length > 0 && (
              <>
                <h3 style={{ marginTop: 16 }}>Slabs on sale</h3>
                <table style={{ marginTop: 6 }}>
                  <tbody>{card.g.map((g, i) => <tr key={i}><td>{g[1]}</td><td className="mute">{g[0]}</td><td className="r"><b>{sgd(g[2])}</b></td></tr>)}</tbody>
                </table>
              </>
            )}
            <p className="mute small" style={{ marginTop: 8 }}>Each shop price includes its postage and fees, and 9% GST on imports. Prices as of {day(generated)}.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CardComps() {
  const { data, error } = useData<Catalogue>('catalogue/index.json');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('buy');
  const [picked, setPicked] = useState<number | null>(null);
  const [scan, setScan] = useState<Scan>({ state: 'idle' });
  const camera = useRef<HTMLInputElement>(null);

  // What a search looks through, per card: its name, set, set code and language.
  const hay = useMemo(() => (data?.cards ?? []).map(c => {
    const s = data!.sets[c[2]];
    return ` ${c[1]} ${s[0]} ${s[2]} ${s[1]} `.toLowerCase();
  }), [data]);

  const found = useMemo(() => {
    if (!data) return { cards: [] as CardRow[], total: 0 };
    if (scan.state === 'done') return { cards: scan.found.cards, total: scan.found.cards.length };
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits: CardRow[] = [];
    data.cards.forEach((c, i) => {
      // A number is the card's own number, or a number in its name or set ("151"); a word can be anywhere.
      if (words.every(w => (/^#?\d+$/.test(w) && plain(c[3]) === plain(w.replace('#', ''))) || hay[i].includes(w))) hits.push(c);
    });
    hits.sort((a, b) => b[5] - a[5] || b[4] - a[4]);
    return { cards: hits.slice(0, SHOWN), total: hits.length };
  }, [data, hay, q, scan]);
  const row = found.cards.find(c => c[0] === picked) ?? found.cards[0];

  async function onPhoto(file: File | undefined) {
    if (!file || !data) return;
    setPicked(null);
    setScan({ state: 'reading', stage: 'Loading the reader', share: 0 });
    try {
      const text = await readText(file, (stage, share) => setScan({ state: 'reading', stage, share }));
      const result = match(text, data);
      setScan(result.cards.length ? { state: 'done', found: result, text }
        : { state: 'failed', text, why: result.numbers.length ? `Read ${result.numbers.join(', ')}, but no card in the catalogue has that number.` : 'No card number or name could be read. Fill the frame with the card, in good light, and try again.' });
    } catch {
      setScan({ state: 'failed', text: '', why: 'The reader could not start in this browser. Typing the name still works.' });
    }
    if (camera.current) camera.current.value = '';
  }

  return (
    <main>
      <section className="band sky" style={{ paddingBottom: 'clamp(16px,2vw,28px)' }}>
        <div className="in split">
          <div>
            <a className="back" href="#/">← All projects</a>
            <h1>Card comps for the show floor</h1>
          </div>
          <p className="lede" style={{ margin: 0 }}>
            At a card show a price is quoted and you have seconds. Scan or type a card and get what it last sold for and what the shops ask, as it would cost in Singapore.
          </p>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 20 }}>
        <div className="in">
          <div className="tools">
            <input id="card-search" type="search" value={q} autoComplete="off" className="field big"
                   onChange={e => { setQ(e.target.value); setPicked(null); setScan({ state: 'idle' }); }}
                   placeholder="Name, or set code and number: Umbreon · SV2A 200" aria-label="Search cards" />
            <label className="btn go" style={{ cursor: data ? 'pointer' : 'wait' }}>
              Scan a card
              <input ref={camera} id="card-photo" type="file" accept="image/*" capture="environment" hidden disabled={!data || scan.state === 'reading'}
                     onChange={e => onPhoto(e.target.files?.[0])} />
            </label>
            <div className="seg" role="group" aria-label="I am">
              <button type="button" aria-pressed={mode === 'buy'} onClick={() => setMode('buy')}>I'm buying</button>
              <button type="button" aria-pressed={mode === 'sell'} onClick={() => setMode('sell')}>I'm selling</button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 18px', alignItems: 'center', minHeight: 32 }} className="small" role="status">
            {scan.state === 'reading' && (
              <>
                <span style={{ fontWeight: 600 }}>{scan.stage}…</span>
                <span className="meter"><i style={{ width: `${Math.round(scan.share * 100)}%` }} /></span>
                <span className="mute">in your browser; the photo is not uploaded</span>
              </>
            )}
            {scan.state === 'done' && (
              <>
                <span style={{ fontWeight: 600 }}>
                  Scan read {[...scan.found.numbers.map(n => `#${n}`), ...scan.found.codes].join(' · ') || 'the name'}: {scan.found.cards.length} possible card{scan.found.cards.length === 1 ? '' : 's'}, likeliest first.
                </span>
                <button type="button" className="chip" onClick={() => setScan({ state: 'idle' })}>Back to search</button>
              </>
            )}
            {scan.state === 'failed' && <span className="bad" style={{ fontWeight: 600 }}>{scan.why}</span>}
            {scan.state === 'idle' && (
              <>
                <span className="mute">Try</span>
                {EXAMPLES.map(x => <button key={x} type="button" className="chip" onClick={() => { setQ(x); setPicked(null); }}>{x}</button>)}
                {data && <span className="mute">{found.total.toLocaleString('en-SG')} of {data.counts.cards.toLocaleString('en-SG')} cards{found.total > SHOWN ? `, first ${SHOWN} shown` : ''}</span>}
              </>
            )}
          </div>

          {(scan.state === 'done' || scan.state === 'failed') && scan.text.trim() && (
            <details className="readout">
              <summary>What the reader saw</summary>
              <pre>{scan.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' / ')}</pre>
            </details>
          )}
          {error && <p className="bad">{error}</p>}
          {!data && !error && <p className="mute">Loading the catalogue…</p>}
          {data && (
            <div className="comps">
              <div className="picklist" role="listbox" aria-label="Matching cards">
                {found.cards.map(c => (
                  <button key={c[0]} type="button" role="option" aria-selected={c === row} onClick={() => setPicked(c[0])} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                    <span><b>{c[1]}</b><span className="mute small" style={{ display: 'block' }}>
                      {[c[3] && `#${c[3]}`, data.sets[c[2]][0], data.sets[c[2]][1] === 'English' ? '' : data.sets[c[2]][1]].filter(Boolean).join(' · ')}</span></span>
                    <span className="num small" style={{ fontWeight: 600, textAlign: 'right' }}>{c[4] ? sgd(c[4], false) : '–'}
                      {c[5] > 0 && <span className="mute" style={{ display: 'block', fontWeight: 400 }}>{c[5]} shop{c[5] === 1 ? '' : 's'}</span>}</span>
                  </button>
                ))}
                {!found.cards.length && <p className="mute" style={{ padding: 12 }}>No card matches. Try fewer words, or the card's number.</p>}
              </div>
              {row && <Detail key={row[0]} row={row} set={data.sets[row[2]]} grades={data.grades} mode={mode} generated={data.generated} />}
            </div>
          )}
        </div>
      </section>

      <section className="band tint">
        <div className="in sect">
          <h2>From a photo to a price</h2>
          <p className="sub">The scan button runs a small version of this in your browser: Tesseract, compiled to WebAssembly, reads the card and nothing leaves your phone. The app I use at shows runs the full version on a GPU.</p>
          <ol className="steps">
            <li><b>Read the text.</b> OCR finds the collector number and set code at the foot of the card, and the name at the top.</li>
            <li><b>Match the catalogue.</b> The number narrows {data ? data.counts.cards.toLocaleString('en-SG') : 'thousands of'} cards to a handful; set code and name pick among them.</li>
            <li><b>Look, if unsure.</b> In the full app, when glare or a sleeve hides the number, an image model compares the photo with the pictures of the printings still possible.</li>
            <li><b>Read the slab.</b> In the full app, a graded card's label names the card and grade, and the price is that grade's.</li>
            <li><b>Price it.</b> Last sales and every shop's landed ask come back together, as on this page.</li>
          </ol>
        </div>
      </section>

      <section className="band">
        <div className="in cols2 sect">
          <div>
            <h2>Why the prices are Singapore prices</h2>
            <p className="sub" style={{ marginBottom: 12 }}>A US$ market price is not what a card costs here. Every shop's ask is turned into what arrives at a Singapore address.</p>
            <div className="scroll">
              <table>
                <thead><tr><th>Shop</th><th>Ships from</th><th>Added to the shelf price</th></tr></thead>
                <tbody>{LANDED.map(r => <tr key={r[0]}><td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
          <div>
            <h2>What it takes to trust a comp</h2>
            <ul className="tight" style={{ fontSize: 16, display: 'grid', gap: 8, marginTop: 14 }}>
              <li><b style={{ color: 'var(--ink)' }}>The same card, exactly.</b> A shop listing counts only if its language, Pokémon and collector number match, and its set; other printings of the same art are kept apart.</li>
              <li><b style={{ color: 'var(--ink)' }}>Sales, not asks.</b> The reference is the average of the last five completed raw sales.</li>
              <li><b style={{ color: 'var(--ink)' }}>Junk out.</b> Slabs, lots, fakes and a sale far under the rest are dropped before the average.</li>
              <li><b style={{ color: 'var(--ink)' }}>Any condition, labelled.</b> The cheapest copy wins even when played, and its condition is shown beside the price.</li>
              <li><b style={{ color: 'var(--ink)' }}>Kept fresh.</b> {data
                ? <>This catalogue holds {data.counts.cards.toLocaleString('en-SG')} cards, {data.counts.with_sales.toLocaleString('en-SG')} with recent sales and {data.counts.with_shops.toLocaleString('en-SG')} with a shop price, rebuilt every week; this copy is from {day(data.generated)}.</>
                : 'The catalogue is rebuilt every week.'}</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
