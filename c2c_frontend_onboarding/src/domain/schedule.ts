/** วันที่ทั้งหมดเป็นข้อความ YYYY-MM-DD และคำนวณแบบ UTC เพื่อไม่ให้เพี้ยนตาม timezone */
export const PROBATION_DAYS = 119;
export const EVALUATION_NOTICE_DAYS = 7;
const DAY = 86_400_000;

const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso: string, days: number) => new Date(ms(iso) + days * DAY).toISOString().slice(0, 10);
export const diffDays = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY);

/** วันเริ่มงานคือวันที่ 1 ดังนั้นวันที่ 119 = วันเริ่มงาน + 118 */
export const dayNumber = (startDate: string, today: string) => diffDays(startDate, today) + 1;
export const probationEnd = (startDate: string) => addDays(startDate, PROBATION_DAYS - 1);
export const evaluationOpens = (startDate: string) => addDays(probationEnd(startDate), -EVALUATION_NOTICE_DAYS);

export const offsetLabel = (offset: number) => (offset < 0 ? `D${offset}` : `วันที่ ${offset + 1}`);
export function relativeLabel(startDate: string, today: string) {
  const d = diffDays(today, startDate);
  if (d > 0) return `อีก ${d} วัน`;
  return d === 0 ? 'เริ่มวันนี้' : `วันที่ ${dayNumber(startDate, today)}`;
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('th-TH', { timeZone: 'UTC', ...opts });
const short = fmt({ day: 'numeric', month: 'short' });
const long = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
export const formatShort = (iso: string) => short.format(ms(iso));
export const formatLong = (iso: string) => long.format(ms(iso));

export interface Benefit { name: string; from: string; note: string }
/** ค่าสมมติสำหรับเดโม ต้องยืนยันกับ HR */
export function benefitTimeline(startDate: string): Benefit[] {
  const [y, m] = startDate.split('-').map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const afterProbation = addDays(startDate, PROBATION_DAYS);
  return [
    { name: 'ประกันสังคม', from: startDate, note: 'เริ่มนับตั้งแต่วันแรก' },
    { name: 'เงินเดือนรอบแรก', from: monthEnd, note: 'โอนเข้าบัญชีสิ้นเดือน' },
    { name: 'ประกันกลุ่ม', from: afterProbation, note: 'หลังผ่านทดลองงาน' },
    { name: 'กองทุนสำรองเลี้ยงชีพ', from: afterProbation, note: 'หลังผ่านทดลองงาน' },
    { name: 'ลาพักร้อน', from: `${y + 1}${startDate.slice(4)}`, note: 'เมื่อทำงานครบ 1 ปี' },
  ];
}
