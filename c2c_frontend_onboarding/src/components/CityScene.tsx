import { Box } from '@mui/material';

/** สุ่มแบบกำหนดค่าเริ่มต้น เพื่อให้ได้ภาพเดิมทุกครั้ง */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const W = 1400;
const H = 900;
type Building = [x: number, width: number, height: number];

const BACK: Building[] = [[0, 90, 270], [120, 80, 390], [235, 110, 300], [370, 90, 360], [500, 120, 420], [660, 110, 330], [800, 90, 400], [1240, 100, 350], [1330, 70, 400]];
const FRONT: Building[] = [[-10, 100, 200], [100, 105, 285], [220, 95, 225], [330, 125, 350], [470, 95, 250], [580, 105, 300], [700, 90, 240], [805, 120, 300], [1195, 110, 330], [1318, 100, 250]];
const TOWER: Building[] = [[990, 200, 500]];

function windows(buildings: Building[], step: [number, number], size: [number, number], share: number, seed: number) {
  const next = random(seed);
  let d = '';
  for (const [x, w, h] of buildings) {
    const cols = Math.floor((w - 20) / step[0]);
    const pad = (w - (cols - 1) * step[0] - size[0]) / 2;
    for (let y = H - h + 18; y < H; y += step[1]) {
      for (let c = 0; c < cols; c++) if (next() < share) d += `M${x + pad + c * step[0]} ${y}h${size[0]}v${size[1]}h-${size[0]}z`;
    }
  }
  return d;
}
const block = (list: Building[]) => list.map(([x, w, h]) => `M${x} ${H - h}h${w}v${h}h-${w}z`).join('');
const PATHS = {
  back: block(BACK), front: block(FRONT), tower: block(TOWER),
  frontWindows: windows(FRONT, [16, 24], [7, 11], 0.75, 23),
  towerWindows: windows(TOWER, [22, 27], [12, 14], 1, 5),
  towerSun: windows(TOWER, [22, 27], [12, 14], 0.3, 41),
};

/** เมืองช่วงเช้าในโทนครีมทองของระบบ */
export function CityScene() {
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" aria-hidden sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <linearGradient id="city-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F9F1E2" /><stop offset="0.5" stopColor="#F5E0BC" /><stop offset="1" stopColor="#E9BE83" />
        </linearGradient>
        <linearGradient id="city-tower" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8F6A39" /><stop offset="0.45" stopColor="#B98F52" /><stop offset="1" stopColor="#7D5A2E" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#city-sky)" />
      <circle cx={905} cy={480} r={120} fill="#FFF8E8" opacity={0.85} />
      <path d={PATHS.back} fill="#E3C594" />
      <path d="M990 402Q1090 296 1190 402z" fill="#7D5A2E" />
      <path d="M1000 397Q1090 306 1180 397" fill="none" stroke="#F6E3BE" strokeWidth={3} />
      <path d={PATHS.tower} fill="url(#city-tower)" />
      <path d={PATHS.towerWindows} fill="#5F4525" opacity={0.55} />
      <path d={PATHS.towerSun} fill="#FCEFD2" />
      <path d={PATHS.front} fill="#C79F65" />
      <path d={PATHS.frontWindows} fill="#F4DDB3" opacity={0.75} />
    </Box>
  );
}
