"""Step 1 of refreshing the demo data: dump every binder's comps from Helper to a JSON file.

Run with Helper's Python: <helper>/.venv/Scripts/python tools/export_comps.py comps_raw.json
Read-only: Helper's database and caches; no site is opened."""
import asyncio, json, sys
import os
from pathlib import Path
SITE = Path(__file__).resolve().parents[1]
HELPER = Path(os.environ.get("HELPER", SITE.parent / "helper"))
sys.path.insert(0, str(HELPER))
from app.modules.pokemon import router as R

async def main():
    out = {}
    for binder in R.MISSING_BINDERS:
        try:
            *_, shops = await R._missing(binder)
        except Exception as exc:
            print(binder, "ERR", exc); continue
        cards = (shops or {}).get("cards", [])
        print(binder, len(cards), sum(1 for c in cards if (c.get("sold") or {}).get("sales")), sum(1 for c in cards if c.get("offers")))
        out[binder] = cards
    json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), default=str)
    c = next(c for b in out.values() for c in b if (c.get("sold") or {}).get("sales") and c.get("offers"))
    print(json.dumps({k: v for k, v in c.items()}, default=str)[:3000])
asyncio.run(main())
