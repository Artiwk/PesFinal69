import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields } from '../helpers.js';

const router = Router();

// GET /api/topics?periodId=1
router.get('/', auth, ah(async (req, res) => {
  const params = [];
  let sql = 'SELECT * FROM topics';
  if (req.query.periodId) {
    sql += ' WHERE period_id = ?';
    params.push(req.query.periodId);
  }
  sql += ' ORDER BY sort_order, id';
  ok(res, await q(sql, params));
}));

// POST /api/topics  { period_id, name, description, sort_order }
router.post('/', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['period_id', 'name']);
  const period = await q('SELECT id FROM periods WHERE id = ?', [req.body.period_id]);
  if (!period.length) throw new HttpError(404, 'ไม่พบช่วงเวลาการประเมิน');

  const result = await q('INSERT INTO topics (period_id, name, description, sort_order) VALUES (?,?,?,?)',
    [req.body.period_id, req.body.name, req.body.description || null, Number(req.body.sort_order || 0)]);
  ok(res, { id: result.insertId }, 'เพิ่มหัวข้อการประเมินสำเร็จ', 201);
}));

// PUT /api/topics/:id
router.put('/:id', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['name']);
  const rows = await q('SELECT id FROM topics WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบหัวข้อการประเมิน');
  await q('UPDATE topics SET name = ?, description = ?, sort_order = ? WHERE id = ?',
    [req.body.name, req.body.description || null, Number(req.body.sort_order || 0), req.params.id]);
  ok(res, null, 'แก้ไขหัวข้อสำเร็จ');
}));

// DELETE /api/topics/:id
router.delete('/:id', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q('SELECT id FROM topics WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบหัวข้อการประเมิน');
  await q('DELETE FROM topics WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบหัวข้อสำเร็จ');
}));

export default router;
