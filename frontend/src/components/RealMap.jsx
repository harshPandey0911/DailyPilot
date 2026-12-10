// A real map behind a route: map tiles are placed by hand (Web Mercator) and the route is drawn on top.
// No map library needed. Set VITE_MAP_TILES to another provider's URL template for production
// (OpenStreetMap's own tile server is meant for light use only).
const TILES = import.meta.env.VITE_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const T = 256;
const W = 720;
const H = 480;

const px = (lng, z) => ((lng + 180) / 360) * T * 2 ** z;
const py = (lat, z) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * T * 2 ** z;
};

/** Picks the closest zoom where the whole route fits inside ~70% of the view, and lays out the tiles. */
export function layoutMap(route) {
  const lats = route.map((p) => p[0]);
  const lngs = route.map((p) => p[1]);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  let z = 17;
  for (; z > 2; z--) {
    if (px(maxLng, z) - px(minLng, z) <= W * 0.7 && py(minLat, z) - py(maxLat, z) <= H * 0.7) break;
  }
  const originX = (px(minLng, z) + px(maxLng, z)) / 2 - W / 2;
  const originY = (py(minLat, z) + py(maxLat, z)) / 2 - H / 2;
  const n = 2 ** z;
  const tiles = [];
  for (let ty = Math.floor(originY / T); ty <= Math.floor((originY + H) / T); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(originX / T); tx <= Math.floor((originX + W) / T); tx++) {
      tiles.push({ key: `${tx}/${ty}`, url: TILES.replace("{z}", z).replace("{x}", ((tx % n) + n) % n).replace("{y}", ty), left: ((tx * T - originX) / W) * 100, top: ((ty * T - originY) / H) * 100 });
    }
  }
  const points = route.map(([lat, lng]) => [px(lng, z) - originX, py(lat, z) - originY]);
  return { z, tiles, points };
}

export default function RealMap({ route, className = "" }) {
  const { tiles, points } = layoutMap(route);
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [sx, sy] = points[0];
  const [ex, ey] = points.at(-1);
  return (
    <div className={`realmap ${className}`} role="img" aria-label="Route map">
      {tiles.map((t) => (
        <img key={t.key} className="realmap__tile" src={t.url} alt="" loading="lazy" draggable="false" style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${(T / W) * 100}%`, height: `${(T / H) * 100}%` }} />
      ))}
      <svg className="realmap__route" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <polyline points={line} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={sx} cy={sy} r="9" className="realmap__start" vectorEffect="non-scaling-stroke" />
        <circle cx={ex} cy={ey} r="9" className="realmap__end" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="realmap__credit">© OpenStreetMap</span>
    </div>
  );
}
