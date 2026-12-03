import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';
import { ah, ok, HttpError, requireFields, isEmail } from '../helpers.js';

const router = Router();
const ROLES = ['personnel', 'evaluatee', 'committee'];
const publicFields = 'id, username, full_name, email, phone, department, position, role, must_change_password, created_at';

// GET /api/users?role=committee
router.get('/', auth, allow('personnel'), ah(async (req, res) => {
  const params = [];
  let sql = `SELECT ${publicFields} FROM users`;
  if (req.query.role) {
    sql += ' WHERE role = ?';
    params.push(req.query.role);
  }
  sql += ' ORDER BY id DESC';
  ok(res, await q(sql, params));
}));

// GET /api/users/:id
router.get('/:id', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q(`SELECT ${publicFields} FROM users WHERE id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบผู้ใช้งาน');
  ok(res, rows[0]);
}));

// POST /api/users  { username, password, full_name, role, email, ... }
router.post('/', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['username', 'password', 'full_name', 'role']);
  if (!ROLES.includes(req.body.role)) throw new HttpError(400, 'role ต้องเป็น personnel / evaluatee / committee');
  if (String(req.body.password).length < 6) throw new HttpError(400, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  if (req.body.email && !isEmail(req.body.email)) throw new HttpError(400, 'รูปแบบอีเมลไม่ถูกต้อง');

  const exists = await q('SELECT id FROM users WHERE username = ?', [req.body.username]);
  if (exists.length) throw new HttpError(409, 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว');

  const hash = await bcrypt.hash(String(req.body.password), 10);
  const result = await q(
    `INSERT INTO users (username, password_hash, full_name, email, phone, department, position, role)
     VALUES (?,?,?,?,?,?,?,?)`,
    [req.body.username, hash, req.body.full_name, req.body.email || null, req.body.phone || null,
      req.body.department || null, req.body.position || null, req.body.role]
  );
  ok(res, { id: result.insertId }, 'เพิ่มผู้ใช้งานสำเร็จ', 201);
}));

// PUT /api/users/me (แก้ไขข้อมูลส่วนตัว)
router.put('/me', auth, ah(async (req, res) => {
  requireFields(req.body, ['full_name']);
  if (req.body.email && !isEmail(req.body.email)) throw new HttpError(400, 'รูปแบบอีเมลไม่ถูกต้อง');
  await q('UPDATE users SET full_name = ?, email = ?, phone = ?, department = ?, position = ? WHERE id = ?',
    [req.body.full_name, req.body.email || null, req.body.phone || null,
      req.body.department || null, req.body.position || null, req.user.id]);
  ok(res, null, 'บันทึกข้อมูลส่วนตัวสำเร็จ');
}));

// PUT /api/users/:id
router.put('/:id', auth, allow('personnel'), ah(async (req, res) => {
  requireFields(req.body, ['full_name']);
  if (req.body.role && !ROLES.includes(req.body.role)) throw new HttpError(400, 'role ไม่ถูกต้อง');
  if (req.body.email && !isEmail(req.body.email)) throw new HttpError(400, 'รูปแบบอีเมลไม่ถูกต้อง');
  await q(`UPDATE users SET full_name = ?, email = ?, phone = ?, department = ?, position = ?, role = ? WHERE id = ?`,
    [req.body.full_name, req.body.email || null, req.body.phone || null, req.body.department || null,
      req.body.position || null, req.body.role || 'evaluatee', req.params.id]);
  ok(res, null, 'แก้ไขข้อมูลสำเร็จ');
}));

// PUT /api/users/:id/password  (Reset Password -> คืนรหัสผ่านใหม่)
router.put('/:id/password', auth, allow('personnel'), ah(async (req, res) => {
  const rows = await q('SELECT id FROM users WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบผู้ใช้งาน');

  const newPassword = String(Math.floor(100000 + Math.random() * 900000));
  const hash = await bcrypt.hash(newPassword, 10);
  await q('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [hash, req.params.id]);
  ok(res, { password: newPassword }, 'รีเซ็ตรหัสผ่านสำเร็จ');
}));

// DELETE /api/users/:id
router.delete('/:id', auth, allow('personnel'), ah(async (req, res) => {
  if (Number(req.params.id) === Number(req.user.id)) throw new HttpError(400, 'ไม่สามารถลบตัวเองได้');
  const rows = await q('SELECT id FROM users WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'ไม่พบผู้ใช้งาน');
  await q('DELETE FROM users WHERE id = ?', [req.params.id]);
  ok(res, null, 'ลบผู้ใช้งานสำเร็จ');
}));

export default router;
