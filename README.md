# shermanleejm.github.io

My portfolio: a client-side React app (Vite + TypeScript), no server.

- `dev` holds the source. `master` holds the built site that GitHub Pages serves.
- Routes are URL hashes (`#/cards`, `#/trading`, `#/homes`), so Pages needs no rewrite rules.
- The card scan runs Tesseract (WebAssembly) in the visitor's browser. `npm run build` copies its worker, cores and
  English data from `node_modules` into `public/tesseract`, so nothing is loaded from a CDN.
- A PSA slab is read off its label (`label` in `src/scan.ts`): year line, `#` number, name and grade. The card is
  then priced at that grade, from the per-grade prices in the catalogue.

```
npm install
npm run dev        # local; needs the data below
npm run build      # type-check and build into dist/
```

## Data

The pages read static JSON under `public/data` with `fetch`.

- `catalogue/` (every card: `index.json` for search, one file per set for details) and `strategies.json` are
  generated and not kept in this branch. Helper, my private platform, writes them, builds the site and pushes the
  build to `master` once a week (`scripts/portfolio_site.py` there, cron job `portfolio-site`).
  To write them into a checkout by hand: `python -m scripts.portfolio_site --export <this folder>` in Helper.
- `listings.json` and `map.json` (the homes map) are a fixed snapshot.
