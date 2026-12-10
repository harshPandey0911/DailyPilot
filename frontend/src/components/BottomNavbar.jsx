import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import "../styles/bottom-navbar.css";

const HOP_SECONDS = 0.6;            // flight time of the circle between tabs
const PEAK = { min: 36, max: 50 };  // arc height: higher for longer trips

// Geometry in px, proportioned from the reference design. Keep in step with bottom-navbar.css.
const LIFT = 17;        // how far the green circle rises above the bar
const HEIGHT = 64;      // bar height
const RADIUS = 22;      // bar corner radius
const NOTCH_HALF = 42;  // half width of the cut-out
const NOTCH_DEPTH = 40;
const SIDE_PAD = 24;    // space between the bar ends and the first/last item

/** Outline of the white bar with a smooth cut-out centred at x = cx. */
function barPath(width, cx) {
  const top = LIFT;
  const bottom = LIFT + HEIGHT;
  const start = cx - NOTCH_HALF;
  const end = cx + NOTCH_HALF;
  // corners tighten when the cut-out gets close to an end, so the two never overlap
  const left = Math.min(RADIUS, Math.max(8, start));
  const right = Math.min(RADIUS, Math.max(8, width - end));
  return [
    `M0 ${top + left}`,
    `A${left} ${left} 0 0 1 ${left} ${top}`,
    `L${Math.max(left, start)} ${top}`,
    `C${cx - 25} ${top} ${cx - 31} ${top + NOTCH_DEPTH} ${cx} ${top + NOTCH_DEPTH}`,
    `C${cx + 31} ${top + NOTCH_DEPTH} ${cx + 25} ${top} ${Math.min(width - right, end)} ${top}`,
    `L${width - right} ${top}`,
    `A${right} ${right} 0 0 1 ${width} ${top + right}`,
    `L${width} ${bottom - RADIUS}`,
    `A${RADIUS} ${RADIUS} 0 0 1 ${width - RADIUS} ${bottom}`,
    `L${RADIUS} ${bottom}`,
    `A${RADIUS} ${RADIUS} 0 0 1 0 ${bottom - RADIUS}`,
    "Z",
  ].join("");
}

/** The bar with no cut-out: used on pages that are not one of the tabs (e.g. Notifications). */
function flatPath(width) {
  return barPath(width, -1000);
}

/**
 * Floating bottom navigation. When the tab changes, the green circle jumps to it
 * along an inverted-U Bezier arc and squashes on landing; the cut-out glides below.
 * items: [{ label, Icon }]
 */
export default function BottomNavbar({ items, active, onChange }) {
  const navRef = useRef(null);
  const pathRef = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scaleX = useMotionValue(1);
  const scaleY = useMotionValue(1);
  const placed = useRef(false);
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const found = items.findIndex((i) => i.label === active);
  const hasActive = found >= 0; // false on pages that are not a tab: then there is no circle and no cut-out
  const index = Math.max(0, found);
  const hasActiveRef = useRef(hasActive);
  hasActiveRef.current = hasActive;
  const outline = (w, cx) => (hasActiveRef.current ? barPath(w, cx) : flatPath(w));

  useLayoutEffect(() => {
    const el = navRef.current;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the cut-out is redrawn under the circle on every frame
  useEffect(() => {
    if (!width) return undefined;
    const draw = (cx) => pathRef.current.setAttribute("d", outline(width, cx));
    draw(x.get());
    return x.on("change", draw);
  }, [width, x, hasActive]);

  const widthRef = useRef(0);
  useEffect(() => {
    if (!width) return undefined;
    const slot = (width - SIDE_PAD * 2) / items.length;
    const target = SIDE_PAD + slot * (index + 0.5);
    const resized = widthRef.current !== width;
    widthRef.current = width;

    if (!placed.current || resized || reduceMotion) {
      placed.current = true;
      x.set(target);
      y.set(0);
      scaleX.set(1);
      scaleY.set(1);
      pathRef.current.setAttribute("d", outline(width, target));
      return undefined;
    }

    // Quadratic Bezier from where the circle is *now* (so rapid taps stay smooth) to the target.
    const x0 = x.get();
    const y0 = y.get();
    const distance = Math.abs(target - x0);
    if (distance < 0.5 && Math.abs(y0) < 0.5) return undefined;
    const peak = Math.min(PEAK.max, PEAK.min + Math.max(0, distance / slot - 1) * 5);
    const controlY = -2 * peak - y0 / 2; // puts the curve's midpoint at -peak

    const squash = [];
    const flight = animate(0, 1, {
      duration: HOP_SECONDS,
      ease: [0.45, 0.05, 0.4, 1], // soft takeoff and landing
      onUpdate: (t) => {
        const u = 1 - t;
        x.set(x0 + (target - x0) * t);
        y.set(u * u * y0 + 2 * u * t * controlY); // the end point is y = 0
        const air = Math.sin(Math.PI * t);
        scaleX.set(1 - 0.09 * air); // stretch while airborne
        scaleY.set(1 + 0.09 * air);
      },
      onComplete: () => {
        x.set(target);
        y.set(0);
        const bounce = { duration: 0.36, times: [0, 0.3, 0.65, 1], ease: "easeOut" };
        squash.push(animate(scaleX, [1, 1.2, 0.95, 1], bounce), animate(scaleY, [1, 0.78, 1.07, 1], bounce));
      },
    });
    return () => {
      flight.stop();
      squash.forEach((a) => a.stop());
    };
  }, [width, index, items.length, reduceMotion, x, y, scaleX, scaleY]);

  return (
    <nav ref={navRef} className="bnav" aria-label="Bottom">
      <svg className="bnav__shape" width={width} height={LIFT + HEIGHT} aria-hidden="true"><path ref={pathRef} /></svg>
      <motion.span className="bnav__mover" style={{ x, y }} aria-hidden="true">
        <motion.span className="bnav__bubble" style={{ scaleX, scaleY, originY: 1, opacity: hasActive ? 1 : 0 }} />
      </motion.span>
      <div className="bnav__items">
        {items.map(({ label, Icon }) => (
          <button key={label} type="button" className="bnav__item" aria-label={label} aria-current={label === active ? "page" : undefined} onClick={() => onChange(label)}>
            <span className="bnav__icon"><Icon size={24} /></span>
          </button>
        ))}
      </div>
    </nav>
  );
}
