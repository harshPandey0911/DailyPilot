import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PostCard, { Avatar } from "../components/PostCard.jsx";
import { isLoggedIn } from "../services/authService.js";
import { getUserProfile, toggleFollow } from "../services/socialService.js";

/** Another person's page: counts, a Follow button and their posts. */
export default function UserProfile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) return undefined;
    let alive = true;
    setData(null);
    getUserProfile(username).then((d) => alive && setData(d)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [username]);

  async function follow() {
    setBusy(true);
    try {
      const r = await toggleFollow(username);
      setData((d) => ({ ...d, user: { ...d.user, iFollow: r.following, followers: r.followers } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const back = <button type="button" className="round-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft size={20} /></button>;

  if (!isLoggedIn()) {
    return <main className="container userpage"><div className="empty-state"><h1 className="empty-state__title">Log in to see profiles</h1><Link className="btn btn--primary" to="/login">Log in</Link></div></main>;
  }
  const u = data?.user;
  return (
    <main className="container userpage">
      <header className="userpage__top">{back}<h1 className="scan__title">{u ? `@${u.username}` : "Profile"}</h1><span className="userpage__space" /></header>
      {error && <div className="alert alert--danger" role="alert"><p>{error}</p></div>}
      {!data && !error && <div className="loading-overlay"><span className="spinner" role="status" aria-label="Loading" /></div>}
      {u && (
        <>
          <section className="tile-card userpage__head">
            <Avatar name={u.name} size="lg" />
            <div className="flex-1 min-w-0"><h2 className="app-heading">{u.name}</h2><p className="text-secondary">@{u.username}</p></div>
            {u.isMe ? <Link className="btn btn--outline btn--sm" to="/profile">Your profile</Link>
              : <button type="button" className={`btn btn--sm ${u.iFollow ? "btn--outline" : "btn--primary"}`} disabled={busy} onClick={follow}>{u.iFollow ? "Following" : "Follow"}</button>}
          </section>
          <dl className="wtab__stats">
            <div className="tile-card"><strong>{u.posts}</strong><span>Posts</span></div>
            <div className="tile-card"><strong>{u.followers}</strong><span>Followers</span></div>
            <div className="tile-card"><strong>{u.following}</strong><span>Following</span></div>
          </dl>
          {data.posts.length === 0 ? <div className="empty-state"><p>No posts yet.</p></div> : data.posts.map((p) => <PostCard key={p.id} post={p} />)}
        </>
      )}
    </main>
  );
}
