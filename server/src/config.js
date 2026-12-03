import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// อ่านค่า từ server/.env เสมอ (ทับค่าที่ค้างอยู่ใน environment)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), override: true });
