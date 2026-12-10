import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Flame, Image as ImageIcon, PenLine, RefreshCw, ScanLine, X } from "lucide-react";
import { addFood, getFoodStatus, lookupBarcode, scanFood, searchFood } from "../services/dashboardService.js";

const MEALS = ["Breakfast", "Lunch", "Snack", "Dinner"];
/** Which meal this is, going by the time of day. */
const mealByTime = (d = new Date()) => {
  const h = d.getHours();
  return h < 11 ? "Breakfast" : h < 16 ? "Lunch" : h < 19 ? "Snack" : "Dinner";
};
const nowHHMM = () => new Date().toTimeString().slice(0, 5);

/** Shrinks any image source to a JPEG (longest side 1024px) so uploads stay small. */
function toJpeg(source, width, height) {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const c = document.createElement("canvas");
  c.width = Math.round(width * scale);
  c.height = Math.round(height * scale);
  c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

function MealPicker({ value, onChange }) {
  return (
    <div className="chips scan__meals" role="radiogroup" aria-label="Meal">
      {MEALS.map((m) => (
        <label key={m} className="choice"><input type="radio" name="meal" checked={value === m} onChange={() => onChange(m)} /><span>{m}</span></label>
      ))}
    </div>
  );
}

function ManualForm({ initial, meal, setMeal, busy, error, onSubmit }) {
  return (
    <form className="scan__sheet stack" onSubmit={onSubmit}>
      <h2 className="app-heading--compact">Add food manually</h2>
      <label className="field"><span className="field__label">Food name</span><input className="input" name="title" defaultValue={initial.title} required maxLength={100} placeholder="e.g. Paneer sandwich" /></label>
      <label className="field"><span className="field__label">Calories (kcal)</span><input className="input" name="kcal" type="number" min="0" max="5000" step="1" defaultValue={initial.kcal} required inputMode="numeric" /></label>
      <div className="form-row">
        <label className="field"><span className="field__label">Protein (g)</span><input className="input" name="protein" type="number" min="0" max="500" step="0.1" defaultValue={initial.protein} inputMode="decimal" /></label>
        <label className="field"><span className="field__label">Carbs (g)</span><input className="input" name="carbs" type="number" min="0" max="800" step="0.1" defaultValue={initial.carbs} inputMode="decimal" /></label>
        <label className="field"><span className="field__label">Fat (g)</span><input className="input" name="fat" type="number" min="0" max="400" step="0.1" defaultValue={initial.fat} inputMode="decimal" /></label>
      </div>
      <div className="field"><span className="field__label">Add to</span><MealPicker value={meal} onChange={setMeal} /></div>
      {error && <div className="alert alert--danger" role="alert"><p>{error}</p></div>}
      <button className={`btn btn--secondary btn--lg btn--block ${busy ? "is-loading" : ""}`} disabled={busy}>Add to {meal}</button>
    </form>
  );
}

export default function FoodScanner() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const [stage, setStage] = useState("camera"); // camera | scanning | result | manual
  const [facing, setFacing] = useState("environment");
  const [camError, setCamError] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [photo, setPhoto] = useState("");
  const [result, setResult] = useState(null);
  const [grams, setGrams] = useState("");
  const [meal, setMeal] = useState(mealByTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { getFoodStatus().then((s) => setEnabled(Boolean(s.enabled))).catch(() => {}); }, []);

  // live camera while on the camera screen
  useEffect(() => {
    if (stage !== "camera") return undefined;
    if (!navigator.mediaDevices?.getUserMedia) { setCamError("This browser can't open the camera here. Use the gallery button instead."); return undefined; }
    let stream;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        setCamError("");
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setCamError("Camera is blocked or unavailable. Use the gallery button, or add food manually."));
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [stage, facing]);

  const show = useCallback(async (task) => {
    setStage("scanning");
    setError("");
    try {
      const r = await task();
      setResult(r);
      setGrams(r.grams ? String(r.grams) : "");
    } catch (err) {
      setError(err.message);
      setResult(null);
    }
    setStage("result");
  }, []);

  const analyze = useCallback((image) => {
    setPhoto(image);
    show(() => scanFood(image));
  }, [show]);

  /** Name or barcode lookup: no photo involved. */
  function lookup(e, fn) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("q").trim();
    if (!value) return;
    setPhoto("");
    show(() => fn(value));
  }

  function capture() {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    analyze(toJpeg(v, v.videoWidth, v.videoHeight));
  }

  function pickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const img = new Image();
    img.onload = () => { analyze(toJpeg(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(img.src); };
    img.onerror = () => { setError("That file isn't a photo we can read."); setStage("result"); };
    img.src = URL.createObjectURL(file);
  }

  async function save(food) {
    setBusy(true);
    setError("");
    try {
      await addFood({ ...food, label: meal, time: nowHHMM() });
      navigate("/home");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function submitManual(e) {
    e.preventDefault();
    const f = e.currentTarget;
    save({ title: f.title.value, kcal: Number(f.kcal.value), protein: Number(f.protein.value || 0), carbs: Number(f.carbs.value || 0), fat: Number(f.fat.value || 0), source: result?.isFood ? "scan" : "manual" });
  }

  function back() {
    if (stage === "manual") return setStage(result ? "result" : "camera");
    if (stage === "result" || stage === "scanning") return setStage("camera");
    return navigate("/home");
  }

  // The free scanner sends values per 100 g, so they follow the portion the user enters.
  const portion = (n) => Math.round(((n * (Number(grams) || 0)) / 100) * 10) / 10;
  const per = result?.per100g;
  const t = per
    ? { kcal: Math.round(portion(per.calories)), protein: portion(per.protein), carbs: portion(per.carbs), fat: portion(per.fat) }
    : result?.total;
  const prefill = result?.isFood ? { title: result.dish, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat } : { title: "", kcal: "", protein: "", carbs: "", fat: "" };
  const title = stage === "result" && result?.isFood ? "Food Details" : stage === "manual" ? "Add Food" : "Food Scanner";

  return (
    <div className="scan">
      <header className="scan__top">
        <button type="button" className="round-btn" onClick={back} aria-label="Back"><ArrowLeft size={20} /></button>
        <h1 className="scan__title">{title}</h1>
        <button type="button" className="round-btn" onClick={() => navigate("/home")} aria-label="Close"><X size={20} /></button>
      </header>

      {stage === "camera" && (
        <>
          <div className="scan__view">
            <video ref={videoRef} autoPlay playsInline muted className="scan__video" />
            <span className="scan__corner scan__corner--tl" /><span className="scan__corner scan__corner--tr" />
            <span className="scan__corner scan__corner--bl" /><span className="scan__corner scan__corner--br" />
            {camError && <p className="scan__note">{camError}</p>}
          </div>
          <div className="scan__sheet">
            {!enabled && <div className="alert alert--warning" role="status"><p>The AI food scanner isn&apos;t set up on this server yet. You can still add food manually.</p></div>}
            <div className="scan__controls">
              <button type="button" className="round-btn" onClick={() => fileRef.current?.click()} disabled={!enabled} aria-label="Choose a photo from your gallery"><ImageIcon size={20} /></button>
              <button type="button" className="scan__shutter" onClick={capture} disabled={!enabled || Boolean(camError)} aria-label="Scan food"><ScanLine size={26} /></button>
              <button type="button" className="round-btn" onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))} aria-label="Switch camera"><RefreshCw size={20} /></button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={pickFile} />
            <p className="text-caption scan__hint">Point at your meal and tap the button. Photos are only sent when you scan.</p>
            <form className="scan__search" onSubmit={(e) => lookup(e, searchFood)}>
              <input className="input" name="q" placeholder="Or type a food name" aria-label="Food name" />
              <button className="btn btn--outline">Search</button>
            </form>
            <form className="scan__search" onSubmit={(e) => lookup(e, lookupBarcode)}>
              <input className="input" name="q" placeholder="Packaged food? Enter barcode" aria-label="Barcode" inputMode="numeric" />
              <button className="btn btn--outline">Find</button>
            </form>
            <button type="button" className="btn btn--outline btn--block" onClick={() => { setResult(null); setStage("manual"); }}><PenLine size={18} aria-hidden="true" /> Add food manually</button>
          </div>
        </>
      )}

      {stage === "scanning" && (
        <>
          {photo && <div className="scan__view"><img className="scan__photo" src={photo} alt="Your meal" /><div className="scan__beam" aria-hidden="true" /></div>}
          <div className="scan__sheet scan__sheet--center"><span className="spinner" role="status" aria-label="Scanning" /><p className="fw-semibold">{photo ? "Scanning your meal…" : "Looking it up…"}</p></div>
        </>
      )}

      {stage === "result" && (
        <>
          {photo && (
            <div className="scan__view">
              <img className="scan__photo" src={photo} alt="Your meal" />
              {result?.isFood && result.items.map((it, i) => (
                <span key={i} className="scan__chip" style={{ left: `${it.x}%`, top: `${it.y}%` }}>
                  <span aria-hidden="true">{it.emoji || "🍽️"}</span><span><strong>{it.name}</strong><small>{Math.round(per ? t.kcal : it.kcal)} kcal</small></span>
                </span>
              ))}
            </div>
          )}
          <div className="scan__sheet stack">
            {error && <div className="alert alert--danger" role="alert"><p>{error}</p></div>}
            {!error && !result?.isFood && <div className="alert alert--warning" role="status"><p>We couldn&apos;t find food in that photo. Try again, or add it manually.</p></div>}
            {result?.isFood && (
              <>
                <h2 className="scan__dish">{result.dish}</h2>
                {result.confidence !== undefined && (
                  <p className="text-caption">{result.confidence}% match{result.confidence < 50 && " · not sure, please check the name"}</p>
                )}
                <div className="scan__cards">
                  <div className="scan__card scan__card--calories"><strong>{t.kcal} kcal</strong><span>Estimated Calories</span></div>
                  <div className="scan__card"><strong>{t.protein}g</strong><span>Protein</span></div>
                  <div className="scan__card"><strong>{t.carbs}g</strong><span>Carbohydrates</span></div>
                  <div className="scan__card"><strong>{t.fat}g</strong><span>Fat</span></div>
                </div>
                {per && (
                  <label className="field">
                    <span className="field__label">Portion (grams)</span>
                    <input className="input" type="number" min="1" max="1500" inputMode="numeric" value={grams} onChange={(e) => setGrams(e.target.value)} />
                  </label>
                )}
                {result.guesses?.length > 0 && (
                  <div className="scan__guesses">
                    <span className="text-caption">Wrong food? Try:</span>
                    {result.guesses.map((name) => (
                      <button key={name} type="button" className="btn btn--outline btn--sm" onClick={() => show(() => searchFood(name))}>{name}</button>
                    ))}
                  </div>
                )}
                {result.healthScore !== undefined && (
                  <div>
                    <p className="field__label">Healthy Score · {result.healthScore}/100</p>
                    <div className="scan__score" role="img" aria-label={`Healthy score ${result.healthScore} out of 100`}><span style={{ left: `${result.healthScore}%` }} /></div>
                  </div>
                )}
                <div className="field"><span className="field__label">Add to</span><MealPicker value={meal} onChange={setMeal} /></div>
                <div className="scan__actions">
                  <button type="button" className="btn btn--outline" onClick={() => setStage("manual")}>Update Details</button>
                  <button type="button" className={`btn btn--secondary ${busy ? "is-loading" : ""}`} disabled={busy} onClick={() => save({ title: result.dish, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, source: "scan" })}>Add Meal</button>
                </div>
              </>
            )}
            <div className="scan__actions">
              <button type="button" className="btn btn--outline" onClick={() => setStage("camera")}>Scan again</button>
              <button type="button" className="btn btn--outline" onClick={() => setStage("manual")}><PenLine size={16} aria-hidden="true" /> Add manually</button>
            </div>
          </div>
        </>
      )}

      {stage === "manual" && <ManualForm initial={prefill} meal={meal} setMeal={setMeal} busy={busy} error={error} onSubmit={submitManual} />}
    </div>
  );
}
