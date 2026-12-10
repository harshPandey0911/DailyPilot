import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { Avatar } from "../components/PostCard.jsx";
import { isLoggedIn } from "../services/authService.js";
import { searchPeople, toggleFollow } from "../services/socialService.js";

/** Find people by name or username and follow them. */
export default function SearchPeople() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState("");
  const loggedIn = isLoggedIn();

  useEffect(() => {
    if (!loggedIn) return undefined;
    if (q.trim().length < 2) { setPeople(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      searchPeople(q.trim()).then((d) => alive && (setPeople(d.people), setError(""))).catch((e) => alive && setError(e.message));
    }, 300); // wait for a pause in typing
    return () => { alive = false; clearTimeout(t); };
  }, [q, loggedIn]);

  async function follow(person) {
    setPeople((l) => l.map((x) => (x.username === person.username ? { ...x, iFollow: !x.iFollow } : x)));
    try {
      const r = await toggleFollow(person.username);
      setPeople((l) => l.map((x) => (x.username === person.username ? { ...x, iFollow: r.following } : x)));
    } catch (err) {
      setError(err.message);
    }
  }

  if (!loggedIn) {
    return <main className="container userpage"><div className="empty-state"><h1 className="empty-state__title">Log in to search</h1><Link className="btn btn--primary" to="/login">Log in</Link></div></main>;
  }
  return (
    <main className="container userpage">
      <header className="userpage__top">
        <button type="button" className="round-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft size={20} /></button>
        <h1 className="scan__title">Find people</h1>
        <span className="userpage__space" />
      </header>
      <div className="search">
        <Search className="search__icon" size={18} aria-hidden="true" />
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or username" aria-label="Search people" autoFocus autoComplete="off" />
      </div>
      {error && <div className="alert alert--danger" role="alert"><p>{error}</p></div>}
      {people === null && !error && <p className="text-secondary text-center">Type at least 2 letters.</p>}
      {people && people.length === 0 && <div className="empty-state"><p>No one found for &ldquo;{q.trim()}&rdquo;.</p></div>}
      {people && people.length > 0 && (
        <ul className="plist" role="list">
          {people.map((p) => (
            <li key={p.id}>
              <button type="button" className="plist__who" onClick={() => navigate(`/u/${p.username}`)}>
                <Avatar name={p.name} />
                <span className="min-w-0"><strong className="truncate">{p.name}</strong><span className="text-caption truncate">@{p.username}</span></span>
              </button>
              <button type="button" className={`btn btn--sm ${p.iFollow ? "btn--outline" : "btn--primary"}`} onClick={() => follow(p)}>{p.iFollow ? "Following" : "Follow"}</button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
