import type { ChecklistTemplate, ManpowerData } from './types';

type Target = Pick<ManpowerData, 'orgUnit' | 'position'>;

/** ตรงตำแหน่งก่อน แล้วหน่วยงาน แล้วแบบทั่วไป แม่แบบที่เงื่อนไขไม่ตรงจะไม่ถูกแนะนำ */
export function suggestTemplate(templates: ChecklistTemplate[], c: Target): ChecklistTemplate | undefined {
  const rank = (t: ChecklistTemplate) => {
    if ((t.orgUnit && t.orgUnit !== c.orgUnit) || (t.position && t.position !== c.position)) return -1;
    return (t.position ? 2 : 0) + (t.orgUnit ? 1 : 0);
  };
  return templates.filter((t) => rank(t) >= 0).sort((a, b) => rank(b) - rank(a))[0];
}
