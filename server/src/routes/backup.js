import { Router } from 'express';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError } from '../helpers.js';

const router = Router();
router.use(auth, allow('personnel'));

// ลำดับตารางสำหรับ backup/restore (เรียงตาม FK)
const TABLES = [
  'users', 'periods', 'topics', 'indicators', 'assignments',
  'self_assessments', 'evidence_items', 'committee_scores', 'evaluations',
];

// GET /api/backup  (สำรองข้อมูลทั้งระบบเป็น JSON)
router.get('/', ah(async (req, res) => {
  const data = {};
  for (const table of TABLES) data[table] = await q(`SELECT * FROM ${table}`);
  ok(res, { created_at: new Date().toISOString(), tables: data }, 'สำรองข้อมูลสำเร็จ');
}));

// POST /api/backup/restore  { tables: { users: [...], ... } }
router.post('/restore', ah(async (req, res) => {
  const tables = req.body.tables;
  if (!tables || typeof tables !== 'object') throw new HttpError(400, 'รูปแบบข้อมูลสำรองไม่ถูกต้อง');

  const conn = await (await import('../db.js')).pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of [...TABLES].reverse()) await conn.query(`DELETE FROM ${table}`);
    for (const table of TABLES) {
      const rows = tables[table] || [];
      for (const row of rows) {
        const keys = Object.keys(row);
        if (!keys.length) continue;
        const sql = `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
        await conn.query(sql, keys.map((k) => row[k]));
      }
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    ok(res, null, 'กู้คืนข้อมูลสำเร็จ');
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}));

export default router;
