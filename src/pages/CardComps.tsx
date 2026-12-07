import { useMemo, useState } from 'react';
import { Card, Cards, TOO_CHEAP, asset, day, realOffers, sgd, signed, useData } from '../lib';

type Mode = 'buy' | 'sell';
const EXAMPLES = ['Charizard', 'Venusaur', 'Umbreon', 'SV2A 172', 'Gastly'];

const LANDED = [
  ['Cardian', 'Singapore', 'S$1.99 postage, free from S$80'],
  ['KyoCards', 'Singapore', 'Shelf price; local, no import GST'],
  ['Carousell', 'Singapore', 'Asking price; meet-up or local post'],
  ['SNKRDUNK', 'Japan', '3.5% fee, S$9 postage, then 9% GST'],
  ['Tsuruokaya', 'Japan', 'S$9 postage, then 9% GST'],
  ['Fandom', 'Japan', 'S$8 postage, then 9% GST'],
  ['CardRush', 'Japan', 'Forwarding and postage, then 9% GST'],
  ['eBay', 'Worldwide', "The listing's own postage, then 9% GST"],
];

/** What a quoted price means against the last sales and the cheapest copy on sale now. */
function verdict(mode: Mode, quote: number, card: Card) {
  const vsSold = quote / card.avg - 1;
  const cheapest = realOffers(card)[0];
  const vsShop = cheapest ? quote / cheapest.p - 1 : null;
  if (mode === 'buy') {
    if (vsSold <= -0.1 && (vsShop == null || vsShop <= 0)) return { word: 'Good buy', tone: 'good', vsSold, vsShop };
    if (vsSold <= 0.1 && (vsShop == null || vsShop <= 0.05)) return { word: 'Fair', tone: '', vsSold, vsShop };
    return { word: vsShop != null && vsShop > 0.05 ? 'Cheaper elsewhere' : 'Over the market', tone: 'bad', vsSold, vsShop };
  }
  if (vsSold >= 0) return { word: 'Take it', tone: 'good', vsSold, vsShop };
  if (vsSold >= -0.15) return { word: 'Fair offer', tone: '', vsSold, vsShop };
  return { word: 'Low offer', tone: 'bad', vsSold, vsShop };
}

