import { Router } from 'express';
import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, weightedPercent } from '../helpers.js';
import { resolvePeriod, buildAssessment } from '../evaluation.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontPath = path.join(__dirname, '../../assets/fonts/Sarabun-Regular.ttf');

// GET /api/reports/summary?periodId=1  (สถิติภาพรวม)
router.get('/summary', auth, allow('personnel', 'evaluatee'), ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);

  const evaluatees = await q(
    `SELECT COUNT(DISTINCT a.evaluatee_id) AS total FROM assignments a WHERE a.period_id = ?`, [period.id]
  );
  const committees = await q(
    `SELECT COUNT(DISTINCT a.committee_id) AS total FROM assignments a WHERE a.period_id = ?`, [period.id]
  );
  const assignments = await q(
    `SELECT a.*, ev.status FROM assignments a
     LEFT JOIN evaluations ev ON ev.assignment_id = a.id
     WHERE a.period_id = ?`, [period.id]
  );
  const indicators = await q(
    `SELECT i.id FROM indicators i JOIN topics t ON t.id = i.topic_id WHERE t.period_id = ?`, [period.id]
  );

  const submitted = assignments.filter((a) => a.status === 'submitted');
  const scores = [];
  for (const a of assignments) {
    const { indicators: inds } = await buildAssessment({ id: period.id }, a.evaluatee_id, a.id);
    const map = {};
    for (const i of inds) if (i.committee_score !== null) map[i.id] = i.committee_score;
    if (Object.keys(map).length) scores.push(weightedPercent(map, inds));
  }

  // ความคืบหน้าการบันทึกข้อมูลของผู้รับการประเมิน
  const selfDone = await q(
    `SELECT COUNT(DISTINCT sa.indicator_id) AS total FROM self_assessments sa
     JOIN indicators i ON i.id = sa.indicator_id
     JOIN topics t ON t.id = i.topic_id
     WHERE t.period_id = ?`, [period.id]
  );

  ok(res, {
    period,
    total_evaluatees: evaluatees[0].total,
    total_committees: committees[0].total,
    total_assignments: assignments.length,
    submitted: submitted.length,
    draft: assignments.filter((a) => a.status === 'draft').length,
    not_started: assignments.filter((a) => !a.status).length,
    total_indicators: indicators.length,
    avg_score: scores.length ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 10) / 10 : 0,
    self_assessed_indicators: selfDone[0].total,
  });
}));

// GET /api/reports/results?periodId=1  (รายงานรายบุคคล + สถานะกรรมการ)
router.get('/results', auth, allow('personnel', 'committee'), ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);
  const evaluatees = await q(
    `SELECT DISTINCT u.id, u.full_name, u.department, u.position
     FROM users u JOIN assignments a ON a.evaluatee_id = u.id
     WHERE a.period_id = ? ORDER BY u.full_name`, [period.id]
  );

  const result = [];
  for (const e of evaluatees) {
    const { indicators } = await buildAssessment({ id: period.id }, e.id);
    const done = indicators.filter((i) => i.self_score !== null || i.items.length > 0).length;
    const committees = await q(
      `SELECT a.id, a.committee_role, u.full_name AS committee_name, ev.status, ev.submitted_at
       FROM assignments a JOIN users u ON u.id = a.committee_id
       LEFT JOIN evaluations ev ON ev.assignment_id = a.id
       WHERE a.period_id = ? AND a.evaluatee_id = ? ORDER BY a.committee_role DESC, u.full_name`,
      [period.id, e.id]
    );

    const percents = [];
    for (const c of committees) {
      const detail = await buildAssessment({ id: period.id }, e.id, c.id);
      const map = {};
      for (const i of detail.indicators) if (i.committee_score !== null) map[i.id] = i.committee_score;
      c.scored = Object.keys(map).length;
      c.total_indicators = detail.indicators.length;
      c.percent = weightedPercent(map, detail.indicators);
      if (c.status === 'submitted') percents.push(c.percent);
    }

    result.push({
      ...e,
      completion_percent: indicators.length ? Math.round((done / indicators.length) * 1000) / 10 : 0,
      committees,
      final_percent: percents.length
        ? Math.round((percents.reduce((s, v) => s + v, 0) / percents.length) * 10) / 10 : 0,
    });
  }
  ok(res, { period, rows: result });
}));

