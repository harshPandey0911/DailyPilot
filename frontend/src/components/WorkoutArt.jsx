// Flat illustration of a person doing a lunge on a mat. Drawn in code, so it needs no image file.
const STYLE = {
  female: { skin: "#eab793", skinShade: "#d99c76", hair: "#3a2316", top: "#30451d", bottoms: "#1f2a1b", shoe: "#ffffff", sole: "#c8ea5e" },
  male: { skin: "#c98f66", skinShade: "#b27a52", hair: "#1c130d", top: "#111713", bottoms: "#46563a", shoe: "#ffffff", sole: "#c8ea5e" },
};

const P = (pts) => pts.map((p) => p.join(",")).join(" ");

export default function WorkoutArt({ gender = "female", className }) {
  const g = gender === "male" ? "male" : "female";
  const s = STYLE[g];
  const female = g === "female";
  return (
    <svg className={className} viewBox="14 2 130 116" role="img" aria-label={`${female ? "Woman" : "Man"} doing a lunge`}>
      {/* mat */}
      <rect x="16" y="104" width="126" height="9" rx="4.5" fill="#b7e060" />
      <rect x="16" y="104" width="126" height="3" rx="1.5" fill="#d2ef8a" />
      {/* soft floor shadow */}
      <ellipse cx="78" cy="103" rx="44" ry="3" fill="#000" opacity="0.08" />

      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* back leg: hip → knee near the floor → toes */}
        {female ? (
          <polyline points={P([[76, 60], [56, 92], [36, 100]])} stroke={s.bottoms} strokeWidth="10.5" />
        ) : (
          <>
            <polyline points={P([[76, 60], [58, 90]])} stroke={s.bottoms} strokeWidth="12.5" />
            <polyline points={P([[58, 90], [36, 100]])} stroke={s.skin} strokeWidth="8" />
          </>
        )}
        <polyline points={P([[33, 100], [46, 100]])} stroke={s.shoe} strokeWidth="6.5" />
        <polyline points={P([[33, 103], [46, 103]])} stroke={s.sole} strokeWidth="2" />

        {/* torso, slightly leaning forward */}
        {female ? (
          <>
            <polyline points={P([[76, 61], [79, 36]])} stroke={s.skin} strokeWidth="12" />
            <polyline points={P([[79, 47], [80, 34]])} stroke={s.top} strokeWidth="13" />
            <polyline points={P([[76, 62], [77, 54]])} stroke={s.bottoms} strokeWidth="12.5" />
          </>
        ) : (
          <>
            <polyline points={P([[76, 61], [80, 33]])} stroke={s.top} strokeWidth="15" />
            <polyline points={P([[76, 62], [77, 52]])} stroke={s.bottoms} strokeWidth="14.5" />
          </>
        )}

        {/* neck */}
        <polyline points={P([[81, 30], [82, 25]])} stroke={s.skin} strokeWidth="5" />

        {/* front leg: thigh forward, shin vertical */}
        {female ? (
          <polyline points={P([[76, 60], [102, 74], [102, 98]])} stroke={s.bottoms} strokeWidth="10.5" />
        ) : (
          <>
            <polyline points={P([[76, 60], [102, 74]])} stroke={s.bottoms} strokeWidth="12.5" />
            <polyline points={P([[102, 74], [102, 98]])} stroke={s.skin} strokeWidth="8" />
          </>
        )}
        <polyline points={P([[98, 100], [114, 100]])} stroke={s.shoe} strokeWidth="6.5" />
        <polyline points={P([[98, 103], [114, 103]])} stroke={s.sole} strokeWidth="2" />

        {/* arms, hands on hips */}
        {female ? (
          <polyline points={P([[80, 36], [95, 46], [84, 58]])} stroke={s.skin} strokeWidth="5.5" />
        ) : (
          <>
            <polyline points={P([[80, 36], [94, 45]])} stroke={s.top} strokeWidth="8" />
            <polyline points={P([[94, 45], [84, 58]])} stroke={s.skin} strokeWidth="6" />
          </>
        )}
      </g>

      {/* head */}
      <circle cx="83" cy="19" r="9.5" fill={s.skin} />
      {female ? (
        <>
          {/* hair cap, hairline and a high ponytail swinging behind */}
          <path d="M73.5 19.5a9.5 9.5 0 0 1 19 -1c-3 -1 -7 -4 -9.500 -8c-3 3 -6 6 -9.500 9z" fill={s.hair} />
          <path d="M76 11.500c-6 -3 -13 -1 -15 6c-1.500 6 1 11 5 12c-2 -4 -1 -9 3 -12c3 -2 6 -3 8 -4z" fill={s.hair} />
          <circle cx="76.500" cy="12.500" r="2.200" fill="#c8ea5e" />
        </>
      ) : (
        <path d="M73.500 19.500a9.500 9.500 0 0 1 19 0c0 -2 -1 -4 -3 -5c-2 -3 -5 -4 -6.500 -4s-5 1 -6.500 4c-1.500 1 -3 3 -3 5z" fill={s.hair} />
      )}
      {/* face detail: eye and slight smile */}
      <circle cx="87.500" cy="19.500" r="1" fill="#2a1b12" />
      <path d="M86 23.500q2 1.500 4 0" stroke="#a5604a" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}
