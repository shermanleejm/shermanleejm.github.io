# shermanleejm.github.io

My portfolio: a client-side React app (Vite + TypeScript), no server.

- `dev` holds the source. `master` holds the built site that GitHub Pages serves.
- Routes are URL hashes (`#/cards`, `#/trading`, `#/homes`), so Pages needs no rewrite rules.
- `public/data/*.json` and `public/img/cards/` are snapshots exported from Helper, my private platform:
  card comps, strategy return curves and the homes listings. The pages read them with `fetch`.

```
npm install
npm run dev        # local
npm run build      # type-check and build into dist/
```

To deploy, copy `dist/` over the `master` branch and push.

## Refreshing the data

`tools/export_comps.py` then `tools/build_data.py`, both run with Helper's Python, rebuild the card and
strategy snapshots. The homes files are copies of Helper's `data/property/site/listings.json` and `map.json`.