// GET /api/reports/evaluatees/:id?periodId=1  (รายละเอียดรายบุคคล)
router.get('/evaluatees/:id', auth, ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);

  // ผู้รับการประเมินดูของตัวเองได้เท่านั้น
  if (req.user.role === 'evaluatee' && Number(req.user.id) !== Number(req.params.id)) {
    throw new HttpError(403, 'ไม่มีสิทธิ์ดูข้อมูลของผู้อื่น');
  }

  const userRows = await q(
    'SELECT id, full_name, department, position, email FROM users WHERE id = ?', [req.params.id]);
  if (!userRows.length) throw new HttpError(404, 'ไม่พบผู้รับการประเมิน');

  const { topics } = await buildAssessment(period, req.params.id);

  const committees = await q(
    `SELECT a.id, a.committee_role, u.full_name AS committee_name,
            ev.status, ev.summary_comment, ev.signature_path, ev.submitted_at
     FROM assignments a JOIN users u ON u.id = a.committee_id
     LEFT JOIN evaluations ev ON ev.assignment_id = a.id
     WHERE a.period_id = ? AND a.evaluatee_id = ?
     ORDER BY a.committee_role DESC, u.full_name`,
    [period.id, req.params.id]
  );

  for (const c of committees) {
    const { indicators } = await buildAssessment({ id: period.id }, req.params.id, c.id);
    c.scores = indicators.map((i) => ({
      indicator_id: i.id, indicator_name: i.name, weight: i.weight,
      score: i.committee_score, comment: i.committee_comment,
    }));
    const map = {};
    for (const i of indicators) if (i.committee_score !== null) map[i.id] = i.committee_score;
    c.percent = weightedPercent(map, indicators);
  }

  ok(res, { period, user: userRows[0], topics, committees });
}));

// GET /api/reports/evaluatees/:id/pdf?periodId=1  (Export PDF)
router.get('/evaluatees/:id/pdf', auth, ah(async (req, res) => {
  const period = await resolvePeriod(req.query.periodId);
  if (req.user.role === 'evaluatee' && Number(req.user.id) !== Number(req.params.id)) {
    throw new HttpError(403, 'ไม่มีสิทธิ์ดูข้อมูลของผู้อื่น');
  }

  const userRows = await q('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!userRows.length) throw new HttpError(404, 'ไม่พบผู้รับการประเมิน');
  const user = userRows[0];

  const { indicators } = await buildAssessment(period, req.params.id);
  const committees = await q(
    `SELECT a.id, a.committee_role, u.full_name AS committee_name, ev.summary_comment, ev.status
     FROM assignments a JOIN users u ON u.id = a.committee_id
     LEFT JOIN evaluations ev ON ev.assignment_id = a.id
     WHERE a.period_id = ? AND a.evaluatee_id = ?`,
    [period.id, req.params.id]
  );

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="evaluation-${user.id}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  if (fs.existsSync(fontPath)) doc.font(fontPath);
  doc.pipe(res);

  doc.fontSize(16).text('รายงานผลการประเมินบุคลากร', { align: 'center' });
  doc.fontSize(11).text(`ช่วงเวลาประเมิน: ${period.name} (${period.start_date} - ${period.end_date})`, { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`ชื่อ: ${user.full_name}`);
  doc.text(`ตำแหน่ง: ${user.position || '-'}   แผนก: ${user.department || '-'}`);
  doc.moveDown();

  let totalWeight = 0;
  let weighted = 0;
  for (const ind of indicators) {
    totalWeight += Number(ind.weight);
    const score = ind.self_score ?? 0;
    weighted += Number(score) * Number(ind.weight);
    doc.fontSize(11).text(
      `${ind.name} (น้ำหนัก ${ind.weight}) | ประเมินตนเอง: ${ind.self_score ?? '-'} | หลักฐาน: ${ind.items.length} รายการ`,
      { width: 500 }
    );
    if (ind.detail) doc.fontSize(9).fillColor('#555').text(ind.detail, { width: 500 }).fillColor('black');
    for (const item of ind.items) {
      doc.fontSize(9).text(`  - ${item.detail}`, { width: 480 });
    }
    doc.moveDown(0.3);
  }

  doc.moveDown();
  doc.fontSize(12).text(
    `รวมน้ำหนัก ${totalWeight} | คะแนนถ่วงน้ำหนัก (ประเมินตนเอง) ${totalWeight ? Math.round((weighted / (totalWeight * 4)) * 1000) / 10 : 0}%`
  );

  doc.moveDown();
  doc.fontSize(12).text('ความคิดเห็นของกรรมการ');
  for (const c of committees) {
    doc.fontSize(10).text(`${c.committee_name} (${c.committee_role === 'president' ? 'ประธาน' : 'กรรมการ'}) - ${c.status === 'submitted' ? 'ยืนยันแล้ว' : 'ยังไม่ยืนยัน'}`);
    doc.fontSize(10).fillColor('#333').text(c.summary_comment || '-', { width: 480 }).fillColor('black');
    doc.moveDown(0.5);
  }

  doc.end();
}));

export default router;
