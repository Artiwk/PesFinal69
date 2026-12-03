import jwt from 'jsonwebtoken';
import { HttpError } from './helpers.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret';

export function signToken(user) {
  // ลงนามด้วย HS256 เพื่อความปลอดภัยของ token
  return jwt.sign({ id: user.id, role: user.role, username: user.username }, SECRET, {
    expiresIn: '8h',
  });
}

export function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'ไม่พบ Token กรุณาเข้าสู่ระบบ'));
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    next(new HttpError(401, 'Token ไม่ถูกต้องหรือหมดอายุ'));
  }
}

export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'ไม่มีสิทธิ์เข้าถึงข้อมูลนี้'));
