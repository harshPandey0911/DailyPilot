import { useCallback, useEffect, useReducer, useRef } from "react";

const EARTH_M = 6371000;
const MAX_ACCURACY_M = 40; // ignore fixes worse than this
const MIN_STEP_M = 3;      // ignore GPS jitter smaller than this
const MAX_SPEED = { walk: 6, run: 9, cycle: 20 }; // m/s; anything much faster is a GPS jump

const rad = (d) => (d * Math.PI) / 180;
export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
}

/**
 * GPS tracker for walks, runs and rides. Lives in the page that stays mounted, so
 * switching tabs does not stop it. Nothing is sent anywhere until the user saves.
 */
export function useActivityTracker() {
  const [, render] = useReducer((n) => n + 1, 0);
  const data = useRef({ status: "idle", type: "walk", startedAt: 0, distanceM: 0, route: [], error: "", accuracy: null });
  const watchId = useRef(null);
  const wakeLock = useRef(null);
  const last = useRef(null);

  const release = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wakeLock.current?.release?.().catch(() => {});
    wakeLock.current = null;
  }, []);

  useEffect(() => release, [release]);

  const onPosition = useCallback((pos) => {
    const d = data.current;
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;
    d.accuracy = Math.round(accuracy);
    d.error = ""; // a fix arrived, so any weak-signal warning is over
    if (accuracy <= MAX_ACCURACY_M) {
      const point = { lat, lng, t: pos.timestamp };
      if (!last.current) {
        d.route.push([lat, lng]);
        last.current = point;
      } else {
        const meters = haversine(last.current, point);
        const seconds = (point.t - last.current.t) / 1000;
        const jump = seconds > 0 && meters / seconds > MAX_SPEED[d.type] * 1.6;
        if (meters >= MIN_STEP_M && !jump) {
          d.distanceM += meters;
          d.route.push([lat, lng]);
          last.current = point;
        }
      }
    }
    render();
  }, []);

  const start = useCallback((type) => {
    if (!navigator.geolocation) {
      data.current = { ...data.current, error: "This device has no GPS. Use \"Log manually\" instead." };
      render();
      return;
    }
    last.current = null;
    data.current = { status: "tracking", type, startedAt: Date.now(), distanceM: 0, route: [], error: "", accuracy: null };
    navigator.wakeLock?.request("screen").then((l) => { wakeLock.current = l; }).catch(() => {});
    watchId.current = navigator.geolocation.watchPosition(onPosition, (err) => {
      if (err.code === 1) { // permission refused: nothing more can be done
        release();
        data.current = { ...data.current, status: "idle", error: "Location permission is off. Allow it in your browser, or log manually." };
      } else {
        // a weak or missing signal comes and goes; keep tracking and tell the user
        data.current = { ...data.current, error: "Weak GPS signal. Keep moving outdoors." };
      }
      render();
    }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
    render();
  }, [onPosition, release]);

  /** Stops tracking and returns what was recorded (route trimmed to 300 points). */
  const stop = useCallback(() => {
    release();
    const d = data.current;
    const step = Math.max(1, Math.ceil(d.route.length / 300));
    const result = {
      type: d.type,
      minutes: Math.max(1, Math.round((Date.now() - d.startedAt) / 60000)),
      distanceM: Math.round(d.distanceM),
      route: d.route.filter((_, i) => i % step === 0 || i === d.route.length - 1),
    };
    data.current = { status: "idle", type: d.type, startedAt: 0, distanceM: 0, route: [], error: "", accuracy: null };
    last.current = null;
    render();
    return result;
  }, [release]);

  const discard = useCallback(() => { stop(); }, [stop]);

  return { ...data.current, start, stop, discard };
}
