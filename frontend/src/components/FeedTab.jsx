import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Plus, Search, Users } from "lucide-react";
import logo from "../assets/DailyPilot Logo.png";
import PostCard, { Avatar } from "./PostCard.jsx";
import PostComposer from "./PostComposer.jsx";
import { isLoggedIn } from "../services/authService.js";
import { getFeed, getSuggestions, toggleFollow } from "../services/socialService.js";

function Suggestions({ people, onFollow }) {
  const navigate = useNavigate();
  if (people.length === 0) return null;
  return (
    <section className="suggest" aria-label="Suggested people to follow">
      <h2 className="app-heading--compact"><Users size={16} aria-hidden="true" /> Suggested for you</h2>
      <ul role="list">
        {people.map((p) => (
          <li key={p.id} className="tile-card">
            <button type="button" className="suggest__who" onClick={() => navigate(`/u/${p.username}`)}>
              <Avatar name={p.name} size="lg" />
              <strong className="truncate">{p.name}</strong>
              <span className="text-caption truncate">@{p.username}</span>
              <span className="text-caption">{p.followers} follower{p.followers === 1 ? "" : "s"} · {p.posts} post{p.posts === 1 ? "" : "s"}</span>
            </button>
            <button type="button" className="btn btn--primary btn--sm btn--block" onClick={() => onFollow(p)}>Follow</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Home: a feed of what the people you follow shared, plus Discover for everyone. */
export default function FeedTab({ share, unread = 0, onNotifications }) {
  const [scope, setScope] = useState("following"); // following | all
  const [posts, setPosts] = useState(null);
  const [next, setNext] = useState(null);
  const [people, setPeople] = useState([]);
  const [error, setError] = useState("");
  const [composing, setComposing] = useState(false);
  const [more, setMore] = useState(false);
  const loggedIn = isLoggedIn();

  const load = useCallback(async () => {
    setPosts(null);
    setError("");
    try {
      const [f, s] = await Promise.all([getFeed(scope), getSuggestions()]);
      setPosts(f.posts);
      setNext(f.next);
      setPeople(s.people);
    } catch (err) {
      setError(err.status === 401 ? "Your session has expired. Please log in again." : err.message);
      setPosts([]);
    }
  }, [scope]);

  useEffect(() => { if (loggedIn) load(); }, [loggedIn, load]);

  async function loadMore() {
    setMore(true);
    try {
      const f = await getFeed(scope, next);
      setPosts((p) => [...p, ...f.posts]);
      setNext(f.next);
    } catch (err) {
      setError(err.message);
    } finally {
      setMore(false);
    }
  }

  async function follow(person) {
    setPeople((l) => l.filter((x) => x.id !== person.id));
    try {
      await toggleFollow(person.username);
      if (scope === "following") load(); // their posts join the feed
    } catch (err) {
      setError(err.message);
    }
  }

  const bar = (
    <header className="feedbar">
      <img className="feedbar__logo" src={logo} alt="DailyPilot" draggable="false" />
      <span className="flex-1" />
      {loggedIn && <button type="button" className="feedbar__btn" onClick={() => setComposing(true)} aria-label="Share an activity or post"><Plus size={28} strokeWidth={1.8} /></button>}
      <Link className="feedbar__btn" to="/search" aria-label="Search people"><Search size={26} strokeWidth={1.8} /></Link>
      <button type="button" className="feedbar__btn" onClick={onNotifications} aria-label={unread > 0 ? `Notifications: ${unread} new` : "Notifications"}>
        <Bell size={26} strokeWidth={1.8} />{unread > 0 && <span className="feedbar__dot" />}
      </button>
    </header>
  );

  if (!loggedIn) {
    return (
      <>
      {bar}
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true"><Users size={26} /></span>
        <h2 className="empty-state__title">Log in to see your feed</h2>
        <p>See what your friends are up to, give kudos and share your own activities.</p>
        <Link className="btn btn--primary" to="/login">Log in</Link>
      </div>
      </>
    );
  }

  return (
    <div className="feed">
      {bar}
      <div className="tabs feed__scope" role="tablist" aria-label="Feed">
        {[["following", "Following"], ["all", "Discover"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={scope === id} className={`tab ${scope === id ? "is-active" : ""}`} onClick={() => setScope(id)}>{label}</button>
        ))}
      </div>

      {error && <div className="alert alert--danger" role="alert"><p className="flex-1">{error}</p><button className="btn btn--outline btn--sm" onClick={load}>Retry</button></div>}
      {posts === null && !error && <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading feed" /></div>}

      {posts && posts.length === 0 && !error && (
        <div className="empty-state">
          <h2 className="empty-state__title">{scope === "following" ? "Your feed is quiet" : "Nothing here yet"}</h2>
          <p>{scope === "following" ? "Follow people to see their activities here, or share your own." : "Be the first to share something."}</p>
          {scope === "following" && <button type="button" className="btn btn--outline" onClick={() => setScope("all")}>Browse Discover</button>}
        </div>
      )}

      {posts && posts.map((p, i) => (
        <div key={p.id} className="feed__item">
          <PostCard post={p} onDeleted={(id) => setPosts((l) => l.filter((x) => x.id !== id))} />
          {i === 1 && <Suggestions people={people} onFollow={follow} />}
        </div>
      ))}
      {posts && posts.length < 2 && <Suggestions people={people} onFollow={follow} />}

      {next && <button type="button" className={`btn btn--outline btn--block ${more ? "is-loading" : ""}`} onClick={loadMore} disabled={more}>Load more</button>}

      {composing && <PostComposer share={share} onClose={() => setComposing(false)} onPosted={(post) => { setComposing(false); setScope("following"); setPosts((l) => [post, ...(scope === "following" ? l ?? [] : [])]); if (scope !== "following") load(); }} />}
    </div>
  );
}
