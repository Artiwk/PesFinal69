import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields } from '../helpers.js';

const router = Router();

// GET /api/assignments?periodId=&evaluateeId=&committeeId=
router.get('/', auth, allow('personnel', 'committee'), ah(async (req, res) => {
  const params = [];
  const where = [];
  let sql = `SELECT a.*, p.name AS period_name,
               e.full_name AS evaluatee_name, c.full_name AS committee_name,
               ev.status AS evaluation_status
             FROM assignments a
             JOIN periods p ON p.id = a.period_id
             JOIN users e ON e.id = a.evaluatee_id
             JOIN users c ON c.id = a.committee_id
             LEFT JOIN evaluations ev ON ev.assignment_id = a.id`;

  if (req.query.periodId) { where.push('a.period_id = ?'); params.push(req.query.periodId); }
  if (req.query.evaluateeId) { where.push('a.evaluatee_id = ?'); params.push(req.query.evaluateeId); }
  if (req.query.committeeId) { where.push('a.committee_id = ?'); params.push(req.query.committeeId); }
  // กรรมการเห็นเฉพาะงานของตัวเอง
  if (req.user.role === 'committee') { where.push('a.committee_id = ?'); params.push(req.user.id); }

  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' ORDER BY e.full_name, c.full_name';
  ok(res, await q(sql, params));
}));

// POST /api/assignments  { period_id, evaluatee_id, committee_id, committee_role }
router.post('/', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['period_id', 'evaluatee_id', 'committee_id']);

  const evaluatee = await q("SELECT id FROM users WHERE id = ? AND role = 'evaluatee'", [req.body.evaluatee_id]);
  if (!evaluatee.length) throw new HttpError(400, 'ไม่พบผู้รับการประเมิน');
  const committee = await q("SELECT id FROM users WHERE id = ? AND role = 'committee'", [req.body.committee_id]);
  if (!committee.length) throw new HttpError(400, 'ไม่พบกรรมการผู้ประเมิน');

  try {
    const result = await q(
      'INSERT INTO assignments (period_id, evaluatee_id, committee_id, committee_role) VALUES (?,?,?,?)',
      [req.body.period_id, req.body.evaluatee_id, req.body.committee_id,
        req.body.committee_role === 'president' ? 'president' : 'member']
    );
    ok(res, { id: result.insertId }, 'มอบหมายกรรมการสำเร็จ', 201);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'มอบหมายกรรมการคนนี้ให้ผู้รับการประเมินแล้ว');
    throw err;
  }
}));

// DELETE /api/assignments/:id
router.delete('/:id', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q('SELECT id FROM assignments WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบการมอบหมาย');
  await q('DELETE FROM assignments WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบการมอบหมายสำเร็จ');
}));

export default router;
