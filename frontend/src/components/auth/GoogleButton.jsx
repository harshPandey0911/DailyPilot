import { useEffect, useRef } from "react";

const SRC = "https://accounts.google.com/gsi/client";
let loading;

/** Loads Google's sign-in script once. */
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { loading = null; reject(new Error("load failed")); };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Looks like our own round button (so the logo always shows). Google's real sign-in button sits on top of it,
 * invisible, and receives the click. Google hands back a signed ID token, which our server verifies.
 */
export default function GoogleButton({ clientId, onCredential, onError, icon }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    let alive = true;
    loadGoogle()
      .then(() => {
        if (!alive || !box.current) return;
        window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => handler.current(r.credential) });
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, { type: "icon", shape: "circle", theme: "outline", size: "large" });
      })
      .catch(() => onError?.("Couldn't load Google sign-in. Check your internet connection."));
    return () => { alive = false; };
  }, [clientId, onError]);

  return (
    <div className="gbtn" role="group" aria-label="Continue with Google">
      <span className="btn btn--outline gbtn__face" aria-hidden="true">{icon}</span>
      <div ref={box} className="gbtn__hit" />
    </div>
  );
}
