/** Original dusk skyline illustration (no photos of real buildings). Deterministic so server and client render the same. */
export function Skyline() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const far = Array.from({ length: 34 }, (_, i) => ({ x: i * 48 - 20, w: 30 + rnd() * 34, h: 120 + rnd() * 170 }));
  const near = Array.from({ length: 16 }, (_, i) => ({ x: i * 104 - 30, w: 60 + rnd() * 50, h: 200 + rnd() * 260 }));
  const windows = (b: { x: number; w: number; h: number }, base: number, k: string) => {
    const out = [];
    for (let y = base - b.h + 16; y < base - 10; y += 14)
      for (let x = b.x + 8; x < b.x + b.w - 8; x += 11)
        if (rnd() > 0.55) out.push(<rect key={`${k}-${x}-${y}`} x={x} y={y} width={4} height={6} fill={rnd() > 0.3 ? "#F7D58E" : "#FFF1CF"} opacity={0.35 + rnd() * 0.6} />);
    return out;
  };
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1C2546" />
          <stop offset=".45" stopColor="#3A3F6B" />
          <stop offset=".72" stopColor="#7C6A86" />
          <stop offset=".9" stopColor="#C69A73" />
          <stop offset="1" stopColor="#E3B57E" />
        </linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2B2F4E" /><stop offset="1" stopColor="#3D3A55" /></linearGradient>
        <linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A1C30" /><stop offset="1" stopColor="#10111D" /></linearGradient>
        <linearGradient id="tower" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2A2436" /><stop offset=".5" stopColor="#4A3A40" /><stop offset="1" stopColor="#231E2C" /></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)" />
      {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={rnd() * 1600} cy={rnd() * 360} r={rnd() * 1.3} fill="#fff" opacity={0.3 + rnd() * 0.5} />)}
      <g>{far.map((b, i) => <g key={i}><rect x={b.x} y={900 - b.h - 120} width={b.w} height={b.h + 120} fill="url(#far)" opacity={0.85} />{windows({ ...b, h: b.h }, 900 - 120, `f${i}`)}</g>)}</g>
      <g>{near.map((b, i) => <g key={i}><rect x={b.x} y={900 - b.h} width={b.w} height={b.h} fill="url(#near)" />{windows(b, 900, `n${i}`)}</g>)}</g>
      {/* a landmark tower with a crown of warm light, right side */}
      <g transform="translate(1180 60) scale(.92)">
        <rect x="0" y="300" width="230" height="600" fill="url(#tower)" />
        <path d="M0 300 Q115 180 230 300 Z" fill="#3B2F38" />
        <path d="M14 296 Q115 196 216 296" stroke="#E9B86E" strokeWidth="3" fill="none" opacity=".9" />
        {Array.from({ length: 20 }, (_, r) => Array.from({ length: 9 }, (_, c) => (rnd() > 0.35 ?
          <rect key={`t${r}-${c}`} x={14 + c * 24} y={318 + r * 28} width={14} height={16} fill="#F4C982" opacity={0.25 + rnd() * 0.65} /> : null)))}
      </g>
      <rect width="1600" height="900" fill="#0E1022" opacity=".18" />
    </svg>
  );
}
