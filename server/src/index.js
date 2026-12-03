import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import './config.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import periodRoutes from './routes/periods.js';
import topicRoutes from './routes/topics.js';
import indicatorRoutes from './routes/indicators.js';
import assignmentRoutes from './routes/assignments.js';
import myRoutes from './routes/my.js';
import committeeRoutes from './routes/committee.js';
import reportRoutes from './routes/reports.js';
import backupRoutes from './routes/backup.js';
import uploadRoutes, { uploadDir } from './routes/uploads.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (req, res) => res.json({ status: 'success', message: 'API พร้อมใช้งาน' }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/periods', periodRoutes);
app.use('/api/topics', topicRoutes);
app.use('/api/indicators', indicatorRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/my', myRoutes);
app.use('/api/committee', committeeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/backup', backupRoutes);

// 404 สำหรับ API ที่ไม่มีอยู่
app.use('/api', (req, res) => {
  res.status(404).json({ status: 'error', message: 'ไม่พบ API ที่เรียก', data: null });
});

// ให้ frontend ที่ build แล้ว (client/dist) ทำงานร่วมกันได้
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Error handler กลาง
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 400 : 500);
  const message = err.code === 'LIMIT_FILE_SIZE' ? 'ไฟล์ใหญ่เกิน 5 MB' : err.message;
  if (status >= 500) console.error(err);
  res.status(status).json({ status: 'error', message: message || 'เกิดข้อผิดพลาด', data: null });
});

const PORT = Number(process.env.PORT) || 3000;
// ใน Docker ต้องฟัง 0.0.0.0 เพื่อให้ nginx (container Frontend) เข้าถึงได้
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => console.log(`API running at http://${HOST}:${PORT}`));
