import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields } from '../helpers.js';

const router = Router();

// GET /api/indicators?topicId=1 หรือ ?periodId=1
router.get('/', auth, ah(async (req, res) => {
  const params = [];
  let sql = 'SELECT i.*, t.name AS topic_name FROM indicators i JOIN topics t ON t.id = i.topic_id';
  const where = [];
  if (req.query.topicId) {
    where.push('i.topic_id = ?');
    params.push(req.query.topicId);
  }
  if (req.query.periodId) {
    where.push('t.period_id = ?');
    params.push(req.query.periodId);
  }
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' ORDER BY t.sort_order, i.sort_order, i.id';
  ok(res, await q(sql, params));
}));

// POST /api/indicators  { topic_id, name, detail, weight, eval_type, evidence_type }
router.post('/', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['topic_id', 'name', 'weight']);
  const weight = Number(req.body.weight);
  if (!(weight > 0)) throw new HttpError(400, 'น้ำหนักคะแนนต้องมากกว่า 0');
  const evalType = req.body.eval_type === 'yesno' ? 'yesno' : 'scale';
  const evidenceType = ['none', 'file', 'url', 'both'].includes(req.body.evidence_type)
    ? req.body.evidence_type : 'none';

  const topic = await q('SELECT id FROM topics WHERE id = ?', [req.body.topic_id]);
  if (!topic.length) throw new HttpError(404, 'ไม่พบหัวข้อการประเมิน');

  const result = await q(
    `INSERT INTO indicators (topic_id, name, detail, weight, eval_type, evidence_type, sort_order)
     VALUES (?,?,?,?,?,?,?)`,
    [req.body.topic_id, req.body.name, req.body.detail || null, weight, evalType, evidenceType,
      Number(req.body.sort_order || 0)]
  );
  ok(res, { id: result.insertId }, 'เพิ่มตัวชี้วัดสำเร็จ', 201);
}));

// PUT /api/indicators/:id
router.put('/:id', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['name', 'weight']);
  const weight = Number(req.body.weight);
  if (!(weight > 0)) throw new HttpError(400, 'น้ำหนักคะแนนต้องมากกว่า 0');
  const rows = await q('SELECT id FROM indicators WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบตัวชี้วัด');

  await q(
    `UPDATE indicators SET name = ?, detail = ?, weight = ?, eval_type = ?, evidence_type = ?, sort_order = ?
     WHERE id = ?`,
    [req.body.name, req.body.detail || null, weight,
      req.body.eval_type === 'yesno' ? 'yesno' : 'scale',
      ['none', 'file', 'url', 'both'].includes(req.body.evidence_type) ? req.body.evidence_type : 'none',
      Number(req.body.sort_order || 0), req.params.id]
  );
  ok(res, null, 'แก้ไขตัวชี้วัดสำเร็จ');
}));

// DELETE /api/indicators/:id
router.delete('/:id', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q('SELECT id FROM indicators WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบตัวชี้วัด');
  await q('DELETE FROM indicators WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบตัวชี้วัดสำเร็จ');
}));

export default router;
