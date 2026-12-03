import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields, periodIsOpen } from '../helpers.js';
import { resolvePeriod, assertPeriodOpen, buildAssessment, progressOf } from '../evaluation.js';

const router = Router();
router.use(auth, allow('evaluatee'));

// GET /api/my/assessment?periodId=1  (ข้อมูลตัวชี้วัด + การประเมินตนเอง + ความคิดเห็นกรรมการ)
router.get('/assessment', ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);
  const { topics, indicators } = await buildAssessment(period, req.user.id);

  // ความคิดเห็นของกรรมการ (เห็นเฉพาะที่ยืนยันผลแล้ว)
  const comments = await q(
    `SELECT a.id AS assignment_id, u.full_name AS committee_name, a.committee_role,
            ev.summary_comment, ev.submitted_at
     FROM assignments a
     JOIN users u ON u.id = a.committee_id
     JOIN evaluations ev ON ev.assignment_id = a.id AND ev.status = 'submitted'
     WHERE a.evaluatee_id = ? AND a.period_id = ?`,
    [req.user.id, period.id]
  );

  // แนบความคิดเห็น/คะแนนรายตัวชี้วัดของกรรมการที่ยืนยันผลแล้ว
  const details = await q(
    `SELECT cs.indicator_id, cs.score, cs.comment, u.full_name AS committee_name, a.committee_role
     FROM committee_scores cs
     JOIN assignments a ON a.id = cs.assignment_id
     JOIN users u ON u.id = a.committee_id
     JOIN evaluations ev ON ev.assignment_id = a.id AND ev.status = 'submitted'
     WHERE a.evaluatee_id = ? AND a.period_id = ?`,
    [req.user.id, period.id]
  );
  for (const ind of indicators) ind.committee_comments = [];
  for (const d of details) {
    const ind = indicators.find((i) => i.id === d.indicator_id);
    if (ind) ind.committee_comments.push(d);
  }

  ok(res, { period, is_open: periodIsOpen(period), topics, progress: progressOf(indicators), committee_comments: comments });
}));

// GET /api/my/progress?periodId=1
router.get('/progress', ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);
  const { indicators } = await buildAssessment(period, req.user.id);
  ok(res, { period, progress: progressOf(indicators) });
}));

// PUT /api/my/assessments/:indicatorId  { self_score }
router.put('/assessments/:indicatorId', ah(async (req, res) => {
  const period = await resolvePeriod(req.body.period_id);
  await assertPeriodOpen(period);

  const rows = await q(
    `SELECT i.id, i.eval_type FROM indicators i JOIN topics t ON t.id = i.topic_id
     WHERE i.id = ? AND t.period_id = ?`,
    [req.params.indicatorId, period.id]
  );
  if (!rows.length) throw new HttpError(404, 'ไม่พบตัวชี้วัดในช่วงเวลานี้');

  const score = Number(req.body.self_score);
  const max = rows[0].eval_type === 'yesno' ? 1 : 4;
  if (!Number.isInteger(score) || score < 0 || score > max) {
    throw new HttpError(400, `คะแนนต้องเป็นจำนวนเต็ม 0 - ${max}`);
  }

  await q(
    `INSERT INTO self_assessments (indicator_id, evaluatee_id, self_score) VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE self_score = VALUES(self_score)`,
    [req.params.indicatorId, req.user.id, score]
  );
  ok(res, null, 'บันทึกคะแนนประเมินตนเองสำเร็จ');
}));

// POST /api/my/assessments/:indicatorId/items  { detail, evidence_url, file_name, file_path }
router.post('/assessments/:indicatorId/items', ah(async (req, res) => {
  const period = await resolvePeriod(req.body.period_id);
  await assertPeriodOpen(period);
  requireFields(req.body, ['detail']);

  const found = await q(
    `SELECT i.id FROM indicators i JOIN topics t ON t.id = i.topic_id
     WHERE i.id = ? AND t.period_id = ?`,
    [req.params.indicatorId, period.id]
  );
  if (!found.length) throw new HttpError(404, 'ไม่พบตัวชี้วัดในช่วงเวลานี้');

  // สร้างแถวการประเมินตนเองถ้ายังไม่มี แล้วจึงผูกหลักฐาน
  await q(
    `INSERT INTO self_assessments (indicator_id, evaluatee_id) VALUES (?,?)
     ON DUPLICATE KEY UPDATE indicator_id = indicator_id`,
    [req.params.indicatorId, req.user.id]
  );
  const sa = await q('SELECT id FROM self_assessments WHERE indicator_id = ? AND evaluatee_id = ?',
    [req.params.indicatorId, req.user.id]);

  const result = await q(
    `INSERT INTO evidence_items (assessment_id, detail, evidence_url, file_name, file_path)
     VALUES (?,?,?,?,?)`,
    [sa[0].id, req.body.detail, req.body.evidence_url || null,
      req.body.file_name || null, req.body.file_path || null]
  );
  ok(res, { id: result.insertId }, 'เพิ่มรายละเอียดการประเมินสำเร็จ', 201);
}));

// PUT /api/my/items/:id
router.put('/items/:id', ah(async (req, res) => {
  const period = await resolvePeriod(req.body.period_id);
  await assertPeriodOpen(period);
  requireFields(req.body, ['detail']);

  const rows = await q(
    `SELECT ei.id FROM evidence_items ei
     JOIN self_assessments sa ON sa.id = ei.assessment_id
     WHERE ei.id = ? AND sa.evaluatee_id = ?`,
    [req.params.id, req.user.id]
  );
  if (!rows.length) throw new HttpError(404, 'ไม่พบรายการนี้');

  await q('UPDATE evidence_items SET detail = ?, evidence_url = ?, file_name = ?, file_path = ? WHERE id = ?',
    [req.body.detail, req.body.evidence_url || null, req.body.file_name || null, req.body.file_path || null,
      req.params.id]);
  ok(res, null, 'แก้ไขรายละเอียดสำเร็จ');
}));

// DELETE /api/my/items/:id
router.delete('/items/:id', ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);
  await assertPeriodOpen(period);

  const rows = await q(
    `SELECT ei.id FROM evidence_items ei
     JOIN self_assessments sa ON sa.id = ei.assessment_id
     WHERE ei.id = ? AND sa.evaluatee_id = ?`,
    [req.params.id, req.user.id]
  );
  if (!rows.length) throw new HttpError(404, 'ไม่พบรายการนี้');
  await q('DELETE FROM evidence_items WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบรายการสำเร็จ');
}));

export default router;
