import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, weightedPercent } from '../helpers.js';
import { resolvePeriod, assertPeriodOpen, buildAssessment } from '../evaluation.js';

const router = Router();
router.use(auth, allow('committee'));

// ตรวจว่า assignment นี้เป็นของกรรมการที่ล็อกอินอยู่
async function ownAssignment(id, userId) {
  const rows = await q(
    `SELECT a.*, p.name AS period_name, p.start_date, p.end_date, p.is_open,
            e.full_name AS evaluatee_name, e.department, e.position, e.email
     FROM assignments a
     JOIN periods p ON p.id = a.period_id
     JOIN users e ON e.id = a.evaluatee_id
     WHERE a.id = ? AND a.committee_id = ?`,
    [id, userId]
  );
  if (!rows.length) throw new HttpError(404, 'ไม่พบงานประเมินนี้');
  return rows[0];
}

// GET /api/committee/assignments  (รายชื่อผู้รับการประเมินที่ต้องประเมิน)
router.get('/assignments', ah(async (req, res) => {
  let sql = `SELECT a.id, a.committee_role, a.period_id,
               p.name AS period_name, p.start_date, p.end_date, p.is_open,
               e.id AS evaluatee_id, e.full_name AS evaluatee_name, e.department, e.position,
               ev.status, ev.summary_comment, ev.signature_path, ev.submitted_at
             FROM assignments a
             JOIN periods p ON p.id = a.period_id
             JOIN users e ON e.id = a.evaluatee_id
             LEFT JOIN evaluations ev ON ev.assignment_id = a.id
             WHERE a.committee_id = ?`;
  const params = [req.user.id];
  if (req.query.periodId) {
    sql += ' AND a.period_id = ?';
    params.push(req.query.periodId);
  }
  sql += ' ORDER BY e.full_name';
  const rows = await q(sql, params);

  // เพิ่มความคืบหน้า/คะแนนของแต่ละงาน
  for (const row of rows) {
    const period = { id: row.period_id };
    const { indicators } = await buildAssessment(period, row.evaluatee_id, row.id);
    const scores = {};
    let scored = 0;
    for (const ind of indicators) {
      if (ind.committee_score !== null) {
        scores[ind.id] = ind.committee_score;
        scored += 1;
      }
    }
    row.scored = scored;
    row.total_indicators = indicators.length;
    row.percent = weightedPercent(scores, indicators);
  }
  ok(res, rows);
}));

// GET /api/committee/assignments/:id  (รายละเอียดสำหรับให้คะแนน)
router.get('/assignments/:id', ah(async (req, res) => {
  const assignment = await ownAssignment(req.params.id, req.user.id);
  const { topics, indicators } = await buildAssessment(
    { id: assignment.period_id }, assignment.evaluatee_id, assignment.id
  );
  const evalRows = await q('SELECT * FROM evaluations WHERE assignment_id = ?', [assignment.id]);
  const scores = {};
  for (const ind of indicators) if (ind.committee_score !== null) scores[ind.id] = ind.committee_score;

  ok(res, {
    assignment,
    topics,
    evaluation: evalRows[0] || null,
    percent: weightedPercent(scores, indicators),
    scored: Object.keys(scores).length,
    total_indicators: indicators.length,
  });
}));

// PUT /api/committee/assignments/:id/scores/:indicatorId  { score, comment }
router.put('/assignments/:id/scores/:indicatorId', ah(async (req, res) => {
  const assignment = await ownAssignment(req.params.id, req.user.id);
  await assertPeriodOpen({ is_open: assignment.is_open, start_date: assignment.start_date, end_date: assignment.end_date });

  if (assignment.status === 'submitted') {
    throw new HttpError(400, 'ส่งผลการประเมินแล้ว ไม่สามารถแก้ไขได้');
  }

  const ind = await q(
    `SELECT i.id, i.eval_type FROM indicators i JOIN topics t ON t.id = i.topic_id
     WHERE i.id = ? AND t.period_id = ?`,
    [req.params.indicatorId, assignment.period_id]
  );
  if (!ind.length) throw new HttpError(404, 'ไม่พบตัวชี้วัดในช่วงเวลานี้');

  const score = Number(req.body.score);
  const max = ind[0].eval_type === 'yesno' ? 1 : 4;
  if (!Number.isInteger(score) || score < 0 || score > max) {
    throw new HttpError(400, `คะแนนต้องเป็นจำนวนเต็ม 0 - ${max}`);
  }

  await q(
    `INSERT INTO committee_scores (assignment_id, indicator_id, score, comment) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment)`,
    [assignment.id, req.params.indicatorId, score, req.body.comment || null]
  );
  // บันทึกเป็นร่างอัตโนมัติ
  await q(
    `INSERT INTO evaluations (assignment_id, status) VALUES (?, 'draft')
     ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP`,
    [assignment.id]
  );
  ok(res, null, 'บันทึกคะแนนสำเร็จ');
}));

// PUT /api/committee/assignments/:id  { summary_comment, signature_path }
router.put('/assignments/:id', ah(async (req, res) => {
  const assignment = await ownAssignment(req.params.id, req.user.id);
  if (assignment.status === 'submitted') throw new HttpError(400, 'ส่งผลการประเมินแล้ว ไม่สามารถแก้ไขได้');

  await q(
    `INSERT INTO evaluations (assignment_id, summary_comment, signature_path, status) VALUES (?,?,?, 'draft')
     ON DUPLICATE KEY UPDATE summary_comment = VALUES(summary_comment),
       signature_path = COALESCE(VALUES(signature_path), signature_path), updated_at = CURRENT_TIMESTAMP`,
    [assignment.id, req.body.summary_comment || null, req.body.signature_path || null]
  );
  ok(res, null, 'บันทึกความคิดเห็น/ลายเซ็นสำเร็จ');
}));

// POST /api/committee/assignments/:id/submit  (ยืนยันและส่งผล)
router.post('/assignments/:id/submit', ah(async (req, res) => {
  const assignment = await ownAssignment(req.params.id, req.user.id);
  if (assignment.status === 'submitted') throw new HttpError(400, 'ส่งผลการประเมินแล้ว');

  const { indicators } = await buildAssessment({ id: assignment.period_id }, assignment.evaluatee_id, assignment.id);
  const unscored = indicators.filter((i) => i.committee_score === null);
  if (unscored.length) throw new HttpError(400, `ยังให้คะแนนไม่ครบ (เหลือ ${unscored.length} ตัวชี้วัด)`);

  const evalRows = await q('SELECT * FROM evaluations WHERE assignment_id = ?', [assignment.id]);
  if (!evalRows.length || !evalRows[0].signature_path) throw new HttpError(400, 'กรุณาแนบลายเซ็นก่อนส่งผล');
  if (!evalRows[0].summary_comment) throw new HttpError(400, 'กรุณากรอกความคิดเห็นสรุป');

  await q(`UPDATE evaluations SET status = 'submitted', submitted_at = NOW() WHERE assignment_id = ?`,
    [assignment.id]);
  ok(res, null, 'ยืนยันและส่งผลการประเมินสำเร็จ');
}));

export default router;
