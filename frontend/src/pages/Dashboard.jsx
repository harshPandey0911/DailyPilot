import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight, Bell, CalendarDays, Leaf, Lightbulb, Check, ChevronLeft, ChevronRight, Droplet, Dumbbell, Flame, Footprints, Moon, Plus, Zap,
} from "lucide-react";
import BottomNavbar from "../components/BottomNavbar.jsx";
import WorkoutArt from "../components/WorkoutArt.jsx";
import ActivityTab from "../components/ActivityTab.jsx";
import NotificationsTab from "../components/NotificationsTab.jsx";
import ProfileTab from "../components/ProfileTab.jsx";
import FeedTab from "../components/FeedTab.jsx";
import { buildReminders } from "../utils/reminders.js";
import { useActivityTracker } from "../hooks/useActivityTracker.js";
import { BellIcon, FitnessIcon, HomeIcon, PersonIcon, PinIcon, ScanIcon } from "../components/NavIcons.jsx";
import { addActivity, removeFood, addWalk, addWater, getDashboard, setMeal, setSleep, setWorkout, today, toISO } from "../services/dashboardService.js";
import { loadDraft } from "../services/profileDraft.js";

// Bottom bar: Scan sits in the middle. Notifications live behind the header bell.
const NAV = [
  { label: "Home", path: "/home", Icon: HomeIcon },
  { label: "Workout", path: "/workout", Icon: FitnessIcon },
  { label: "Scan", path: "/scan", Icon: ScanIcon },
  { label: "Activity", path: "/activity", Icon: PinIcon },
  { label: "Profile", path: "/profile", Icon: PersonIcon },
];
const NOTIFICATIONS = { label: "Notifications", path: "/notifications", Icon: BellIcon };
const TABS = [...NAV, NOTIFICATIONS]; // every page of this layout
const SIDE = [NAV[0], NAV[1], NAV[2], NAV[3], NOTIFICATIONS, NAV[4]]; // desktop sidebar keeps Notifications

