import { q } from './db.js';
import { HttpError, periodIsOpen } from './helpers.js';

// หาช่วงเวลาที่ใช้อยู่ (ถ้าไม่ส่ง periodId มา ใช้ช่วงล่าสุด)
export async function resolvePeriod(periodId) {
  if (periodId) {
    const rows = await q('SELECT * FROM periods WHERE id = ?', [periodId]);
    if (!rows.length) throw new HttpError(404, 'ไม่พบช่วงเวลาการประเมิน');
    return rows[0];
  }
  const rows = await q('SELECT * FROM periods ORDER BY start_date DESC LIMIT 1');
  if (!rows.length) throw new HttpError(404, 'ยังไม่มีช่วงเวลาการประเมิน');
  return rows[0];
}

export async function assertPeriodOpen(period) {
  if (!periodIsOpen(period)) throw new HttpError(403, 'ช่วงเวลาการประเมินยังไม่เปิดหรือปิดแล้ว');
}

/**
 * ดึงโครงสร้างหัวข้อ + ตัวชี้วัด พร้อมข้อมูลของผู้รับการประเมิน
 * และ (ถ้าส่ง assignmentId) คะแนน/ความคิดเห็นของกรรมการคนนั้น
 */
export async function buildAssessment(period, evaluateeId, assignmentId = null) {
  const topics = await q('SELECT * FROM topics WHERE period_id = ? ORDER BY sort_order, id', [period.id]);

  const indicators = await q(
    `SELECT i.*, sa.id AS assessment_id, sa.self_score
     FROM indicators i
     JOIN topics t ON t.id = i.topic_id
     LEFT JOIN self_assessments sa ON sa.indicator_id = i.id AND sa.evaluatee_id = ?
     WHERE t.period_id = ?
     ORDER BY t.sort_order, i.sort_order, i.id`,
    [evaluateeId, period.id]
  );

  const items = await q(
    `SELECT ei.*, sa.indicator_id
     FROM evidence_items ei
     JOIN self_assessments sa ON sa.id = ei.assessment_id
     WHERE sa.evaluatee_id = ?`,
    [evaluateeId]
  );

  let scores = [];
  if (assignmentId) {
    scores = await q('SELECT * FROM committee_scores WHERE assignment_id = ?', [assignmentId]);
  }

  const map = new Map(indicators.map((i) => [i.id, { ...i, items: [], committee_score: null, committee_comment: null }]));
  for (const item of items) {
    const ind = map.get(item.indicator_id);
    if (ind) ind.items.push(item);
  }
  for (const s of scores) {
    const ind = map.get(s.indicator_id);
    if (ind) {
      ind.committee_score = s.score;
      ind.committee_comment = s.comment;
    }
  }

  const result = topics.map((t) => ({
    ...t,
    indicators: [...map.values()].filter((i) => i.topic_id === t.id),
  }));

  return { topics: result, indicators: [...map.values()] };
}

// ร้อยละความคืบหน้าของผู้รับการประเมิน
export function progressOf(indicators) {
  const total = indicators.length;
  const done = indicators.filter((i) => i.self_score !== null || i.items.length > 0).length;
  return { total, done, percent: total ? Math.round((done / total) * 1000) / 10 : 0 };
}
