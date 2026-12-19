"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PILOT_LINE, PILOT_PROFILE, PILOT_KM } from "@/content/pilot";
import { Photo, pageHref, type PilotStop } from "./shared";

/* ---------- the map: the Way's own line, drawn to scale (north up) ---------- */
const W = 1000;
const lngs = PILOT_LINE.map((p) => p[0]);
const lats = PILOT_LINE.map((p) => p[1]);
const LAT0 = (Math.min(...lats) + Math.max(...lats)) / 2;
const KX = Math.cos((LAT0 * Math.PI) / 180);
const PAD = 0.05;
const PAD_Y = 64;
const minX = Math.min(...lngs) * KX;
const maxX = Math.max(...lngs) * KX;
const minY = -Math.max(...lats);
const maxY = -Math.min(...lats);
const S = W / ((maxX - minX) * (1 + 2 * PAD));
const H = Math.round((maxY - minY) * S + 2 * PAD_Y);
const project = (lng: number, lat: number): [number, number] => [
  (lng * KX - minX) * S + PAD * (maxX - minX) * S,
  (-lat - minY) * S + PAD_Y,
];
const LINE_D = PILOT_LINE.map((p, i) => `${i ? "L" : "M"}${project(p[0], p[1]).map((v) => v.toFixed(1)).join(" ")}`).join("");
// one km on the map, for the scale bar
const KM_PX = S / 111.32;

/** Places on the map that walkers know by name: the plates that stand in them, lettered beside the dot. */
const TOWNS: Record<string, { label: string; dx: number; dy: number; anchor: "start" | "end" }> = {
  P01: { label: "Chipping Campden", dx: 6, dy: 46, anchor: "end" },
  P07: { label: "Broadway", dx: -30, dy: 8, anchor: "end" },
  P10: { label: "Stanton", dx: 16, dy: 6, anchor: "start" },
  P11: { label: "Stanway", dx: -34, dy: 8, anchor: "end" },
  P15: { label: "Winchcombe", dx: 18, dy: 22, anchor: "start" },
  P20: { label: "Cleeve Common", dx: -12, dy: 44, anchor: "start" },
};