function Detail({ card, mode, snapshot }: { card: Card; mode: Mode; snapshot: string }) {
  const [quote, setQuote] = useState('');
  const offers = realOffers(card);
  const best = offers[0];
  const local = offers.find(o => o.l);
  const top = Math.max(card.avg, ...offers.map(o => o.p));
  const q = parseFloat(quote);
  const v = q > 0 ? verdict(mode, q, card) : null;

  return (
    <div className="panel" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'clamp(84px,26vw,150px) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        <img src={asset(`img/cards/${card.img}`)} alt={card.n} style={{ borderRadius: 8, width: '100%' }} />
        <div style={{ display: 'grid', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: 'clamp(22px,2.6vw,30px)' }}>{card.n}</h2>
            <div className="mute small">{[card.code, card.set, card.lang === 'JP' ? 'Japanese' : card.lang === 'EN' ? 'English' : 'Chinese', 'raw'].filter(Boolean).join(' · ')}</div>
          </div>
          {mode === 'buy' ? (
            <p>
              Sells for about <b className="num">{sgd(card.avg)}</b>.{' '}
              {best ? <>Cheapest copy now is <b className="num">{sgd(best.p)}</b> at {best.s}{best.l ? ', in Singapore' : ', landed'}:{' '}
                <b className={best.p <= card.avg ? 'good' : 'bad'}>{signed(best.p / card.avg - 1)}</b> against the last sales.</> : 'No shop has it in stock.'}
            </p>
          ) : (
            <p>
              Buyers have been paying about <b className="num">{sgd(card.avg)}</b>.{' '}
              {local ? <>The cheapest copy a walk-up buyer can find in Singapore is <b className="num">{sgd(local.p)}</b> at {local.s}, so a table price
                {local.p < card.avg ? <> near <b className="num">{sgd(local.p)}</b> moves it today and up to <b className="num">{sgd(card.avg)}</b> is still fair.</>
                  : <> up to <b className="num">{sgd(card.avg)}</b> undercuts every local shop.</>}</> : 'No Singapore shop has one, so yours is the only copy in the room.'}
            </p>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px', alignItems: 'center' }}>
            <label htmlFor="quote" className="small" style={{ fontWeight: 600 }}>{mode === 'buy' ? "Dealer's price" : 'Offer you got'}</label>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>S$
              <input id="quote" inputMode="decimal" value={quote} onChange={e => setQuote(e.target.value.replace(/[^\d.]/g, ''))}
                     placeholder={Math.round(card.avg * 0.9).toString()}
                     style={{ font: 'inherit', width: '6.5em', padding: '8px 10px', border: '1.5px solid var(--ink)', borderRadius: 8, background: 'var(--bg)', color: 'var(--ink)' }} />
            </span>
            {v && (
              <span role="status">
                <b className={v.tone} style={{ fontSize: 18 }}>{v.word}</b>{' '}
                <span className="small mute">{signed(v.vsSold)} vs sold{v.vsShop != null && <>, {signed(v.vsShop)} vs cheapest shop</>}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="cols2" style={{ gap: 24 }}>
        <div>
          <h3>Last {card.sales.length} sold <span className="mute small" style={{ fontWeight: 400 }}>· average {sgd(card.avg)}</span></h3>
          <table style={{ marginTop: 8 }}>
            <tbody>
              {card.sales.map((s, i) => (
                <tr key={i}>
                  <td className="num mute" style={{ width: '4.2em' }}>{day(s.d, false)}</td>
                  <td className="small" style={{ overflowWrap: 'anywhere' }}>{s.a && <span className="mute">Auction · </span>}{s.t}</td>
                  <td className="r"><b>{sgd(s.p)}</b>{s.post > 0 && <div className="mute" style={{ fontSize: 12 }}>incl. {sgd(s.post)} post</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mute small" style={{ marginTop: 6 }}>
            Raw copies sold on eBay{card.src === 'PriceCharting' ? ', as PriceCharting recorded them' : ''}, read {day(card.read)}. Slabs, lots, other languages and fakes are left out.
          </p>
        </div>
        <div>
          <h3>Shops now <span className="mute small" style={{ fontWeight: 400 }}>· landed in Singapore</span></h3>
          <div className="rows" style={{ marginTop: 12 }}>
            <div className="barrow"><span className="mute">Sold average</span><div className="bar" style={{ width: `${(card.avg / top) * 100}%`, background: 'var(--s1)' }} /><span className="v">{sgd(card.avg)}</span></div>
            {offers.map((o, i) => (
              <div key={o.s} className={`barrow${i === 0 ? ' best' : ''}`}>
                <span>{o.s}{o.l && <span className="sg">SG</span>}{o.c && <div className="mute" style={{ fontSize: 12 }}>{o.c}</div>}</span>
                <div className="bar" style={{ width: `${(o.p / top) * 100}%` }} />
                <span className="v">{sgd(o.p)}</span>
              </div>
            ))}
          </div>
          {card.offers.length > offers.length && (
            <p className="mute small" style={{ marginTop: 8 }}>
              Left out: {card.offers.filter(o => o.p < TOO_CHEAP * card.avg).map(o => `${o.s} at ${sgd(o.p)}`).join(', ')}.
              An ask under {TOO_CHEAP * 100}% of the sold average is a placeholder price or a different card.
            </p>
          )}
          <p className="mute small" style={{ marginTop: 6 }}>Each price includes that shop's postage and fees, and 9% GST on imports. Prices as of {day(snapshot)}.</p>
        </div>
      </div>
    </div>
  );
}

export default function CardComps() {
  const { data, error } = useData<Cards>('cards.json');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('buy');
  const [picked, setPicked] = useState<string | null>(null);

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    // Cards that four or more shops stock come first, dearest first, so the demo opens on a full comparison.
    const full = (c: Card) => (realOffers(c).length >= 4 ? 1 : 0);
    return (data?.cards ?? [])
      .filter(c => words.every(w => `${c.n} ${c.code} ${c.set} ${c.lang}`.toLowerCase().includes(w)))
      .sort((a, b) => full(b) - full(a) || b.avg - a.avg);
  }, [data, q]);
  const card = found.find(c => c.code + c.lang === picked) ?? found[0];

  return (
    <main>
      <section className="band sky" style={{ paddingBottom: 'clamp(16px,2vw,28px)' }}>
        <div className="in split">
          <div>
            <a className="back" href="#/">← All projects</a>
            <h1>Card comps for the show floor</h1>
          </div>
          <p className="lede" style={{ margin: 0 }}>
            At a card show a price is quoted and you have seconds. Type a card and get what it last sold for and what every shop asks, as it would cost in Singapore.
          </p>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 20 }}>
        <div className="in">
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 12, alignItems: 'center' }} className="tools">
            <input id="card-search" type="search" value={q} onChange={e => { setQ(e.target.value); setPicked(null); }} autoComplete="off"
                   placeholder="Card name, or set and number: Venusaur · SV2A 200" aria-label="Search cards"
                   style={{ font: '17px Inter,sans-serif', width: '100%', minHeight: 48, padding: '0 14px', border: '2px solid var(--ink)', borderRadius: 10, background: 'var(--bg)', color: 'var(--ink)' }} />
            <div className="seg" role="group" aria-label="I am">
              <button type="button" aria-pressed={mode === 'buy'} onClick={() => setMode('buy')}>I'm buying</button>
              <button type="button" aria-pressed={mode === 'sell'} onClick={() => setMode('sell')}>I'm selling</button>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 18px', alignItems: 'center' }} className="small">
            <span className="mute">Try</span>
            {EXAMPLES.map(x => (
              <button key={x} type="button" onClick={() => { setQ(x); setPicked(null); }}
                      style={{ font: 'inherit', fontWeight: 600, border: '1px solid var(--line)', background: 'var(--panel)', color: 'var(--ink)', borderRadius: 999, padding: '4px 12px', cursor: 'pointer', minHeight: 32 }}>{x}</button>
            ))}
            {data && <span className="mute">{found.length} of {data.cards.length} cards in this demo</span>}
          </div>

          {error && <p className="bad">{error}</p>}
          {data && (
            <div className="comps">
              <div className="picklist" role="listbox" aria-label="Matching cards">
                {found.map(c => (
                  <button key={c.code + c.lang} type="button" role="option" aria-selected={c === card} onClick={() => setPicked(c.code + c.lang)}>
                    <img src={asset(`img/cards/${c.img}`)} alt="" loading="lazy" />
                    <span><b>{c.n}</b><span className="mute small" style={{ display: 'block' }}>{c.code} · {c.lang}</span></span>
                    <span className="num small" style={{ fontWeight: 600 }}>{sgd(c.avg, false)}</span>
                  </button>
                ))}
                {!found.length && <p className="mute" style={{ padding: 12 }}>No card in the demo matches. The full app searches the whole catalogue.</p>}
              </div>
              {card && <Detail key={card.code + card.lang} card={card} mode={mode} snapshot={data.snapshot} />}
            </div>
          )}
        </div>
      </section>

      <section className="band tint">
        <div className="in sect">
          <h2>From a photo to a price</h2>
          <p className="sub">The full app also takes a photo. Reading one needs a GPU, so this page takes typed searches; the steps are the same after the card is known.</p>
          <ol className="steps">
            <li><b>Read the text.</b> OCR over the whole photo finds the collector number and the name.</li>
            <li><b>Match the catalogue.</b> Number, name and set narrow it to one printing, across Japanese, English and Chinese sets.</li>
            <li><b>Look, if unsure.</b> When glare or a sleeve hides the number, an image model compares the photo with the catalogue's pictures of the printings still possible.</li>
            <li><b>Read the slab.</b> A graded card's label names the card and grade, and the price is that grade's, not the raw card's.</li>
            <li><b>Price it.</b> Last sales and every shop's landed ask come back together, as on this page.</li>
          </ol>
        </div>
      </section>

      <section className="band">
        <div className="in cols2 sect">
          <div>
            <h2>Why the prices are Singapore prices</h2>
            <p className="sub" style={{ marginBottom: 12 }}>A US$ market price is not what a card costs here. Every ask is converted to what arrives at a Singapore address.</p>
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
              <li><b style={{ color: 'var(--ink)' }}>The same card, exactly.</b> A listing counts only if its language, Pokémon and collector number match, and its set where the shop states one; other printings of the same art are kept apart.</li>
              <li><b style={{ color: 'var(--ink)' }}>Sales, not asks.</b> The reference is the average of the last five completed sales, postage included. Best-offer sales hide their price, so they are counted but not averaged.</li>
              <li><b style={{ color: 'var(--ink)' }}>Junk out.</b> Slabs, lots, fakes and a sale far under the rest are dropped before the average.</li>
              <li><b style={{ color: 'var(--ink)' }}>Any condition, labelled.</b> The cheapest copy wins even when played, and its condition is shown beside the price.</li>
              <li><b style={{ color: 'var(--ink)' }}>Read like a person.</b> Shops without an API are searched through a real browser, slowly, one card at a time, and every page read is cached.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
