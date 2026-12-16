import { useEffect, useMemo, useRef, useState } from 'react';
import { day } from '../lib';

export type Line = { name: string; color: string; pts: [string, number][] };

const time = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Round steps (1, 2, 2.5, 5 × 10ⁿ) that give about `count` ticks across the range. */
function ticks(lo: number, hi: number, count: number) {
  const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/**
 * Growth of 1 over time. The first line is the subject and gets the colour; the rest stay quiet.
 * `mini` draws the lines alone, for a thumbnail.
 */
export default function LineChart({ lines, mini = false, unit = '×', when = day, fmt, label = 'growth of 1' }: {
  lines: Line[]; mini?: boolean; unit?: string;
  when?: (iso: string) => string;            // the tooltip's heading for a point's date
  fmt?: (v: number) => string;               // a value in the tooltip; default two decimals and the unit
  label?: string;                            // what the lines measure, for screen readers
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => setHover(null), [lines]);

  const g = useMemo(() => {
    const { w, h } = size;
    if (!w || !h || !lines.length || !lines[0].pts.length) return null;
    const m = mini ? { l: 4, r: 4, t: 8, b: 6 } : { l: 46, r: w < 520 ? 12 : 128, t: 14, b: 28 };
    const all = lines.flatMap(l => l.pts.map(p => p[1]));
    let lo = Math.min(...all), hi = Math.max(...all);
    const pad = (hi - lo) * 0.06 || 0.1;
    lo -= pad; hi += pad;
    const t0 = time(lines[0].pts[0][0]), t1 = time(lines[0].pts[lines[0].pts.length - 1][0]);
    const x = (iso: string) => m.l + ((time(iso) - t0) / (t1 - t0 || 1)) * (w - m.l - m.r);
    const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * (h - m.t - m.b);
    const paths = lines.map(l => l.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(''));
    const years: number[] = [];
    const y0 = new Date(t0).getUTCFullYear() + 1, y1 = new Date(t1).getUTCFullYear();
    const every = Math.max(1, Math.ceil((y1 - y0 + 1) / Math.max(2, Math.floor((w - m.l - m.r) / 64))));
    for (let yr = y0; yr <= y1; yr += every) years.push(yr);
    // End labels sit beside each line's last point, nudged apart when two lines finish close together.
    const ends = lines.map((l, i) => ({ i, y: y(l.pts[l.pts.length - 1][1]) })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 18) ends[k].y = ends[k - 1].y + 18;
    return { w, h, m, x, y, paths, years, yticks: ticks(lo, hi, 4), ends, t0, t1 };
  }, [size, lines, mini]);

  const move = (e: React.PointerEvent) => {
    if (!g || mini) return;
    const r = box.current!.getBoundingClientRect();
    const t = g.t0 + ((e.clientX - r.left - g.m.l) / (g.w - g.m.l - g.m.r)) * (g.t1 - g.t0);
    const pts = lines[0].pts;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(time(pts[i][0]) - t) < Math.abs(time(pts[best][0]) - t)) best = i;
    setHover(best);
  };

  const at = hover != null && g ? lines[0].pts[hover] : null;
  // Each line's value on the hovered date: a line may start later than the first (a benchmark with less history).
  const valueAt = (l: Line) => (at ? l.pts.find(p => p[0] === at[0])?.[1] : undefined);
  const tipLeft = at && g ? Math.min(Math.max(g.x(at[0]) + 12, 4), g.w - 190) : 0;

  return (
    <div className="fig" ref={box} style={mini ? { minHeight: 0, height: '100%' } : undefined}
         onPointerMove={move} onPointerLeave={() => setHover(null)}>
      {g && (
        <svg role="img" aria-label={`${lines.map(l => l.name).join(' against ')}, ${label}`}>
          {!mini && g.yticks.map(v => (
            <g key={v}>
              <line x1={g.m.l} x2={g.w - g.m.r} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={g.m.l - 8} y={g.y(v) + 4} textAnchor="end">{v}{unit}</text>
            </g>
          ))}
          {!mini && g.years.map(yr => <text key={yr} x={g.x(`${yr}-01-01`)} y={g.h - 8} textAnchor="middle">{yr}</text>)}
          {lines.map((l, i) => i > 0 && <path key={l.name} d={g.paths[i]} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" />)}
          <path d={g.paths[0]} fill="none" stroke={lines[0].color} strokeWidth={2.5} strokeLinejoin="round" />
          {!mini && g.w >= 520 && g.ends.map(e => (
            <text key={e.i} className="lab" x={g.w - g.m.r + 8} y={e.y + 4}>
              {lines[e.i].name.length > 17 ? lines[e.i].name.slice(0, 16) + '…' : lines[e.i].name}
            </text>
          ))}
          {at && (
            <g>
              <line x1={g.x(at[0])} x2={g.x(at[0])} y1={g.m.t} y2={g.h - g.m.b} stroke="var(--mute)" strokeWidth={1} />
              {lines.map(l => valueAt(l) != null && (
                <circle key={l.name} cx={g.x(at[0])} cy={g.y(valueAt(l)!)} r={4.5} fill={l.color} stroke="var(--bg)" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
      )}
      {at && g && (
        <div className="tip" style={{ left: tipLeft, top: g.m.t }}>
          <b>{when(at[0])}</b>
          {lines.map(l => { const v = valueAt(l); return v != null && (
            <div key={l.name}><i style={{ display: 'inline-block', width: 10, height: 3, background: l.color, verticalAlign: 'middle', marginRight: 6 }} />
              {l.name}: <span className="num">{fmt ? fmt(v) : `${v.toFixed(2)}${unit}`}</span></div>
          ); })}
        </div>
      )}
    </div>
  );
}