/* ---------- the height profile ---------- */
const PW = 1000;
const PH = 170;
const P_TOP = 18;
const P_BOT = 30;
const hMin = 80;
const hMax = Math.max(...PILOT_PROFILE.map((p) => p[1])) + 20;
const px = (km: number) => (km / PILOT_KM) * PW;
const py = (h: number) => P_TOP + (1 - (h - hMin) / (hMax - hMin)) * (PH - P_TOP - P_BOT);
// the heights come from a coarse model joined by straight lines: draw them as a smooth curve
const PROF_PTS = PILOT_PROFILE.filter((_, i, a) => i % 6 === 0 || i === a.length - 1).map(([k, h]) => [px(k), py(h)]);
const PROF_D = PROF_PTS.map((p, i, a) => {
  if (!i) return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const p0 = a[i - 2] ?? a[i - 1];
  const p1 = a[i - 1];
  const p3 = a[i + 1] ?? p;
  const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6];
  const c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
  return `C${c1.map((v) => v.toFixed(1)).join(" ")} ${c2.map((v) => v.toFixed(1)).join(" ")} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
}).join("");
const PROF_AREA = `${PROF_D}L${PW} ${PH - P_BOT}L0 ${PH - P_BOT}Z`;
const MILE_TICKS = [0, 5, 10, 15, 20, 25];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function PilotExplorer({ stops }: { stops: PilotStop[] }) {
  // opens on Broadway Tower: the best-known spot on the stretch
  const [sel, setSel] = useState(() => Math.max(0, stops.findIndex((x) => x.plate === "P05")));
  const s = stops[sel];
  const pts = useMemo(() => stops.map((x) => project(x.lng, x.lat)), [stops]);

  // a link to /pilot#P11 opens on that plate
  useEffect(() => {
    const m = /^#(P\d\d)$/.exec(window.location.hash);
    const i = m ? stops.findIndex((x) => x.plate === m[1]) : -1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (i >= 0) setSel(i);
  }, [stops]);

  const pick = useCallback(
    (i: number) => {
      const n = (i + stops.length) % stops.length;
      setSel(n);
      history.replaceState(null, "", `#${stops[n].plate}`);
    },
    [stops],
  );

  const near = [
    { n: s.near.water, label: plural(s.near.water, "water point") },
    { n: s.near.food, label: plural(s.near.food, "place to eat", "places to eat") },
    { n: s.near.toilets, label: plural(s.near.toilets, "toilet") },
    { n: s.near.shops, label: plural(s.near.shops, "shop") },
  ].filter((x) => x.n > 0);

  return (
    <section id="map" className="pp-sec pp-explore" aria-labelledby="pp-map-h">
      <div className="pp-wrap">
        <p className="pp-kicker">Chipping Campden to Cleeve Common</p>
        <h2 id="pp-map-h">Pick a plate</h2>

        <div className="pp-ex">
          <div className="pp-map" style={{ aspectRatio: `${W} / ${H}` }}>
            <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
              <defs>
                <pattern id="pp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M40 0H0V40" fill="none" stroke="rgba(29,48,36,.06)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width={W} height={H} fill="url(#pp-grid)" />
              <path d={LINE_D} className="pp-way-under" />
              <path d={LINE_D} className="pp-way" />
              {stops.map((x, i) => {
                const t = TOWNS[x.plate];
                if (!t) return null;
                const [cx, cy] = pts[i];
                return (
                  <text key={x.plate} x={cx + t.dx} y={cy + t.dy} textAnchor={t.anchor} className="pp-town">
                    {t.label}
                  </text>
                );
              })}
              <g transform={`translate(${W - 46} 46)`} className="pp-north">
                <path d="M0 -22 L8 6 L0 0 L-8 6Z" />
                <text y="26" textAnchor="middle">N</text>
              </g>
              <g transform={`translate(${(W - 28 - KM_PX * 5).toFixed(1)} ${H - 28})`} className="pp-scale">
                <path d={`M0 0H${(KM_PX * 5).toFixed(1)}`} />
                <path d={`M0 -5V5M${(KM_PX * 5).toFixed(1)} -5V5`} />
                <text x={(KM_PX * 5) / 2} y="-9" textAnchor="middle">5 km</text>
              </g>
            </svg>
            {stops.map((x, i) => {
              const [cx, cy] = pts[i];
              return (
                <button
                  key={x.plate}
                  type="button"
                  className={`pp-pin${i === sel ? " on" : ""}${x.kind === "new" ? " new" : ""}`}
                  style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%` }}
                  aria-pressed={i === sel}
                  aria-label={`${x.plate}, ${x.name}, mile ${x.mile}`}
                  onClick={() => pick(i)}
                >
                  {Number(x.plate.slice(1))}
                </button>
              );
            })}
            <p className="pp-key" aria-hidden="true">
              <span><i className="k-way" />The Way</span>
              <span><i className="k-pin" />Plate</span>
              <span><i className="k-new" />New point</span>
            </p>
          </div>

          <article className="pp-sel" aria-live="polite">
            <div className="pp-sel-img">
              <Photo stop={s} sizes="(max-width: 900px) 100vw, 420px" />
              {s.credit && (
                <a className="pp-credit" href={s.credit.source} target="_blank" rel="noopener noreferrer">
                  Photo: {s.credit.by}, {s.credit.licence}
                </a>
              )}
            </div>
            <div className="pp-sel-body">
              <p className="pp-sel-meta">
                <span className="pp-num">{s.plate}</span>
                Mile {s.mile} · {s.height} m
                {s.kind === "new" && <span className="pp-tag">New point</span>}
              </p>
              <h3>{s.name}</h3>
              <p className="pp-sel-sub">{s.subtitle}</p>
              <p className="pp-sel-desc">{s.description}</p>

              <dl className="pp-facts">
                {s.grid && (
                  <div>
                    <dt>Grid ref</dt>
                    <dd>{s.grid}</dd>
                  </div>
                )}
                <div>
                  <dt>Next plate</dt>
                  <dd>{s.toNext != null ? `${stops[sel + 1].name}, ${s.toNext} mi` : "End of the pilot stretch"}</dd>
                </div>
                <div>
                  <dt>Within 1 km</dt>
                  <dd>{near.length ? near.map((x) => x.label).join(", ") : "Nothing: the page says so, and where the next is"}</dd>
                </div>
                {s.stories.length > 0 && (
                  <div>
                    <dt>{s.stories.length === 1 ? "Story" : "Stories"}</dt>
                    <dd>{s.stories.map((x) => x.title).join(" · ")}</dd>
                  </div>
                )}
                {s.look.length > 0 && (
                  <div>
                    <dt>Look out for</dt>
                    <dd>{s.look.map((x) => `${x.text} (${x.months})`).join(" · ")}</dd>
                  </div>
                )}
              </dl>
              {s.protects && <p className="pp-protect">Near {s.protects}: the plate stays on a post outside it.</p>}

              <div className="pp-sel-actions">
                <a className="pp-btn" href={pageHref(s)}>
                  Open the {s.name} page <span aria-hidden="true">→</span>
                </a>
                <span className="pp-step">
                  <button type="button" onClick={() => pick(sel - 1)} aria-label="Previous plate">
                    ←
                  </button>
                  <button type="button" onClick={() => pick(sel + 1)} aria-label="Next plate">
                    →
                  </button>
                </span>
              </div>
            </div>
          </article>
        </div>

        <figure className="pp-prof">
          <svg viewBox={`0 0 ${PW} ${PH}`} preserveAspectRatio="none" role="img" aria-label={`Height along the stretch: from ${stops[0]?.height} m at Chipping Campden to ${stops.at(-1)?.height} m on Cleeve Common`}>
            <path d={PROF_AREA} className="pp-prof-area" />
            <path d={PROF_D} className="pp-prof-line" vectorEffect="non-scaling-stroke" />
            <line x1={px(s.km)} x2={px(s.km)} y1={P_TOP - 8} y2={PH - P_BOT} className="pp-prof-at" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="pp-prof-pins">
            {stops.map((x, i) => (
              <button
                key={x.plate}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className={`pp-ppin${i === sel ? " on" : ""}`}
                style={{ left: `${(px(x.km) / PW) * 100}%`, top: `${(py(x.height) / PH) * 100}%` }}
                title={`${x.plate} ${x.name}`}
                onClick={() => pick(i)}
              />
            ))}
          </div>
          <span
            className="pp-prof-tip"
            aria-hidden="true"
            style={{ left: `${Math.min(92, Math.max(8, (px(s.km) / PW) * 100))}%`, top: `${(py(s.height) / PH) * 100}%` }}
          >
            {s.plate} · {s.height} m
          </span>
          <div className="pp-prof-ticks" aria-hidden="true">
            {MILE_TICKS.map((m) => (
              <span key={m} style={{ left: `${(px(m / 0.621371) / PW) * 100}%` }}>
                {m === 0 ? "Mile 0" : m}
              </span>
            ))}
          </div>
          <figcaption>Height above sea level along the Way. The highest point, on Cleeve Common, is the highest in the Cotswolds.</figcaption>
        </figure>
      </div>
    </section>
  );
}
