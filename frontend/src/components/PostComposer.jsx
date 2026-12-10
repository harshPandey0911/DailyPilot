import { useMemo, useState } from "react";
import { Camera, X } from "lucide-react";
import { createPost } from "../services/socialService.js";

const NAME = { walk: "Walk", run: "Run", cycle: "Ride" };
const km = (m) => (m / 1000).toFixed(2);

/** Shrinks a photo to a small JPEG (longest side 1024px) and keeps lowering quality until it is under ~300 KB. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      for (const q of [0.8, 0.65, 0.5, 0.35]) {
        const url = c.toDataURL("image/jpeg", q);
        if (url.length * 0.75 <= 300 * 1024) return resolve(url);
      }
      return reject(new Error("That photo is too large. Try another one."));
    };
    img.onerror = () => reject(new Error("That file isn't a photo we can read."));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * What the person can share comes from their own saved data (today's activities, finished workout, streak);
 * the server rebuilds the numbers from its own records, so they can't be edited here.
 */
export default function PostComposer({ share, onClose, onPosted }) {
  const options = useMemo(() => [
    { id: "activity", label: "Activity", ok: share.activities.length > 0, hint: "No activity recorded for this day." },
    { id: "workout", label: "Workout", ok: share.workoutDone, hint: "Finish a workout first." },
    { id: "streak", label: "Streak", ok: share.streak > 0, hint: "No streak yet." },
    { id: "text", label: "Post", ok: true },
  ], [share]);
  const [kind, setKind] = useState(options.find((o) => o.ok && o.id !== "text")?.id ?? "text");
  const [index, setIndex] = useState(share.activities.length - 1);
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setPhoto(await shrink(file)); setError(""); } catch (err) { setError(err.message); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await createPost({ kind, date: share.date, index, text: e.currentTarget.text.value, photo });
      onPosted(d.post);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <form className="modal composer" role="dialog" aria-modal="true" aria-label="Share" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="modal__header">
          <h2 className="app-heading--compact">Share</h2>
          <button type="button" className="round-btn round-btn--soft" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="modal__body stack">
          <div className="chips composer__kinds" role="radiogroup" aria-label="What to share">
            {options.map((o) => (
              <label key={o.id} className="choice" title={o.ok ? undefined : o.hint}>
                <input type="radio" name="kind" checked={kind === o.id} disabled={!o.ok} onChange={() => setKind(o.id)} /><span>{o.label}</span>
              </label>
            ))}
          </div>

          {kind === "activity" && (
            <div className="composer__pick">
              {share.activities.map((a, i) => (
                <label key={i} className="check"><input type="radio" name="activity" checked={index === i} onChange={() => setIndex(i)} /><span>{NAME[a.type]} · {km(a.distanceM)} km · {a.minutes} min</span></label>
              ))}
            </div>
          )}
          {kind === "workout" && <p className="text-secondary">Your finished workout ({share.workoutMinutes} min, {share.workoutKcal} kcal) will be shared.</p>}
          {kind === "streak" && <p className="text-secondary">You&apos;ll share your {share.streak}-day streak.</p>}

          <label className="field">
            <span className="field__label">{kind === "text" ? "What's on your mind?" : "Caption (optional)"}</span>
            <textarea className="textarea" name="text" maxLength={500} rows={3} placeholder={kind === "text" ? "Write something…" : "How did it go?"} />
          </label>

          {photo && (
            <div className="composer__photo"><img src={photo} alt="Selected" /><button type="button" className="round-btn round-btn--soft" onClick={() => setPhoto("")} aria-label="Remove photo"><X size={16} /></button></div>
          )}
          {error && <div className="alert alert--danger" role="alert"><p>{error}</p></div>}
        </div>
        <footer className="modal__footer">
          <label className="btn btn--outline"><Camera size={16} aria-hidden="true" /> {photo ? "Change photo" : "Add photo"}<input type="file" accept="image/*" hidden onChange={pick} /></label>
          <button className={`btn btn--secondary ${busy ? "is-loading" : ""}`} disabled={busy}>Post</button>
        </footer>
      </form>
    </div>
  );
}
