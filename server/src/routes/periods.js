import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields } from '../helpers.js';

const router = Router();

// GET /api/periods
router.get('/', auth, ah(async (req, res) => {
  ok(res, await q('SELECT * FROM periods ORDER BY start_date DESC'));
}));

// GET /api/periods/:id
router.get('/:id', auth, ah(async (req, res) => {
  const rows = await q('SELECT * FROM periods WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบช่วงเวลาการประเมิน');
  ok(res, rows[0]);
}));

// POST /api/periods  { name, start_date, end_date, is_open }
router.post('/', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['name', 'start_date', 'end_date']);
  if (req.body.start_date > req.body.end_date) throw new HttpError(400, 'วันเริ่มต้องไม่เกินวันสิ้นสุด');
  const result = await q('INSERT INTO periods (name, start_date, end_date, is_open) VALUES (?,?,?,?)',
    [req.body.name, req.body.start_date, req.body.end_date, req.body.is_open ? 1 : 0]);
  ok(res, { id: result.insertId }, 'เพิ่มช่วงเวลาสำเร็จ', 201);
}));

// PUT /api/periods/:id
router.put('/:id', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['name', 'start_date', 'end_date']);
  if (req.body.start_date > req.body.end_date) throw new HttpError(400, 'วันเริ่มต้องไม่เกินวันสิ้นสุด');
  const rows = await q('SELECT id FROM periods WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบช่วงเวลาการประเมิน');
  await q('UPDATE periods SET name = ?, start_date = ?, end_date = ?, is_open = ? WHERE id = ?',
    [req.body.name, req.body.start_date, req.body.end_date, req.body.is_open ? 1 : 0, req.params.id]);
  ok(res, null, 'แก้ไขช่วงเวลาสำเร็จ');
}));

// DELETE /api/periods/:id
router.delete('/:id', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q('SELECT id FROM periods WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบช่วงเวลาการประเมิน');
  await q('DELETE FROM periods WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบช่วงเวลาสำเร็จ');
}));

export default router;
