# ระบบประเมินบุคลากร (ตามเกณฑ์การแข่งขันทักษะวิชาชีพ รายการที่ 57)

เว็บแอประบบประเมินผลการปฏิบัติงานบุคลากร 3 บทบาท: ฝ่ายบุคลากร / ผู้รับการประเมิน / กรรมการผู้ประเมิน
เทคโนโลยี: **Vue 3 + Vite** (frontend) · **Express + mysql2** (API) · **MariaDB** (ฐานข้อมูล) · JWT + bcrypt

## โครงสร้างโปรเจกต์

```
database/schema.sql      โครงสร้างฐานข้อมูล 9 ตาราง (import ผ่าน HeidiSQL หรือ auto-init ของ Docker)
docker-compose.yml       MariaDB 11 (พอร์ต 3307)
server/                  REST API (Express, ESM)
  src/index.js           จุดเริ่มเซิร์ฟเวอร์ + error handler
  src/db.js              connection pool ของ mysql2
  src/auth.js            JWT + middleware ตรวจสิทธิ์ตามบทบาท
  src/evaluation.js      คำนวณโครงสร้างหัวข้อ/ตัวชี้วัด และความคืบหน้า
  src/routes/*.js        route แยกตามหมวด (auth, users, periods, topics, ...)
  seed.js                สร้างข้อมูลตัวอย่าง
  assets/fonts/          ฟอนต์ Sarabun สำหรับ PDF
client/                  Vue 3 SPA (Vite)
  src/views/*.vue        หน้าจอแยกตามหน้า
  src/api.js             axios + แนบ token อัตโนมัติ
docs/api.md              เอกสาร API ทั้งหมด
docs/diagrams.md         ผังงาน / ER diagram (mermaid)
```

## วิธีติดตั้งและรัน

### 1) ฐานข้อมูล (MariaDB ที่ติดตั้งในเครื่อง)

ค่าเริ่มต้นของโปรเจกต์: `127.0.0.1:3306` ผู้ใช้ `root` รหัสผ่าน `123456` ฐานข้อมูล `personnel_eval`

1. เปิด HeidiSQL แล้วเชื่อมต่อ `127.0.0.1:3306` ด้วย user `root`
2. ไปที่ File > Run SQL file... เลือก `database/schema.sql` (สร้างฐานข้อมูล `personnel_eval` + 9 ตารางให้อัตโนมัติ)

หรือใช้คำสั่ง:

```bash
mariadb -u root -p123456 < database/schema.sql
```

ถ้าเครื่องไหนใช้ค่าไม่เหมือนกัน ให้แก้ `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` ใน `server/.env`

### ทางเลือก: รันทั้งระบบด้วย Docker (3 container)

```bash
docker compose up -d --build
```

| Container | หน้าที่ | เข้าถึงที่ |
|-----------|--------|-----------|
| Frontend | เว็บ (Vue build + nginx, proxy `/api` ไป Backend) | http://127.0.0.1:8080 |
| Backend | REST API (Express) | http://127.0.0.1:3000 |
| Database | MariaDB 11 + schema | ภายใน network เท่านั้น (`database:3306`) |

สร้างข้อมูลตัวอย่างใน container: `docker exec Backend node seed.js`

ไฟล์ที่ต้องรู้: `server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `docker-compose.yml`

### 2) ติดตั้ง dependency

```bash
npm run install:all
```

### 3) ตั้งค่า environment
คัดลอก `server/.env.example` เป็น `server/.env` แล้วแก้ `JWT_SECRET` (ไฟล์ `.env` ถูกสร้างไว้แล้ว
โดยตั้ง `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=123456` ตามเครื่องนี้)

### 4) สร้างข้อมูลตัวอย่าง

```bash
npm run seed
```

### 5) รันระบบ (เปิด 2 terminal)

```bash
npm run dev:server   # API  http://127.0.0.1:3000
npm run dev:client   # เว็บ  http://127.0.0.1:5173
```

หรือ build frontend แล้วให้ Express เสิร์ฟไฟล์เดียว:

```bash
npm run build
npm run dev:server   # เปิด http://127.0.0.1:3000
```

## บัญชีตัวอย่าง (รหัสผ่าน `123456`)

| username | บทบาท | หมายเหตุ |
|----------|-------|----------|
| hr1 | ฝ่ายบุคลากร | จัดการผู้ใช้/ช่วงเวลา/หัวข้อ/มอบหมาย/รายงาน/สำรองข้อมูล |
| emp1, emp2 | ผู้รับการประเมิน | ประเมินตนเอง + แนบหลักฐาน |
| com1 | กรรมการ (ประธาน) | ให้คะแนน emp1, emp2 |
| com2 | กรรมการ | ให้คะแนน emp1 |

## สูตรคะแนน

```
ร้อยละ = Σ(คะแนน × น้ำหนัก) / (Σน้ำหนัก × 4) × 100
```

ตัวชี้วัดแบบ `scale` ใช้คะแนน 1-4, แบบ `yesno` ใช้ 1 = มี / 0 = ไม่มี (แปลงเป็น 4 และ 0 ในสูตรถ่วงน้ำหนัก)
คะแนนรวมรายบุคคล = ค่าเฉลี่ยของกรรมการที่ **ยืนยันผลแล้ว** เท่านั้น

## หมายเหตุการใช้งาน

- ช่วงเวลาประเมินต้อง `is_open = 1` และวันที่ปัจจุบันอยู่ในช่วง `start_date`–`end_date` จึงจะบันทึกคะแนนได้
- กรรมการต้องให้คะแนนครบทุกตัวชี้วัด + กรอกความคิดเห็นสรุป + แนบลายเซ็น ก่อนกดยืนยันผล
- ปุ่ม Reset Password คืนรหัสใหม่ 6 หลักในหน้าจอ และบังคับให้ผู้ใช้เปลี่ยนรหัสเมื่อเข้าสู่ระบบครั้งถัดไป
- ไฟล์แนบเก็บที่ `server/uploads` (จำกัด 5 MB, PDF/PNG/JPG/WEBP)
- สำรอง/กู้คืนข้อมูลทั้งระบบเป็น JSON ที่เมนู "สำรองข้อมูล"