const parseDate = (iso) => new Date(`${iso}T00:00:00`);
const addDays = (iso, n) => {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

const Sidebar = ({ active, onChange }) => (
  <nav className="sidebar" aria-label="Primary">
    {SIDE.map((n) => (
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
                {canLog && m.custom && <button type="button" className="btn btn--sm btn--outline" disabled={busy} onClick={() => onLog(() => removeFood(m.id))}>Remove</button>}
                {canLog && !m.custom && (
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

function WorkoutBanner({ workout, gender, done, running, canLog, busy, onToggle }) {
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
            {done ? <><Check size={14} /> Completed</> : running ? <>In progress <ArrowRight size={14} /></> : <>Start<span className="wbanner__more"> Workout</span> <ArrowRight size={14} /></>}
          </button>
        ) : <span className="badge badge--neutral">{done ? "Done" : "Missed"}</span>}
      </div>
    </section>
  );
}

function Nutrition({ config, groups, allMeals, consumed, canLog, busy, onLog }) {
  const [all, setAll] = useState(false);
  const eaten = allMeals.filter((m) => consumed.includes(m.id));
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

const clock2 = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

/** Live workout: timer, calories at the plan's own rate (kcal / planned minutes), exercise checklist. */
function WorkoutSession({ workout, startedAt, busy, onFinish, onCancel }) {
  const [now, setNow] = useState(Date.now());
  const [ticked, setTicked] = useState([]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000));
  const minutes = sec / 60;
  const kcal = Math.round((workout.kcal / workout.minutes) * minutes);
  return (
    <section className="tile-card session" aria-label="Workout in progress">
      <p className="text-meta">In progress · {workout.title}</p>
      <p className="session__time" role="timer" aria-live="off">{clock2(sec)}</p>
      <progress className="meter" value={clampPct((minutes / workout.minutes) * 100)} max="100" aria-label="Workout progress" />
      <dl className="session__stats">
        <div><dt>Burned</dt><dd>{kcal} <small>kcal</small></dd></div>
        <div><dt>Planned</dt><dd>{workout.minutes} <small>min</small></dd></div>
        <div><dt>Done</dt><dd>{ticked.length}<small> / {workout.exercises.length}</small></dd></div>
      </dl>
      {workout.exercises.length > 0 && (
        <ul className="session__ex" role="list">
          {workout.exercises.map((x, i) => (
            <li key={i}>
              <label className="check"><input type="checkbox" checked={ticked.includes(i)} onChange={() => setTicked((t) => (t.includes(i) ? t.filter((n) => n !== i) : [...t, i]))} /><span>{x.replace(":", " ·")}</span></label>
            </li>
          ))}
        </ul>
      )}
      <div className="session__actions">
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => onFinish(Math.max(1, Math.round(minutes)))}>Finish &amp; save</button>
        <button type="button" className="btn btn--outline" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

const workoutFor = (config, dateISO) => {
  const wd = parseDate(dateISO).getDay();
  return config.workouts.find((w) => w.day === wd) ?? config.workouts.find((w) => w.day === -1) ?? null;
};

function WorkoutTab({ config, week, date, log, gender, isToday, busy, session, onStart, onFinish, onCancel, onUndo }) {
  const today0 = workoutFor(config, date);
  const plan = week.map((d) => ({ ...d, workout: workoutFor(config, d.date) }));
  const planned = plan.filter((d) => d.workout);
  const done = planned.filter((d) => d.date === date ? log.workoutDone : d.workoutDone);
  // real minutes/calories of finished workouts; older entries without them fall back to the plan
  const actual = (d, key) => ((d.date === date ? log : d)[key === "minutes" ? "workoutMinutes" : "workoutKcal"]) || d.workout[key];
  const sum = (key) => done.reduce((s, d) => s + actual(d, key), 0);
  const running = Boolean(session) && isToday && !log.workoutDone && today0;
  return (
    <div className="wtab">
      {running && <WorkoutSession workout={today0} startedAt={session.startedAt} busy={busy} onFinish={onFinish} onCancel={onCancel} />}
      {today0 ? <WorkoutBanner workout={today0} gender={gender} done={log.workoutDone} running={Boolean(running)} canLog={isToday} busy={busy} onToggle={onStart} /> : (
        <section className="tile-card"><p className="empty-state__title">Rest day</p><p className="text-caption">No workout planned for this day.</p></section>
      )}

      {isToday && log.workoutDone && <button type="button" className="link-btn wtab__undo" disabled={busy} onClick={onUndo}>Undo completed workout</button>}
      <section className="wtab__stats" aria-label="This week">
        <div className="tile-card"><strong>{done.length}<small> / {planned.length}</small></strong><span>Workouts done</span></div>
        <div className="tile-card"><strong>{sum("minutes")}<small> min</small></strong><span>Time trained</span></div>
        <div className="tile-card"><strong>{sum("kcal")}<small> kcal</small></strong><span>Burned</span></div>
      </section>

      {today0 && today0.exercises.length > 0 && (
        <section className="tile-card" aria-label="Exercises">
          <h2 className="app-heading--compact">Today&apos;s exercises</h2>
          <ol className="exlist">
            {today0.exercises.map((x, i) => {
              const [name, ...rest] = x.split(":");
              return <li key={i}><span className="exlist__n">{i + 1}</span><span className="flex-1">{name.trim()}</span>{rest.length > 0 && <span className="text-caption">{rest.join(":").trim()}</span>}</li>;
            })}
          </ol>
        </section>
      )}

      <section className="tile-card" aria-label="Weekly plan">
        <h2 className="app-heading--compact">This week&apos;s plan</h2>
        <ul className="plan" role="list">
          {plan.map((d) => {
            const finished = d.date === date ? log.workoutDone : d.workoutDone;
            return (
              <li key={d.date} className={d.date === date ? "is-today" : ""}>
                <span className="plan__day"><span>{parseDate(d.date).toLocaleDateString(undefined, { weekday: "short" })}</span><strong>{d.date.slice(8)}</strong></span>
                <span className="flex-1 min-w-0">
                  <span className="plan__title">{d.workout ? d.workout.title : "Rest day"}</span>
                  {d.workout && <span className="text-caption">{d.workout.minutes} min · {d.workout.kcal} kcal · {d.workout.intensity}</span>}
                </span>
                {d.workout && <span className={`plan__check ${finished ? "is-done" : ""}`} aria-label={finished ? "Done" : "Not done"}>{finished && <Check size={14} />}</span>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export default function Dashboard() {
  // The tab is the URL: /home, /workout, /activity, /notifications, /profile (back button works)
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = TABS.find((n) => pathname.startsWith(n.path))?.label ?? "Home";
  const setTab = (label) => navigate(TABS.find((n) => n.label === label).path);
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem("dp_workout_session"));
      return s && s.date === today() ? s : null; // a session never carries over to another day
    } catch {
      return null;
    }
  });
  const tracker = useActivityTracker(); // keeps tracking while the user moves between tabs
  const [, refreshName] = useReducer((n) => n + 1, 0); // re-reads the saved name after a profile edit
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
    const timer = setInterval(refresh, 60_000); // picks up admin changes without a manual reload
    return () => { document.removeEventListener("visibilitychange", refresh); clearInterval(timer); };
  }, [run, date]);

  const endSession = () => { localStorage.removeItem("dp_workout_session"); setSession(null); };
  const startWorkout = () => {
    if (isToday && !log?.workoutDone && !session) {
      const s = { date: today(), startedAt: Date.now() };
      localStorage.setItem("dp_workout_session", JSON.stringify(s));
      setSession(s);
    }
    setTab("Workout");
  };
  const finishWorkout = async (minutes) => { if (await run(() => setWorkout(true, minutes))) endSession(); };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning!" : hour < 17 ? "Good afternoon!" : "Good evening!";
  const { config, log, activeDays = [], week = [] } = data ?? {};
  const gender = localStorage.getItem("dp_gender") || loadDraft()?.gender || "female";
  const on = (k) => config.sections[k] !== false;
  const isToday = date === today();
  const weekday = parseDate(date).getDay();
  const workout = config?.workouts.find((w) => w.day === weekday) ?? config?.workouts.find((w) => w.day === -1);
  const steps = log?.walks.reduce((s, w) => s + w.steps, 0) ?? 0;
  const burned = config ? Math.round(steps * config.steps.kcalPerStep + log.workoutKcal) : 0;
  const glasses = config ? Math.round(log.waterMl / config.hydration.stepMl) : 0;
  const goalGlasses = config ? Math.round(config.hydration.goalMl / config.hydration.stepMl) : 0;
  // food the user scanned or typed counts as eaten and shows under its meal (Breakfast, Lunch...)
  const added = (log?.addedMeals ?? []).map((m) => ({ ...m, imageUrl: "", description: m.source === "scan" ? "Scanned" : "Added by you", recipe: "", custom: true }));
  const allMeals = config ? [...config.meals, ...added] : [];
  const consumedAll = [...(log?.consumed ?? []), ...added.map((m) => m.id)];
  const groups = config ? Object.entries(allMeals.reduce((acc, m) => ({ ...acc, [m.label]: [...(acc[m.label] ?? []), m] }), {}))
    .sort(([, a], [, b]) => a[0].time.localeCompare(b[0].time)) : [];
  const tip = config?.quotes.length ? config.quotes[Math.floor(parseDate(date).getTime() / 86_400_000) % config.quotes.length] : "";
  const clock = new Date().toTimeString().slice(0, 5);
  const reminders = config ? buildReminders({ config, log, steps, glasses, goalGlasses, workout, streak: data.streak, isToday }) : [];
  const due = reminders.length > 0;
  const runReminder = (action) => {
    if (action.type === "meal") run(() => setMeal(action.mealId, true));
    else if (action.type === "water") run(addWater);
    else if (action.type === "workout") setTab("Workout");
    else if (action.type === "sleep") { setPanel("sleep"); setTab("Profile"); }
  };
  // what the user can share from Home: their own saved activities, finished workout and streak
  const share = { date, activities: log?.activities ?? [], workoutDone: Boolean(log?.workoutDone), workoutMinutes: log?.workoutMinutes ?? 0, workoutKcal: log?.workoutKcal ?? 0, streak: data?.streak ?? 0 };
  const todayView = (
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
                      {on("workout") && workout && <WorkoutBanner workout={workout} gender={gender} done={log.workoutDone} running={Boolean(session) && isToday && !log.workoutDone} canLog={isToday} busy={busy} onToggle={startWorkout} />}
                      {on("meals") && groups.length > 0 && <Nutrition config={config} groups={groups} allMeals={allMeals} consumed={consumedAll} canLog={isToday} busy={busy} onLog={run} />}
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
  );
  const TabIcon = TABS.find((n) => n.label === tab).Icon;

  return (
    <div className="app-shell dashboard">
      <div className="app-body">
        <Sidebar active={tab} onChange={setTab} />
        <main className="app-main">
          <div className="container dash">
            {tab !== "Home" && (
            <header className="profile">
              <span className="profile__avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
              <div className="flex-1">
                <p className="text-secondary">{greeting}</p>
                <h1 className="profile__name">{name}</h1>
              </div>
              <button type="button" className="round-btn" aria-label="Go to calendar" onClick={() => { setTab("Profile"); requestAnimationFrame(() => calendarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })); }}>
                <CalendarDays size={20} />
              </button>
              <button type="button" className="round-btn" aria-label={due ? `Notifications: ${reminders.length} new` : "Notifications"} onClick={() => setTab("Notifications")}>
                <Bell size={20} />{due && <span className="round-btn__dot" />}
              </button>
            </header>
            )}

            {tab === "Workout" ? (
              data ? <WorkoutTab config={config} week={week} date={date} log={log} gender={gender} isToday={isToday} busy={busy} session={session} onStart={startWorkout} onFinish={finishWorkout} onCancel={endSession} onUndo={() => run(() => setWorkout(false))} /> : <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>
            ) : tab === "Activity" ? (
              data ? <ActivityTab config={config} activities={log.activities ?? []} isToday={isToday} busy={busy} tracker={tracker} onSave={(a) => run(() => addActivity(a))} /> : <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>
            ) : tab === "Notifications" ? (
              data ? <NotificationsTab reminders={reminders} busy={busy} onAction={runReminder} /> : <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>
            ) : tab === "Profile" ? (
              <ProfileTab onSaved={refreshName} today={todayView} />
            ) : tab !== "Home" ? (
              <div className="empty-state">
                <span className="empty-state__icon"><TabIcon aria-hidden="true" /></span>
                <h2 className="empty-state__title">{tab}</h2>
                <p>This section is coming soon.</p>
              </div>
            ) : (
              <FeedTab share={share} unread={reminders.length} onNotifications={() => setTab("Notifications")} />
            )}
          </div>
        </main>
      </div>
      <BottomNavbar items={NAV} active={tab} onChange={setTab} />
    </div>
  );
}
