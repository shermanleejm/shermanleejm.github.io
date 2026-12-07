"""Step 2: build public/data/cards.json, the card pictures and public/data/strategies.json.

Run with Helper's Python: <helper>/.venv/Scripts/python tools/build_data.py comps_raw.json
Cards whose sold comps name another printing are listed in DROP and left out."""
import csv, json, sys, re
from pathlib import Path
import os
from pathlib import Path
SITE = Path(__file__).resolve().parents[1]
HELPER = Path(os.environ.get("HELPER", SITE.parent / "helper"))
sys.path.insert(0, str(HELPER))
from PIL import Image
from app.modules.pokemon import images

raw = json.load(open(sys.argv[1], encoding="utf-8"))
(SITE / "public" / "data").mkdir(exist_ok=True); (SITE / "public" / "img" / "cards").mkdir(parents=True, exist_ok=True)

# ---- cards
seen = {}
for cards in raw.values():
    for c in cards:
        seen.setdefault(c["card"].get("language", "") + "|" + c["code"], c)
out = []
for c in seen.values():
    eb = (c.get("sold") or {}).get("sales") or []
    pc = ((c.get("pc") or {}) or {}).get("sales") or []
    if len(eb) >= 3:
        src, sales, read = "eBay", eb, (c["sold"].get("checked") or "")
    elif len(pc) >= 3:
        src, sales, read = "PriceCharting", pc, ((c["pc"].get("read") or "")[:10])
    else:
        continue
    prices = [x["sgd"] for x in sales if x.get("sgd")]
    avg = round(sum(prices) / len(prices), 2)
    offers = [{"s": o["shop"], "p": round(o["sgd"], 2), "l": bool(o.get("local")), "c": (o.get("printing") or "")[:24]}
              for o in c.get("offers") or [] if o.get("sgd")]
    if len(offers) < 2 or avg < 8:
        continue
    img = ""
    if c.get("image", "").startswith("http"):
        p = images.path_for(c["image"])
        if p.is_file():
            name = re.sub(r"[^a-z0-9]+", "-", (c["short"] + "-" + c["code"]).lower()).strip("-") + ".webp"
            im = Image.open(p).convert("RGB"); im.thumbnail((260, 364)); im.save(SITE / "public" / "img" / "cards" / name, "WEBP", quality=72)
            img = name
    out.append({"n": c["name"], "code": c["code"], "set": c["card"].get("set_name") or "", "lang": c["short"], "img": img,
                "mkt": round(c["market_sgd"], 2) if c.get("market_sgd") else None, "src": src, "read": read, "avg": avg,
                "sales": [{"d": x["sold_on"], "p": round(x["sgd"], 2), "post": round(x["post"], 2) if x.get("post") else 0,
                           "t": x["title"][:90], "a": bool(x.get("auction"))} for x in sales[:5]],
                "offers": sorted(offers, key=lambda o: o["p"])})
DROP = {("Raichu", "UD 83"), ("Ampharos", "HS 105"), ("Houndoom", "L2-SB 008"), ("Typhlosion", "HS 110")}
out = [c for c in out if c["img"] and (c["n"], c["code"]) not in DROP]
out.sort(key=lambda c: (-len(c["offers"]), -c["avg"]))
out = out[:48]
out.sort(key=lambda c: -c["avg"])
snap = max(c["read"] for c in out)
json.dump({"snapshot": snap, "cards": out}, open(SITE / "public" / "data" / "cards.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
keep = {c["img"] for c in out}
for f in (SITE / "public" / "img" / "cards").glob("*.webp"):
    if f.name not in keep: f.unlink()
print("cards", len(out), "shops", sorted({o["s"] for c in out for o in c["offers"]}), "snapshot", snap)
for c in out[:48]: print(f"  {c['n'][:26]:26} {c['code']:12} {c['lang']} {c['src'][:4]} avg {c['avg']:8} offers {[(o['s'][:5], o['p']) for o in c['offers']]}")

# ---- strategies
summ = json.load(open(HELPER / "research/results/harness/summary.json", encoding="utf-8"))["strategies"]
GROUPS = [("macro", ["macro_rotation", "macro_rotation_v2"]),
          ("etf", ["mix_inverse_vol", "quality", "value_quality", "factor_momentum", "capital", "vol_targeted_qqq", "mix_risk_parity", "vt"]),
          ("futures", ["paper_flows", "farm_russia_wheat", "paper_trend_overlay"]),
          ("crypto", ["paper_listing_fade", "btc_eth_vol_momentum", "perp_gold_carry", "paper_index_carry"])]
res = []
for group, keys in GROUPS:
    for k in keys:
        v = summ[k]
        rows = list(csv.DictReader(open(HELPER / f"research/results/harness/returns/{k}.csv")))
        w = b = 1.0; pts = []; last = None
        for i, r in enumerate(rows):
            w *= 1 + float(r["return"] or 0)
            br = r.get("benchmark_return"); b *= 1 + float(br) if br not in (None, "") else 1
            wk = r["date"][:7] if len(rows) > 2600 else None
            from datetime import date
            y, m, d = map(int, r["date"].split("-")); iso = date(y, m, d).isocalendar()[:2]
            if last is not None and iso != last[0]:
                pts.append(last[1])
            last = (iso, [r["date"], round(w, 4), round(b, 4)])
        pts.append(last[1])
        if len(pts) > 700: pts = pts[::2] + ([pts[-1]] if (len(pts) - 1) % 2 else [])
        notes = [n.replace("Today's compliant fund list", "Today's fund list") for n in (v.get("notes") or [])]
        res.append({"key": k, "group": group, "name": v["name"], "from": v["from"], "to": v["to"], "years": v["years"],
                    "cagr": v["cagr"], "vol": v["vol"], "sharpe": v["sharpe"], "max_dd": v["max_dd"],
                    "bench": v.get("benchmark"), "bench_cagr": v.get("bench_cagr"), "bench_max_dd": v.get("bench_max_dd"),
                    "alpha_t": v.get("alpha_t"), "p_cash": v.get("p_vs_cash"), "costs": v.get("costs"), "notes": notes, "pts": pts})
        print(f"  {k:24} pts {len(pts):4} end wealth {pts[-1][1]:8} bench {pts[-1][2]:8} cagr {v['cagr']:.3f}")
json.dump({"generated": json.load(open(HELPER / "research/results/harness/summary.json"))["generated"][:10], "strategies": res},
          open(SITE / "public" / "data" / "strategies.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
import os
for f in ("public/data/cards.json", "public/data/strategies.json"): print(f, os.path.getsize(SITE / f))
print("img bytes", sum(f.stat().st_size for f in (SITE / "public/img/cards").glob("*.webp")))
