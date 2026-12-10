import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bike, Dumbbell, Flame, Footprints, MessageSquare, MoreHorizontal, Share2, ThumbsUp, Trash2, Trophy, Zap } from "lucide-react";
import RealMap from "./RealMap.jsx";
import { addComment, deleteComment, deletePost, getComments, toggleLike } from "../services/socialService.js";
import { clockTime, timeAgo } from "../utils/time.js";

const ICON = { walk: Footprints, run: Zap, cycle: Bike, workout: Dumbbell, streak: Trophy };
const NAME = { walk: "Walk", run: "Run", cycle: "Ride" };

function titleOf(p) {
  if (p.kind === "activity") {
    const h = new Date(p.createdAt).getHours();
    return `${h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 21 ? "Evening" : "Night"} ${NAME[p.stats.type] ?? "Activity"}`;
  }
  if (p.kind === "workout") return p.stats.title;
  return "";
}

function statsOf(p) {
  const s = p.stats;
  if (p.kind === "activity") {
    const km = s.distanceM / 1000;
    const secPerKm = s.minutes * 60 / (km || 1);
    const pace = s.type === "cycle" ? [`${(km / (s.minutes / 60 || 1)).toFixed(1)} km/h`, "Speed"] : [`${Math.floor(secPerKm / 60)}:${String(Math.round(secPerKm % 60) % 60).padStart(2, "0")} /km`, "Pace"];
    return [[`${km.toFixed(2)} km`, "Distance"], pace, [clockTime(s.minutes), "Time"]];
  }
  if (p.kind === "workout") return [[clockTime(s.minutes), "Time"], [`${s.kcal} kcal`, "Burned"]];
  return [];
}

export function Avatar({ name, size = "md" }) {
  return <span className={`avatar avatar--${size}`} aria-hidden="true">{(name?.[0] ?? "?").toUpperCase()}</span>;
}

function Comments({ postId, onCount }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getComments(postId).then((d) => alive && setList(d.comments)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [postId]);

  async function send(e) {
    e.preventDefault();
    const f = e.currentTarget;
    const text = f.text.value.trim();
    if (!text) return;
    setBusy(true);
    try {
      const d = await addComment(postId, text);
      setList((l) => [...(l ?? []), d.comment]);
      onCount(d.comments);
      f.reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(c) {
    try {
      const d = await deleteComment(c.id);
      setList((l) => l.filter((x) => x.id !== c.id));
      onCount(d.comments);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="comments">
      {list === null && !error && <span className="spinner" role="status" aria-label="Loading comments" />}
      {error && <p className="field__error" role="alert">{error}</p>}
      <ul role="list">
        {(list ?? []).map((c) => (
          <li key={c.id}>
            <Avatar name={c.user.name} size="sm" />
            <div className="flex-1 min-w-0"><p><strong>{c.user.name}</strong> <span className="text-caption">{timeAgo(c.createdAt)}</span></p><p>{c.text}</p></div>
            {c.mine && <button type="button" className="round-btn round-btn--soft" onClick={() => remove(c)} aria-label="Delete comment"><Trash2 size={14} /></button>}
          </li>
        ))}
      </ul>
      <form className="comments__form" onSubmit={send}>
        <input className="input" name="text" maxLength={300} placeholder="Add a comment…" aria-label="Add a comment" autoComplete="off" />
        <button className="btn btn--primary btn--sm" disabled={busy}>Post</button>
      </form>
    </div>
  );
}

export default function PostCard({ post: initial, onDeleted }) {
  const [post, setPost] = useState(initial);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const Icon = ICON[post.kind === "activity" ? post.stats.type : post.kind];
  const title = titleOf(post);
  const stats = statsOf(post);

  async function kudos() {
    const before = post;
    setPost((p) => ({ ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) })); // instant feedback
    try {
      const d = await toggleLike(post.id);
      setPost((p) => ({ ...p, liked: d.liked, likes: d.likes }));
    } catch {
      setPost(before);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this post?")) return;
    try {
      await deletePost(post.id);
      onDeleted?.(post.id);
    } catch { /* stays visible; nothing was deleted */ }
  }

  async function share() {
    const text = [title, post.text, stats.map(([v, l]) => `${l}: ${v}`).join(" · ")].filter(Boolean).join("\n");
    try {
      if (navigator.share) await navigator.share({ title: "DailyPilot", text });
      else await navigator.clipboard.writeText(text);
    } catch { /* cancelled */ }
  }

  const first = post.user.name.split(" ")[0];
  return (
    <article className="post" aria-label={`${post.user.name}'s post`}>
      <header className="post__head">
        <Avatar name={post.user.name} />
        <div className="flex-1 min-w-0">
          <Link className="post__name" to={`/u/${post.user.username}`}>{post.user.name}</Link>
          <p className="post__when">{timeAgo(post.createdAt)} · @{post.user.username}</p>
        </div>
        {post.mine && (
          <div className="post__menu">
            <button type="button" className="post__dots" onClick={() => setMenu((v) => !v)} aria-label="More options" aria-expanded={menu}><MoreHorizontal size={22} /></button>
            {menu && <button type="button" className="post__delete" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete post</button>}
          </div>
        )}
      </header>

      {title && <h3 className="post__title">{title}</h3>}
      {post.text && <p className="post__text">{post.text}</p>}

      {stats.length > 0 && (
        <dl className="post__stats">
          {stats.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
      {post.kind === "streak" && (
        <div className="post__streakbox">
          <span className="post__flame"><Flame size={44} strokeWidth={1.4} aria-hidden="true" /><b>{post.stats.days}</b></span>
          <div><strong>{first} reached a {post.stats.days}-day streak!</strong><p>Congratulate them on extending their streak.</p></div>
        </div>
      )}
      {post.photo ? <img className="post__photo" src={post.photo} alt="" loading="lazy" /> : post.kind === "activity" && post.stats.route?.length > 1 && <RealMap route={post.stats.route} className="post__map" />}

      {(post.likes > 0 || post.comments > 0) && (
        <div className="post__counts">
          <span>{post.likes > 0 ? `${post.likes} gave kudos` : ""}</span>
          <span>{post.comments > 0 ? `${post.comments} comment${post.comments === 1 ? "" : "s"}` : ""}</span>
        </div>
      )}
      <footer className="post__actions">
        <button type="button" className={`post__act ${post.liked ? "is-on" : ""}`} onClick={kudos} aria-pressed={post.liked} aria-label={post.liked ? "Remove kudos" : "Give kudos"}>
          <ThumbsUp size={26} strokeWidth={1.7} fill={post.liked ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        <button type="button" className="post__act" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Comments"><MessageSquare size={26} strokeWidth={1.7} aria-hidden="true" /></button>
        <button type="button" className="post__act" onClick={share} aria-label="Share"><Share2 size={26} strokeWidth={1.7} aria-hidden="true" /></button>
      </footer>
      {open && <Comments postId={post.id} onCount={(n) => setPost((p) => ({ ...p, comments: n }))} />}
    </article>
  );
}
