import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight, Bell, CalendarDays, Leaf, Lightbulb, Check, ChevronLeft, ChevronRight, Droplet, Dumbbell, Flame, Footprints, Moon, Plus, Zap,
} from "lucide-react";
import BottomNavbar from "../components/BottomNavbar.jsx";
import WorkoutArt from "../components/WorkoutArt.jsx";
import { BellIcon, FitnessIcon, HomeIcon, PersonIcon, PinIcon } from "../components/NavIcons.jsx";
import { addWalk, addWater, getDashboard, setMeal, setSleep, setWorkout, today, toISO } from "../services/dashboardService.js";
import { loadDraft } from "../services/profileDraft.js";

const NAV = [
  { label: "Home", Icon: HomeIcon },
  { label: "Workout", Icon: FitnessIcon },
  { label: "Activity", Icon: PinIcon },
  { label: "Notifications", Icon: BellIcon },
  { label: "Profile", Icon: PersonIcon },
];

const parseDate = (iso) => new Date(`${iso}T00:00:00`);
const addDays = (iso, n) => {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

const Sidebar = ({ active, onChange }) => (
  <nav className="sidebar" aria-label="Primary">
    {NAV.map((n) => (
      <button key={n.label} type="button" className={`nav-item ${n.label === active ? "is-active" : ""}`} aria-current={n.label === active ? "page" : undefined} onClick={() => onChange(n.label)}>
        <n.Icon size={20} /><span>{n.label}</span>
      </button>
    ))}
  </nav>
);

function Hero({ config, activeDays }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), -i)).filter((d) => activeDays.includes(d)).length;
  return (
    <section className="hero" aria-labelledby="hero-h">
      <div className="min-w-0">
        {config.heroBadge && <span className="hero__badge"><Zap size={14} fill="currentColor" aria-hidden="true" />{config.heroBadge}</span>}
        <h2 id="hero-h" className="hero__title">{config.heroTitle}</h2>
      </div>
      <div className="hero__ring" role="img" aria-label={`${days} of the last 7 days active`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="hero__track" cx="50" cy="50" r="44" />
          {days > 0 && <circle className="hero__arc" cx="50" cy="50" r="44" pathLength="100" strokeDasharray={`${(days / 7) * 100} 100`} />}
        </svg>
        <strong>{days}</strong><span>{days === 1 ? "day" : "days"}</span>
      </div>
    </section>
  );
}

function StepsPanel({ config, walks, canLog, busy, onLog }) {
  const { strideM, kcalPerStep, goal } = config.steps;
  const steps = walks.reduce((s, w) => s + w.steps, 0);
  const minutes = walks.reduce((s, w) => s + w.minutes, 0);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await onLog(() => addWalk(Number(form.steps.value), Number(form.minutes.value)))) form.reset();
  }

  return (
    <section className="tile-card steps-panel" aria-label="Step details">
      <p className="text-caption">Goal {goal.toLocaleString()} steps · {Math.round((steps / goal) * 100)}% done</p>
      <dl className="metrics">
        <div><dt>Distance</dt><dd>{((steps * strideM) / 1000).toFixed(1)} <small>km</small></dd></div>
        <div><dt>Burned</dt><dd>{Math.round(steps * kcalPerStep)} <small>kcal</small></dd></div>
        <div><dt>Active</dt><dd>{minutes} <small>min</small></dd></div>
      </dl>
      {canLog && (
        <form className="walk-form" onSubmit={submit}>
          <label className="field"><span className="field__label">Steps</span><input className="input" name="steps" type="number" min="1" max="50000" required inputMode="numeric" /></label>
          <label className="field"><span className="field__label">Minutes</span><input className="input" name="minutes" type="number" min="1" max="600" required inputMode="numeric" /></label>
          <button className="btn btn--primary" disabled={busy}>Log walk</button>
        </form>
      )}
    </section>
  );
}

