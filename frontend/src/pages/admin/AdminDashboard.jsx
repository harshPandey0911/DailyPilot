import { useEffect, useState } from "react";
import { adminLogin, adminLogout, adminToken, getAdminConfig, saveAdminConfig } from "../../services/dashboardService.js";

const DAYS = ["Every day", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const newId = () => `i${Date.now().toString(36)}`;

// [key, label, type]
const MEAL_FIELDS = [
  ["label", "Meal type (same type shares one card)"], ["time", "Time", "time"], ["title", "Title"], ["description", "Description"],
  ["kcal", "Calories", "number"], ["protein", "Protein (g)", "number"], ["carbs", "Carbs (g)", "number"], ["fat", "Fat (g)", "number"],
  ["imageUrl", "Image URL", "url"], ["recipe", "Recipe", "textarea"],
];
const WORKOUT_FIELDS = [["title", "Title"], ["day", "Day", "day"], ["minutes", "Minutes", "number"], ["kcal", "Calories", "number"], ["intensity", "Level (e.g. Beginner)"], ["imageUrlFemale", "Photo for women (optional)", "url"], ["imageUrlMale", "Photo for men (optional)", "url"], ["imageUrl", "Photo for everyone (optional)", "url"], ["exercises", "Exercises (one per line, e.g. Squats: 3 x 15)", "lines"]];

function Field({ label, type = "text", value, onChange }) {
  const lines = type === "lines";
  const common = { value: lines ? (value ?? []).join("\n") : value, onChange: (e) => onChange(lines ? e.target.value.split("\n") : e.target.value) };
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {type === "textarea" || lines ? <textarea className="textarea" {...common} />
        : type === "day" ? <select className="select" {...common}>{DAYS.map((d, i) => <option key={d} value={i - 1}>{d}</option>)}</select>
        : <input className="input" type={type} step="any" {...common} />}
    </label>
  );
}

