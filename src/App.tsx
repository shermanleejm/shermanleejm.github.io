import { useEffect, useState } from 'react';
import { EMAIL, LINKEDIN, asset } from './lib';
import Home from './pages/Home';
import CardComps from './pages/CardComps';
import Trading, { TRADING_HASHES } from './pages/Trading';
import Homes from './pages/Homes';

const PAGES = [
  { path: 'cards', label: 'Card comps', title: 'Card Comps', page: CardComps },
  { path: 'trading', label: 'Trading', title: 'Trading Research', page: Trading },
  { path: 'homes', label: 'Homes', title: 'Homes Map', page: Homes },
];

/** The route is the URL hash ("#/trading"), so GitHub Pages needs no rewrite rules. A trading section's own
 *  link ("#wheat") is the trading page too. */
function useRoute() {
  const parts = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/);
  const read = () => (TRADING_HASHES.includes(parts()[0]) ? 'trading' : parts()[0]);
  const [route, set] = useState(read);
  useEffect(() => {
    const on = () => {
      const [first, second] = parts();
      const section = TRADING_HASHES.includes(first) || (first === 'trading' && !!second);
      if (!section) window.scrollTo(0, 0);   // a page starts at the top; a section link scrolls to its section
      set(read());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export default function App() {
  const route = useRoute();
  const current = PAGES.find(p => p.path === route);
  const Page = current ? current.page : Home;
  useEffect(() => {
    document.title = current ? `${current.title} · Sherman Lee` : 'Sherman Lee';
  }, [current]);
  return (
    <>
      <header className="nav band">
        <a className="me" href="#/"><img src={asset('logo192.png')} alt="" /><span>Sherman Lee</span></a>
        <nav aria-label="Projects">
          {PAGES.map(p => (
            <a key={p.path} href={`#/${p.path}`} aria-current={p.path === route ? 'page' : undefined}>{p.label}</a>
          ))}
          <a href={`mailto:${EMAIL}`}>Contact</a>
        </nav>
      </header>
      <Page />
      <footer className="foot band">
        <div className="in">
          <span>Sherman Lee · Singapore</span>
          <span>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a> · <a href={LINKEDIN} target="_blank" rel="noopener">LinkedIn</a> · <a href={asset('Resume.pdf')} target="_blank" rel="noopener">Résumé</a>
          </span>
        </div>
      </footer>
    </>
  );
}