function WeekCalendar({ selected, activeDays, onSelect }) {
  const now = today();
  const start = addDays(selected, -parseDate(selected).getDay()); // Sunday
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const go = (n) => {
    const next = addDays(selected, n);
    onSelect(next > now ? now : next);
  };
  return (
    <section className="tile-card calendar" aria-label="Calendar">
      <header className="calendar__head">
        <h2 className="app-heading--compact">{parseDate(selected).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <div className="cluster">
          <button type="button" className="round-btn round-btn--soft" onClick={() => go(-7)} aria-label="Previous week"><ChevronLeft size={18} /></button>
          <button type="button" className="round-btn round-btn--soft" onClick={() => go(7)} disabled={week[6] >= now} aria-label="Next week"><ChevronRight size={18} /></button>
        </div>
      </header>
      <div className="calendar__days">
        {week.map((d) => (
          <button
            key={d} type="button" disabled={d > now} onClick={() => onSelect(d)}
            className={`day ${d === selected ? "is-selected" : ""} ${activeDays.includes(d) ? "is-active-day" : ""}`}
            aria-pressed={d === selected}
            aria-label={parseDate(d).toDateString()}
          >
            <span>{parseDate(d).toLocaleDateString(undefined, { weekday: "narrow" })}</span>
            <strong>{d.slice(8)}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

const Thumb = ({ url }) => (url ? <img className="thumb" src={url} alt="" /> : <span className="thumb" aria-hidden="true">🥗</span>);

/** One card per meal type (admin's "label"); + opens its dishes. */
function MealGroup({ label, meals, consumed, canLog, busy, onLog }) {
  const [open, setOpen] = useState(false);
  const kcals = meals.map((m) => m.kcal);
  const min = Math.min(...kcals);
  const max = Math.max(...kcals);
  const eaten = meals.filter((m) => consumed.includes(m.id)).length;
  return (
    <section className="tile-card meal-card" aria-label={label}>
      <div className="meal-card__head">
        <div className="min-w-0">
          <h2 className="app-heading--compact">{label}</h2>
          <p className="kcal-chip">
            <Flame size={15} fill="currentColor" aria-hidden="true" />
            <strong>{min === max ? min : `${min} - ${max}`}</strong> kcal
          </p>
        </div>
        <div className="meal-card__thumbs">{meals.slice(0, 2).map((m) => <Thumb key={m.id} url={m.imageUrl} />)}</div>
        <button type="button" className={`round-btn ${eaten ? "round-btn--done" : ""}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} ${label} dishes`}>
          {eaten && !open ? <Check size={20} /> : <Plus size={20} className={open ? "is-rotated" : ""} />}
        </button>
      </div>
      {open && (
        <ul className="dishes" role="list">
          {meals.map((m) => {
            const done = consumed.includes(m.id);
            return (
              <li key={m.id}>
                <Thumb url={m.imageUrl} />
                <div className="flex-1">
                  <p className="fw-semibold">{m.title}</p>
                  <p className="text-caption">{m.time} · {m.kcal} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g</p>
                  {m.description && <p className="text-caption">{m.description}</p>}
                  {m.recipe && <details className="text-caption"><summary>View recipe</summary><p>{m.recipe}</p></details>}
                </div>
                {canLog && (
                  <button type="button" className={`btn btn--sm ${done ? "btn--outline" : "btn--primary"}`} disabled={busy} onClick={() => onLog(() => setMeal(m.id, !done))}>
                    {done ? "Undo" : "Eaten"}
                  </button>
                )}
                {!canLog && done && <span className="badge badge--success">Eaten</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}


const clampPct = (n) => Math.max(0, Math.min(100, n));
const formatSleep = (min) => (min ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m` : "0h");

/** Icon inside a circular progress ring. */
function RingIcon({ pct, color, children }) {
  return (
    <span className="ring-icon" style={{ "--c": color }}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className="ring-icon__track" cx="22" cy="22" r="19" />
        <circle className="ring-icon__arc" cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${clampPct(pct)} 100`} />
      </svg>
      {children}
    </span>
  );
}

function MetricCard({ label, value, unit, pct, color, icon, onClick, disabled, expanded, hint }) {
  const body = (
    <>
      <RingIcon pct={pct} color={color}>{icon}</RingIcon>
      <span className="mcard__text">
        <span className="mcard__label">{label}</span>
        <span className="mcard__value"><strong>{value}</strong>{unit && <small> {unit}</small>}</span>
      </span>
    </>
  );
  if (!onClick) return <div className="tile-card mcard">{body}</div>;
  return (
    <button type="button" className="tile-card mcard mcard--tap" onClick={onClick} disabled={disabled} aria-expanded={expanded} title={hint}>
      {body}
    </button>
  );
}

function SleepPanel({ goalHours, minutes, busy, onLog }) {
  async function submit(e) {
    e.preventDefault();
    const f = e.currentTarget;
    await onLog(() => setSleep(Number(f.hours.value || 0) * 60 + Number(f.mins.value || 0)));
  }
  return (
    <section className="tile-card" aria-label="Log sleep">
      <p className="text-caption">Goal {goalHours}h · last night {formatSleep(minutes)}</p>
      <form className="walk-form" onSubmit={submit}>
        <label className="field"><span className="field__label">Hours</span><input className="input" name="hours" type="number" min="0" max="24" defaultValue={Math.floor(minutes / 60)} inputMode="numeric" /></label>
        <label className="field"><span className="field__label">Minutes</span><input className="input" name="mins" type="number" min="0" max="59" defaultValue={minutes % 60} inputMode="numeric" /></label>
        <button className="btn btn--primary" disabled={busy}>Save sleep</button>
      </form>
    </section>
  );
}

function WeeklyActivity({ week, selected, goal }) {
  const max = Math.max(goal, ...week.map((d) => d.steps));
  const total = week.reduce((s, d) => s + d.steps, 0);
  const minutes = week.reduce((s, d) => s + d.minutes, 0);
  return (
    <section className="tile-card weekly" aria-label="Weekly activity">
      <h2 className="app-heading--compact">Weekly Activity</h2>
      <div className="weekly__body">
        <div className="weekly__bars" role="img" aria-label={`${total.toLocaleString()} steps this week`}>
          {week.map((d) => (
            <div key={d.date} className={`weekly__col ${d.date === selected ? "is-selected" : ""}`}>
              <span className="weekly__bar" style={{ height: `${Math.max(6, (d.steps / max) * 100)}%` }} />
              <span className="text-caption">{parseDate(d.date).toLocaleDateString(undefined, { weekday: "short" })}</span>
            </div>
          ))}
        </div>
        <dl className="weekly__totals">
          <div><dd>{total.toLocaleString()}</dd><dt>Total Steps</dt></div>
          <div><dd>{minutes} min</dd><dt>Active Time</dt></div>
        </dl>
      </div>
    </section>
  );
}

function WorkoutBanner({ workout, gender, done, canLog, busy, onToggle }) {
  const [broken, setBroken] = useState(false);
  const g = gender === "male" ? "male" : "female";
  // admin photo first, then the bundled photo for this gender, then the drawn figure
  const photo = (g === "male" ? workout.imageUrlMale : workout.imageUrlFemale) || workout.imageUrl || (broken ? "" : `/avatars/workout-${g}.webp`);
  return (
    <section className="wbanner" aria-label="Today's workout">
      <div className="wbanner__art">
        {photo ? <img src={photo} alt="" onError={() => setBroken(true)} /> : <WorkoutArt gender={g} />}
      </div>
      <div className="wbanner__text">
        <p className="wbanner__eyebrow"><Dumbbell size={14} aria-hidden="true" /> Today&apos;s Workout</p>
        <h2 className="wbanner__title">{workout.title}</h2>
        <p className="wbanner__meta">{workout.minutes} min <span aria-hidden="true">•</span> {workout.intensity}</p>
      </div>
      <div className="wbanner__action">
        {canLog ? (
          <button type="button" className="wbanner__btn" disabled={busy} onClick={onToggle} aria-pressed={done}>
            {done ? <><Check size={14} /> Completed</> : <>Start<span className="wbanner__more"> Workout</span> <ArrowRight size={14} /></>}
          </button>
        ) : <span className="badge badge--neutral">{done ? "Done" : "Missed"}</span>}
      </div>
    </section>
  );
}

function Nutrition({ config, groups, consumed, canLog, busy, onLog }) {
  const [all, setAll] = useState(false);
  const eaten = config.meals.filter((m) => consumed.includes(m.id));
  const sum = (k) => Math.round(eaten.reduce((s, m) => s + m[k], 0));
  const kcal = sum("kcal");
  const goal = config.nutrition.goalKcal;
  return (
    <section className="tile-card nutrition" aria-label="Today's nutrition">
      <header className="card__header">
        <h2 className="app-heading--compact"><Flame size={16} aria-hidden="true" /> Today&apos;s Nutrition</h2>
        <button type="button" className="link-btn" onClick={() => setAll((v) => !v)} aria-expanded={all}>{all ? "Hide" : "See All"}</button>
      </header>
      <div className="nutrition__body">
        <div className="nutrition__ring" style={{ "--p": clampPct((kcal / goal) * 100) }} role="img" aria-label={`${kcal} of ${goal} kcal`}>
          <div><strong>{kcal.toLocaleString()}</strong><span>/ {goal.toLocaleString()} kcal</span></div>
        </div>
        <dl className="nutrition__macros">
          <div><dt>Protein</dt><dd>{sum("protein")}g</dd></div>
          <div><dt>Carbs</dt><dd>{sum("carbs")}g</dd></div>
          <div><dt>Fats</dt><dd>{sum("fat")}g</dd></div>
        </dl>
        <ul className="nutrition__meals" role="list">
          {groups.map(([label, meals]) => (
            <li key={label}>
              <span className="nutrition__thumb"><Thumb url={meals[0].imageUrl} />{meals.every((m) => consumed.includes(m.id)) && <span className="nutrition__check"><Check size={12} /></span>}</span>
              <span className="text-caption truncate">{label}</span>
            </li>
          ))}
        </ul>
      </div>
      {all && <div className="nutrition__all">{groups.map(([label, meals]) => <MealGroup key={label} label={label} meals={meals} consumed={consumed} canLog={canLog} busy={busy} onLog={onLog} />)}</div>}
    </section>
  );
}

export default function Dashboard() {
  const [tab, setTab] = useState("Home");
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(""); // "steps" | "sleep" | ""
  const calendarRef = useRef(null);
  const latest = useRef(0); // ignore responses that arrive after a newer request
  const name = (localStorage.getItem("dp_name") || loadDraft()?.name || "").trim() || "there";

  const run = useCallback(async (action) => {
    const id = ++latest.current;
    setBusy(true);
    try {
      const next = await action();
      if (id !== latest.current) return false;
      setData(next);
      setError("");
      return true;
    } catch (err) {
      if (id === latest.current) setError(err.message);
      return false;
    } finally {
      if (id === latest.current) setBusy(false);
    }
  }, []);

  // Load the selected day, and again when the tab regains focus so admin changes show up.
  useEffect(() => {
    const load = () => run(() => getDashboard(date));
    load();
    const refresh = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [run, date]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning!" : hour < 17 ? "Good afternoon!" : "Good evening!";
  const { config, log, activeDays = [], week = [] } = data ?? {};
  const gender = localStorage.getItem("dp_gender") || loadDraft()?.gender || "female";
  const on = (k) => config.sections[k] !== false;
  const isToday = date === today();
  const weekday = parseDate(date).getDay();
  const workout = config?.workouts.find((w) => w.day === weekday) ?? config?.workouts.find((w) => w.day === -1);
  const steps = log?.walks.reduce((s, w) => s + w.steps, 0) ?? 0;
  const burned = config ? Math.round(steps * config.steps.kcalPerStep + (log.workoutDone && workout ? workout.kcal : 0)) : 0;
  const glasses = config ? Math.round(log.waterMl / config.hydration.stepMl) : 0;
  const goalGlasses = config ? Math.round(config.hydration.goalMl / config.hydration.stepMl) : 0;
  const groups = config ? Object.entries(config.meals.reduce((acc, m) => ({ ...acc, [m.label]: [...(acc[m.label] ?? []), m] }), {}))
    .sort(([, a], [, b]) => a[0].time.localeCompare(b[0].time)) : [];
  const tip = config?.quotes.length ? config.quotes[Math.floor(parseDate(date).getTime() / 86_400_000) % config.quotes.length] : "";
  const clock = new Date().toTimeString().slice(0, 5);
  const due = isToday && config?.meals.some((m) => m.time <= clock && !log.consumed.includes(m.id));
  const TabIcon = NAV.find((n) => n.label === tab).Icon;

  return (
    <div className="app-shell dashboard">
      <div className="app-body">
        <Sidebar active={tab} onChange={setTab} />
        <main className="app-main">
          <div className="container dash">
            <header className="profile">
              <span className="profile__avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
              <div className="flex-1">
                <p className="text-secondary">{greeting}</p>
                <h1 className="profile__name">{name}</h1>
              </div>
              <button type="button" className="round-btn" aria-label="Go to calendar" onClick={() => { setTab("Home"); requestAnimationFrame(() => calendarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })); }}>
                <CalendarDays size={20} />
              </button>
              <button type="button" className="round-btn" aria-label={due ? "Notifications: a meal is due" : "Notifications"} onClick={() => setTab("Notifications")}>
                <Bell size={20} />{due && <span className="round-btn__dot" />}
              </button>
            </header>

            {tab !== "Home" ? (
              <div className="empty-state">
                <span className="empty-state__icon"><TabIcon aria-hidden="true" /></span>
                <h2 className="empty-state__title">{tab}</h2>
                <p>This section is coming soon.</p>
              </div>
            ) : (
              <>
                {error && (
                  <div className="alert alert--danger" role="alert">
                    <p className="flex-1">{error}</p>
                    <button className="btn btn--outline btn--sm" onClick={() => run(() => getDashboard(date))}>Retry</button>
                  </div>
                )}
                {!data && !error && <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>}
                {data && (
                  <div className="dash__cols">
                    <div className="dash__col">
                      <Hero config={config} activeDays={activeDays} />
                      <div ref={calendarRef}><WeekCalendar selected={date} activeDays={activeDays} onSelect={setDate} /></div>
                      <div className="mgrid">
                        {on("steps") && <MetricCard label="Steps" value={steps.toLocaleString()} unit={`/ ${config.steps.goal.toLocaleString()} steps`} pct={(steps / config.steps.goal) * 100} color="var(--color-primary-active)" icon={<Footprints size={18} fill="currentColor" aria-hidden="true" />} onClick={() => setPanel((p) => (p === "steps" ? "" : "steps"))} expanded={panel === "steps"} hint="Tap to log a walk" />}
                        {on("calories") && <MetricCard label="Calories" value={burned} unit={`/ ${config.calories.goalKcal} kcal`} pct={(burned / config.calories.goalKcal) * 100} color="var(--color-steps)" icon={<Flame size={18} fill="currentColor" aria-hidden="true" />} />}
                        {on("hydration") && <MetricCard label="Water" value={glasses} unit={`/ ${goalGlasses} glasses`} pct={(glasses / goalGlasses) * 100} color="var(--color-water)" icon={<Droplet size={18} fill="currentColor" aria-hidden="true" />} onClick={() => run(addWater)} disabled={!isToday || busy} hint="Tap to add a glass" />}
                        {on("sleep") && <MetricCard label="Sleep" value={formatSleep(log.sleepMinutes)} unit={`/ ${config.sleep.goalHours}h goal`} pct={(log.sleepMinutes / (config.sleep.goalHours * 60)) * 100} color="var(--color-sleep)" icon={<Moon size={18} fill="currentColor" aria-hidden="true" />} onClick={() => setPanel((p) => (p === "sleep" ? "" : "sleep"))} expanded={panel === "sleep"} disabled={!isToday} hint="Tap to log sleep" />}
                      </div>
                      {on("steps") && panel === "steps" && <StepsPanel config={config} walks={log.walks} canLog={isToday} busy={busy} onLog={run} />}
                      {on("sleep") && panel === "sleep" && isToday && <SleepPanel goalHours={config.sleep.goalHours} minutes={log.sleepMinutes} busy={busy} onLog={run} />}
                    </div>

                    <div className="dash__col">
                      {on("weekly") && <WeeklyActivity week={week} selected={date} goal={config.steps.goal} />}
                      {on("workout") && workout && <WorkoutBanner workout={workout} gender={gender} done={log.workoutDone} canLog={isToday} busy={busy} onToggle={() => run(() => setWorkout(!log.workoutDone))} />}
                      {on("meals") && groups.length > 0 && <Nutrition config={config} groups={groups} consumed={log.consumed} canLog={isToday} busy={busy} onLog={run} />}
                    </div>
                    {on("tip") && tip && (
                      <aside className="tip dash__tip" aria-label="Today's health tip">
                        <Lightbulb size={26} strokeWidth={1.6} aria-hidden="true" />
                        <div className="min-w-0">
                          <h2 className="tip__title">Today&apos;s Health Tip</h2>
                          <p>{tip}</p>
                        </div>
                        <Leaf size={34} strokeWidth={1.4} aria-hidden="true" />
                      </aside>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
      <BottomNavbar items={NAV} active={tab} onChange={setTab} />
    </div>
  );
}
