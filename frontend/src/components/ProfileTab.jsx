import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AtSign, LogOut, Mail, Phone, Ruler, Scale, Target, UserRound } from "lucide-react";
import PostCard from "./PostCard.jsx";
import { changePassword, getMe, isLoggedIn, logout, updateMe } from "../services/authService.js";
import { getMyCounts, getUserProfile } from "../services/socialService.js";

const bmiOf = (kg, cm) => kg / (cm / 100) ** 2;
const bmiLabel = (b) => (b < 18.5 ? "Underweight" : b < 25 ? "Healthy" : b < 30 ? "Overweight" : "Obese");
const GENDER = { male: "Male", female: "Female", other: "Other" };

function Row({ icon: Icon, label, value }) {
  return (
    <div className="detail-row">
      <span className="detail-row__icon"><Icon size={18} aria-hidden="true" /></span>
      <dt className="detail-row__label">{label}</dt>
      <dd className="detail-row__value">{value || "Not provided"}</dd>
    </div>
  );
}

/** Your own page: identity and counts on top, then Today (your daily numbers), your Posts, and Settings. */
export default function ProfileTab({ onSaved, today }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [counts, setCounts] = useState({ posts: 0, followers: 0, following: 0 });
  const [panel, setPanel] = useState("today"); // today | posts | settings
  const [mine, setMine] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);
  const loggedIn = isLoggedIn();

  useEffect(() => {
    if (!loggedIn) return;
    getMe().then((d) => setUser(d.user)).catch((e) => setError(e.status === 401 ? "Your session has expired. Please log in again." : e.message));
    getMyCounts().then(setCounts).catch(() => {});
  }, [loggedIn]);

  useEffect(() => {
    if (panel === "posts" && user && mine === null) getUserProfile(user.username).then((d) => setMine(d.posts)).catch(() => setMine([]));
  }, [panel, user, mine]);

  function leave() {
    logout();
    navigate("/login");
  }

  if (!loggedIn || error) {
    return (
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true"><UserRound size={26} /></span>
        <h2 className="empty-state__title">{error ? "Please log in again" : "You're not logged in"}</h2>
        <p>{error || "Log in to see and edit your profile."}</p>
        <Link className="btn btn--primary" to="/login" onClick={() => error && logout()}>Log in</Link>
      </div>
    );
  }
  if (!user) return <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>;

  const bmi = bmiOf(user.weightKg, user.heightCm);

  async function save(e) {
    e.preventDefault();
    const f = e.currentTarget;
    setBusy(true);
    setNotice(null);
    try {
      const d = await updateMe({ name: f.name.value, email: f.email.value, age: Number(f.age.value), heightCm: Number(f.height.value), weightKg: Number(f.weight.value) });
      setUser(d.user);
      onSaved?.();
      setNotice({ ok: true, text: "Profile updated." });
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    const f = e.currentTarget;
    if (f.next.value !== f.confirm.value) return setNotice({ ok: false, text: "The new passwords don't match." });
    setBusy(true);
    setNotice(null);
    try {
      await changePassword(f.current.value, f.next.value);
      f.reset();
      setNotice({ ok: true, text: "Password changed." });
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ptab">
      <section className="tile-card ptab__head">
        <span className="profile__avatar ptab__avatar" aria-hidden="true">{user.name[0].toUpperCase()}</span>
        <div className="min-w-0">
          <h2 className="app-heading">{user.name}</h2>
          <p className="text-secondary">@{user.username}</p>
        </div>
      </section>

      <dl className="wtab__stats" aria-label="Your numbers">
        <div className="tile-card"><strong>{counts.posts}</strong><span>Posts</span></div>
        <div className="tile-card"><strong>{counts.followers}</strong><span>Followers</span></div>
        <div className="tile-card"><strong>{counts.following}</strong><span>Following</span></div>
      </dl>

      <div className="tabs ptab__tabs" role="tablist" aria-label="Profile sections">
        {[["today", "Today"], ["posts", "Posts"], ["settings", "Settings"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={panel === id} className={`tab ${panel === id ? "is-active" : ""}`} onClick={() => setPanel(id)}>{label}</button>
        ))}
      </div>

      {panel === "today" && <div className="ptab__today">{today}</div>}

      {panel === "posts" && (
        mine === null ? <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>
          : mine.length === 0 ? <div className="empty-state"><p>You haven&apos;t posted yet. Share an activity from Home.</p><Link className="btn btn--primary" to="/home">Go to Home</Link></div>
            : mine.map((p) => <PostCard key={p.id} post={p} onDeleted={(id) => { setMine((l) => l.filter((x) => x.id !== id)); setCounts((c) => ({ ...c, posts: c.posts - 1 })); }} />)
      )}

      {panel === "settings" && (
        <>
          <section className="wtab__stats" aria-label="Body stats">
            <div className="tile-card"><strong>{user.heightCm}<small> cm</small></strong><span>Height</span></div>
            <div className="tile-card"><strong>{user.weightKg}<small> kg</small></strong><span>Weight</span></div>
            <div className="tile-card"><strong>{bmi.toFixed(1)}</strong><span>BMI · {bmiLabel(bmi)}</span></div>
          </section>

          {notice && <div className={`alert ${notice.ok ? "alert--success" : "alert--danger"}`} role="alert"><p>{notice.text}</p></div>}

          <section className="tile-card" aria-label="Your details">
            <h2 className="app-heading--compact">Your details</h2>
            <dl className="detail-list ptab__list">
              <Row icon={AtSign} label="Username" value={`@${user.username}`} />
              <Row icon={Phone} label="Mobile number" value={user.phone} />
              <Row icon={Mail} label="Email" value={user.email} />
              <Row icon={UserRound} label="Gender · Age" value={`${GENDER[user.gender] ?? user.gender} · ${user.age} years`} />
              <Row icon={Target} label="Focus" value="Fitness" />
            </dl>
          </section>

          <form className="tile-card stack" onSubmit={save} key={user.id + user.name + user.weightKg + user.heightCm}>
            <h2 className="app-heading--compact">Edit profile</h2>
            <label className="field"><span className="field__label">Full name</span><input className="input" name="name" defaultValue={user.name} required minLength={2} maxLength={80} /></label>
            <label className="field"><span className="field__label">Email (optional)</span><input className="input" name="email" type="email" defaultValue={user.email} /></label>
            <div className="form-row">
              <label className="field"><span className="field__label">Age</span><input className="input" name="age" type="number" min="5" max="120" defaultValue={user.age} required inputMode="numeric" /></label>
              <label className="field"><span className="field__label"><Ruler size={14} aria-hidden="true" /> Height (cm)</span><input className="input" name="height" type="number" min="50" max="250" step="0.1" defaultValue={user.heightCm} required inputMode="decimal" /></label>
              <label className="field"><span className="field__label"><Scale size={14} aria-hidden="true" /> Weight (kg)</span><input className="input" name="weight" type="number" min="20" max="300" step="0.1" defaultValue={user.weightKg} required inputMode="decimal" /></label>
            </div>
            <button className={`btn btn--primary ${busy ? "is-loading" : ""}`} disabled={busy}>Save changes</button>
            <p className="text-caption">Username, mobile number and gender can&apos;t be changed here.</p>
          </form>

          <details className="tile-card manual">
            <summary>Change password</summary>
            <form className="stack" onSubmit={savePassword}>
              <label className="field"><span className="field__label">Current password</span><input className="input" name="current" type="password" autoComplete="current-password" required /></label>
              <label className="field"><span className="field__label">New password</span><input className="input" name="next" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
              <label className="field"><span className="field__label">Confirm new password</span><input className="input" name="confirm" type="password" autoComplete="new-password" required /></label>
              <button className="btn btn--secondary" disabled={busy}>Update password</button>
            </form>
          </details>

          <button type="button" className="btn btn--outline btn--block" onClick={leave}><LogOut size={18} aria-hidden="true" /> Log out</button>
        </>
      )}
    </div>
  );
}
