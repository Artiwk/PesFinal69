import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { q } from '../db.js';
import { signToken, auth } from '../auth.js';
import { ah, ok, HttpError, requireFields, isEmail } from '../helpers.js';

const router = Router();

// POST /api/auth/login  { username, password }
router.post('/login', ah(async (req, res) => {
  requireFields(req.body, ['username', 'password']);
  const rows = await q('SELECT * FROM users WHERE username = ?', [req.body.username]);
  const user = rows[0];
  if (!user) throw new HttpError(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  const match = await bcrypt.compare(req.body.password, user.password_hash);
  if (!match) throw new HttpError(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');

  delete user.password_hash;
  ok(res, { token: signToken(user), user }, 'เข้าสู่ระบบสำเร็จ');
}));

// POST /api/auth/register  { username, password, full_name, email, phone, department, position }
router.post('/register', ah(async (req, res) => {
  requireFields(req.body, ['username', 'password', 'full_name']);
  if (String(req.body.password).length < 6) throw new HttpError(400, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  if (req.body.email && !isEmail(req.body.email)) throw new HttpError(400, 'รูปแบบอีเมลไม่ถูกต้อง');
  const exists = await q('SELECT id FROM users WHERE username = ?', [req.body.username]);
  if (exists.length) throw new HttpError(409, 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว');

  const hash = await bcrypt.hash(String(req.body.password), 10);
  const result = await q(
    `INSERT INTO users (username, password_hash, full_name, email, phone, department, position, role)
     VALUES (?,?,?,?,?,?,?, 'evaluatee')`,
    [req.body.username, hash, req.body.full_name, req.body.email || null, req.body.phone || null,
      req.body.department || null, req.body.position || null]
  );
  ok(res, { id: result.insertId }, 'ลงทะเบียนสำเร็จ', 201);
}));

// GET /api/auth/me
router.get('/me', auth, ah(async (req, res) => {
  const rows = await q(
    'SELECT id, username, full_name, email, phone, department, position, role, must_change_password FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!rows.length) throw new HttpError(404, 'ไม่พบผู้ใช้งาน');
  ok(res, rows[0]);
}));

// POST /api/auth/change-password  { old_password, new_password }
router.post('/change-password', auth, ah(async (req, res) => {
  requireFields(req.body, ['old_password', 'new_password']);
  if (String(req.body.new_password).length < 6) throw new HttpError(400, 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');

  const rows = await q('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบผู้ใช้งาน');
  const match = await bcrypt.compare(String(req.body.old_password), rows[0].password_hash);
  if (!match) throw new HttpError(400, 'รหัสผ่านเดิมไม่ถูกต้อง');

  const hash = await bcrypt.hash(String(req.body.new_password), 10);
  await q('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, req.user.id]);
  ok(res, null, 'เปลี่ยนรหัสผ่านสำเร็จ');
}));

export default router;