function ListEditor({ title, items, fields, blank, onChange }) {
  const update = (i, key, v) => onChange(items.map((item, n) => (n === i ? { ...item, [key]: v } : item)));
  return (
    <section className="stack">
      <h2>{title}</h2>
      {items.map((item, i) => (
        <div key={item.id} className="card stack">
          <div className="form-row">
            {fields.map(([key, label, type]) => <Field key={key} label={label} type={type} value={item[key]} onChange={(v) => update(i, key, v)} />)}
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange(items.filter((_, n) => n !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn btn--outline" onClick={() => onChange([...items, { ...blank, id: newId() }])}>+ Add</button>
    </section>
  );
}

export default function AdminDashboard() {
  const [authed, setAuthed] = useState(() => Boolean(adminToken()));
  const [config, setConfig] = useState(null);
  const [quotes, setQuotes] = useState("");
  const [announcements, setAnnouncements] = useState("");
  const [message, setMessage] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);

  const fail = (err) => {
    if (err.status === 401 && adminToken()) { adminLogout(); setAuthed(false); }
    setMessage({ ok: false, text: err.message });
  };
  const show = (c) => { setConfig(c); setQuotes(c.quotes.join("\n")); setAnnouncements((c.announcements ?? []).join("\n")); };

  useEffect(() => {
    if (authed) getAdminConfig().then(show).catch(fail);
  }, [authed]);

  async function login(e) {
    e.preventDefault();
    const { email, password } = e.currentTarget;
    setBusy(true);
    try {
      await adminLogin(email.value, password.value);
      setMessage(null);
      setAuthed(true);
    } catch (err) { fail(err); } finally { setBusy(false); }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      show(await saveAdminConfig({ ...config, quotes: quotes.split("\n"), announcements: announcements.split("\n") }));
      setMessage({ ok: true, text: "Saved. Users see this on their next refresh." });
    } catch (err) { fail(err); } finally { setBusy(false); }
  }

  const set = (group, key, v) => setConfig((c) => ({ ...c, [group]: { ...c[group], [key]: v } }));
  const notice = message && <div className={`alert ${message.ok ? "alert--success" : "alert--danger"}`} role="alert"><p>{message.text}</p></div>;

  if (!authed) {
    return (
      <main className="container container--narrow page">
        <form className="card stack" onSubmit={login}>
          <h1>Admin login</h1>
          {notice}
          <label className="field"><span className="field__label">Email</span><input className="input" name="email" type="email" autoComplete="username" required /></label>
          <label className="field"><span className="field__label">Password</span><input className="input" name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn btn--primary" disabled={busy}>Log in</button>
        </form>
      </main>
    );
  }

  return (
    <main className="container container--narrow page">
      <header className="page-header">
        <h1>Dashboard content</h1>
        <div className="page-header__actions">
          <a className="btn btn--outline" href="/home" target="_blank" rel="noreferrer">View dashboard</a>
          <button className="btn btn--ghost" onClick={() => { adminLogout(); setAuthed(false); setConfig(null); setMessage(null); }}>Log out</button>
        </div>
      </header>
      {!config ? notice || <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div> : (
        <form className="stack stack--lg" onSubmit={save} noValidate>
          <section className="card stack">
            <h2>General</h2>
            <Field label="Progress card badge" value={config.heroBadge} onChange={(v) => setConfig({ ...config, heroBadge: v })} />
            <Field label="Progress card title" value={config.heroTitle} onChange={(v) => setConfig({ ...config, heroTitle: v })} />
            <div className="cluster">
              {Object.keys(config.sections).map((k) => (
                <label key={k} className="check"><input type="checkbox" checked={config.sections[k]} onChange={(e) => set("sections", k, e.target.checked)} /><span>Show {k}</span></label>
              ))}
            </div>
            <div className="form-row">
              <Field label="Step goal" type="number" value={config.steps.goal} onChange={(v) => set("steps", "goal", v)} />
              <Field label="Stride length (m)" type="number" value={config.steps.strideM} onChange={(v) => set("steps", "strideM", v)} />
              <Field label="Calories per step" type="number" value={config.steps.kcalPerStep} onChange={(v) => set("steps", "kcalPerStep", v)} />
              <Field label="Calories burned goal (kcal)" type="number" value={config.calories.goalKcal} onChange={(v) => set("calories", "goalKcal", v)} />
              <Field label="Sleep goal (hours)" type="number" value={config.sleep.goalHours} onChange={(v) => set("sleep", "goalHours", v)} />
              <Field label="Nutrition goal (kcal)" type="number" value={config.nutrition.goalKcal} onChange={(v) => set("nutrition", "goalKcal", v)} />
              <Field label="Walk: calories per km" type="number" value={config.activity.kcalPerKm.walk} onChange={(v) => setConfig({ ...config, activity: { kcalPerKm: { ...config.activity.kcalPerKm, walk: v } } })} />
              <Field label="Run: calories per km" type="number" value={config.activity.kcalPerKm.run} onChange={(v) => setConfig({ ...config, activity: { kcalPerKm: { ...config.activity.kcalPerKm, run: v } } })} />
              <Field label="Cycle: calories per km" type="number" value={config.activity.kcalPerKm.cycle} onChange={(v) => setConfig({ ...config, activity: { kcalPerKm: { ...config.activity.kcalPerKm, cycle: v } } })} />
              <Field label="Water goal (ml)" type="number" value={config.hydration.goalMl} onChange={(v) => set("hydration", "goalMl", v)} />
              <Field label="Water button (ml)" type="number" value={config.hydration.stepMl} onChange={(v) => set("hydration", "stepMl", v)} />
            </div>
          </section>
          <ListEditor title="Meals" items={config.meals} fields={MEAL_FIELDS} onChange={(meals) => setConfig({ ...config, meals })}
            blank={{ label: "Upcoming Meal", time: "09:00", title: "", description: "", kcal: 0, protein: 0, carbs: 0, fat: 0, imageUrl: "", recipe: "" }} />
          <ListEditor title="Workouts" items={config.workouts} fields={WORKOUT_FIELDS} onChange={(workouts) => setConfig({ ...config, workouts })}
            blank={{ day: -1, title: "", minutes: 30, kcal: 200, intensity: "Beginner", imageUrl: "", imageUrlFemale: "", imageUrlMale: "", exercises: [] }} />
          <section className="card"><Field label="Announcements shown in every user's Notifications (one per line)" type="textarea" value={announcements} onChange={setAnnouncements} /></section>
          <section className="card"><Field label="Health tips (one per line, one shown per day)" type="textarea" value={quotes} onChange={setQuotes} /></section>
          {notice}
          <button className={`btn btn--primary btn--lg ${busy ? "is-loading" : ""}`} disabled={busy}>Save changes</button>
        </form>
      )}
    </main>
  );
}
