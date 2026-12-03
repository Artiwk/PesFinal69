import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { auth } from '../auth.js';
import { ah, ok, HttpError } from '../helpers.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.join(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safe = path.basename(file.originalname).replace(/[^\w.\-ก-๙]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    const allow = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (allow.includes(file.mimetype)) return cb(null, true);
    cb(new HttpError(400, 'รองรับเฉพาะไฟล์ PDF หรือรูปภาพ (png, jpg, webp)'));
  },
});

// POST /api/uploads  (multipart form-data, field name: file)
router.post('/', auth, upload.single('file'), ah(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'กรุณาเลือกไฟล์');
  ok(res, {
    file_name: req.file.originalname,
    file_path: `/uploads/${req.file.filename}`,
  }, 'อัปโหลดไฟล์สำเร็จ', 201);
}));

export default router;
