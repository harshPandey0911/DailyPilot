import { useEffect, useState } from "react";
import { Bike, Flame, Footprints, MapPin, Play, Timer, Zap } from "lucide-react";
import { addActivity } from "../services/dashboardService.js";

const TYPES = [
  { id: "walk", label: "Walk", Icon: Footprints },
  { id: "run", label: "Run", Icon: Zap },
  { id: "cycle", label: "Cycle", Icon: Bike },
];
const pad = (n) => String(n).padStart(2, "0");
const clock = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}` : `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`);
const km = (m) => (m / 1000).toFixed(2);
const pace = (sec, m) => {
  if (m < 50) return "--";
  const s = sec / (m / 1000);
  return `${Math.floor(s / 60)}:${pad(Math.round(s % 60) % 60)}`;
};
const label = (id) => TYPES.find((t) => t.id === id)?.label ?? id;

/** Draws a route as a line (no map tiles needed). route = [[lat, lng], ...] */
export function RouteMap({ route, className = "" }) {
  if (!route || route.length === 0) return <div className={`routemap routemap--empty ${className}`}><MapPin size={22} aria-hidden="true" /><span>Route appears here</span></div>;
  const k = Math.cos((route[0][0] * Math.PI) / 180); // shrink longitude so shapes are not stretched
  const pts = route.map(([lat, lng]) => [lng * k, -lat]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) || 1e-5;
  const h = Math.max(...ys) - Math.min(...ys) || 1e-5;
  const s = Math.min(180 / w, 100 / h);
  const ox = (200 - w * s) / 2 - Math.min(...xs) * s;
  const oy = (120 - h * s) / 2 - Math.min(...ys) * s;
  const draw = pts.map(([x, y]) => `${(x * s + ox).toFixed(1)},${(y * s + oy).toFixed(1)}`);
  const [sx, sy] = draw[0].split(",");
  const [ex, ey] = draw.at(-1).split(",");
  return (
    <svg className={`routemap ${className}`} viewBox="0 0 200 120" role="img" aria-label="Route">
      {draw.length > 1 && <polyline points={draw.join(" ")} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      <circle className="routemap__start" cx={sx} cy={sy} r="4" />
      <circle className="routemap__end" cx={ex} cy={ey} r="5" />
    </svg>
  );
}

function ManualForm({ type, busy, onSave }) {
  async function submit(e) {
    e.preventDefault();
    const f = e.currentTarget;
    if (await onSave({ type, minutes: Number(f.minutes.value), distanceM: Math.round(Number(f.km.value) * 1000), route: [] })) f.reset();
  }
  return (
    <details className="tile-card manual">
      <summary>Log manually (no GPS)</summary>
      <form className="walk-form" onSubmit={submit}>
        <label className="field"><span className="field__label">Distance (km)</span><input className="input" name="km" type="number" min="0.1" max="200" step="0.01" required inputMode="decimal" /></label>
        <label className="field"><span className="field__label">Minutes</span><input className="input" name="minutes" type="number" min="1" max="1440" required inputMode="numeric" /></label>
        <button className="btn btn--primary" disabled={busy}>Save {label(type).toLowerCase()}</button>
      </form>
    </details>
  );
}

export default function ActivityTab({ config, activities, isToday, busy, tracker, onSave }) {
  const [type, setType] = useState(tracker.status === "tracking" ? tracker.type : "walk");
  const [note, setNote] = useState("");
  const [now, setNow] = useState(Date.now());
  const tracking = tracker.status === "tracking";
  useEffect(() => {
    if (!tracking) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [tracking]);

  const rate = config.activity.kcalPerKm;
  const sec = tracking ? Math.max(0, Math.floor((now - tracker.startedAt) / 1000)) : 0;
  const activeType = tracking ? tracker.type : type;
  const total = activities.reduce((a, x) => ({ m: a.m + x.distanceM, min: a.min + x.minutes, kcal: a.kcal + x.kcal }), { m: 0, min: 0, kcal: 0 });

  async function finish() {
    const result = tracker.stop();
    if (result.distanceM < 20) { setNote("That was too short to save. Walk a little further and try again."); return; }
    setNote("");
    await onSave(result);
  }

  return (
    <div className="atab">
      <div className="chips" role="radiogroup" aria-label="Activity type">
        {TYPES.map(({ id, label: l, Icon }) => (
          <label key={id} className="choice">
            <input type="radio" name="atype" value={id} checked={activeType === id} disabled={tracking} onChange={() => setType(id)} />
            <span><Icon size={16} aria-hidden="true" /> {l}</span>
          </label>
        ))}
      </div>

      <section className="tile-card live" aria-label="Tracker">
        <RouteMap route={tracking ? tracker.route : []} />
        {tracking ? (
          <>
            <p className="live__time" role="timer" aria-live="off">{clock(sec)}</p>
            <dl className="session__stats">
              <div><dt>Distance</dt><dd>{km(tracker.distanceM)} <small>km</small></dd></div>
              <div><dt>Pace</dt><dd>{pace(sec, tracker.distanceM)} <small>/km</small></dd></div>
              <div><dt>Burned</dt><dd>{Math.round((tracker.distanceM / 1000) * rate[tracker.type])} <small>kcal</small></dd></div>
            </dl>
            <p className="text-caption">{tracker.accuracy == null ? "Waiting for GPS signal…" : `GPS accuracy ±${tracker.accuracy} m`}. Keep this page open.</p>
            <div className="session__actions">
              <button type="button" className="btn btn--primary" disabled={busy} onClick={finish}>Finish &amp; save</button>
              <button type="button" className="btn btn--outline" onClick={() => { tracker.discard(); setNote(""); }}>Discard</button>
            </div>
          </>
        ) : isToday ? (
          <>
            <button type="button" className="btn btn--secondary btn--lg btn--block" onClick={() => { setNote(""); tracker.start(type); }}>
              <Play size={18} aria-hidden="true" /> Start {label(type).toLowerCase()}
            </button>
            <p className="text-caption">Uses your phone&apos;s GPS. Your route is only saved when you tap Finish.</p>
          </>
        ) : <p className="text-caption">Past day: you can only view activities here.</p>}
        {(tracker.error || note) && <div className="alert alert--danger" role="alert"><p>{tracker.error || note}</p></div>}
      </section>

      <section className="wtab__stats" aria-label="Today's totals">
        <div className="tile-card"><strong>{km(total.m)}<small> km</small></strong><span>Distance</span></div>
        <div className="tile-card"><strong>{total.min}<small> min</small></strong><span>Moving time</span></div>
        <div className="tile-card"><strong>{total.kcal}<small> kcal</small></strong><span>Burned</span></div>
      </section>

      {isToday && !tracking && <ManualForm type={type} busy={busy} onSave={onSave} />}

      <section className="tile-card" aria-label="Activities">
        <h2 className="app-heading--compact">Activities</h2>
        {activities.length === 0 ? (
          <p className="text-caption atab__none"><Timer size={16} aria-hidden="true" /> Nothing recorded for this day yet.</p>
        ) : (
          <ul className="alist" role="list">
            {[...activities].reverse().map((a, i) => (
              <li key={`${a.startedAt}-${i}`}>
                <RouteMap route={a.route} className="alist__map" />
                <div className="flex-1 min-w-0">
                  <p className="fw-semibold">{label(a.type)} · {km(a.distanceM)} km</p>
                  <p className="text-caption">{a.minutes} min · {a.steps > 0 ? `${a.steps.toLocaleString()} steps · ` : ""}<span className="inline-icon"><Flame size={12} aria-hidden="true" /> {a.kcal} kcal</span></p>
                  <p className="text-caption">{new Date(a.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
