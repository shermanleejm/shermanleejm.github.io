import { useEffect } from 'react';
import { asset } from '../lib';
import markup from './homes.body.html?raw';
import { start } from './homesTool';
import './homes.css';

/**
 * The homes map. Its markup is rendered once and then driven by homesTool, which was written for a standalone
 * page; React owns only the mount and the clean-up.
 */
export default function Homes() {
  useEffect(() => start({ listings: asset('data/listings.json'), map: asset('data/map.json') }), []);
  return (
    <>
      <div className="nh" dangerouslySetInnerHTML={{ __html: markup }} />
      <section className="band tint">
        <div className="in sect">
          <h2>What is under the map</h2>
          <div className="cols3 how" style={{ marginTop: 16 }}>
            <div className="panel">
              <h3>Every listing, placed</h3>
              <p>857 homes for sale of 1,500 sqft or more, 740 of them HDB flats, read from PropertyGuru and placed on URA's planning-area map through OneMap. Prices that can't be right are held back until asked for.</p>
            </div>
            <div className="panel">
              <h3>The payment, not the price</h3>
              <p>Each asking price is grown to the moving date by its own type's rate, then buyer's stamp duty, the loan-to-value cap and the sale of the current home turn it into one number: what it costs a month.</p>
            </div>
            <div className="panel">
              <h3>Leases count</h3>
              <p>A flat with under 60 years left at the move grows more slowly, and the lease left on the moving date is worked out from each block's completion year, not from today.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
