# เอกสาร API

- Base URL: `http://127.0.0.1:3000/api`
- ทุก response มีรูปแบบเดียวกัน:

```json
{ "status": "success | error", "message": "ข้อความ", "data": {} }
```

- API ที่ต้องเข้าสู่ระบบให้ส่ง header: `Authorization: Bearer <token>`
- รหัสสถานะ: `200` สำเร็จ, `201` สร้างใหม่, `400` ข้อมูลไม่ถูกต้อง, `401` ไม่ได้เข้าสู่ระบบ/token หมดอายุ,
  `403` ไม่มีสิทธิ์/ช่วงเวลาปิด, `404` ไม่พบข้อมูล, `409` ข้อมูลซ้ำ, `500` เซิร์ฟเวอร์ผิดพลาด

## 1) Auth — `/api/auth`

| Method | Path | สิทธิ์ | Body / Query | คำอธิบาย |
|--------|------|--------|--------------|----------|
| POST | `/login` | ทุกคน | `{ username, password }` | คืน `{ token, user }` (token อายุ 8 ชม.) |
| POST | `/register` | ทุกคน | `{ username, password, full_name, email?, phone?, department?, position? }` | สมัครเป็น `evaluatee` |
| GET | `/me` | login | – | ข้อมูลผู้ใช้ปัจจุบัน |
| POST | `/change-password` | login | `{ old_password, new_password }` | เปลี่ยนรหัสผ่าน (ล้าง `must_change_password`) |

## 2) Users — `/api/users` (ฝ่ายบุคลากร)

| Method | Path | Body / Query | คำอธิบาย |
|--------|------|--------------|----------|
| GET | `/` | `?role=personnel\|evaluatee\|committee` | รายชื่อผู้ใช้ |
| GET | `/:id` | – | ผู้ใช้รายคน |
| POST | `/` | `{ username, password, full_name, role, email?, phone?, department?, position? }` | เพิ่มผู้ใช้ |
| PUT | `/me` | `{ full_name, email?, phone?, department?, position? }` | แก้ข้อมูลตัวเอง (ทุกบทบาท) |
| PUT | `/:id` | `{ full_name, role, email?, ... }` | แก้ข้อมูลผู้ใช้ |
| PUT | `/:id/password` | – | Reset Password คืน `{ password }` เป็นรหัสใหม่ 6 หลัก |
| DELETE | `/:id` | – | ลบผู้ใช้ (ลบตัวเองไม่ได้) |

## 3) Periods — `/api/periods`

| Method | Path | สิทธิ์ | Body | คำอธิบาย |
|--------|------|--------|------|----------|
| GET | `/` | login | – | ช่วงเวลาทั้งหมด (ใหม่สุดก่อน) |
| GET | `/:id` | login | – | ช่วงเวลารายคน |
| POST | `/` | personnel | `{ name, start_date, end_date, is_open }` | เพิ่มช่วงเวลา (YYYY-MM-DD) |
| PUT | `/:id` | personnel | เหมือน POST | แก้ไข/เปิด-ปิด |
| DELETE | `/:id` | personnel | – | ลบ (ลบหัวข้อ/ตัวชี้วัดที่ผูกอยู่ด้วย) |

## 4) Topics — `/api/topics`

| Method | Path | สิทธิ์ | Body | คำอธิบาย |
|--------|------|--------|------|----------|
| GET | `/` | login | `?periodId=1` | หัวข้อตามช่วงเวลา |
| POST | `/` | personnel | `{ period_id, name, description?, sort_order? }` | เพิ่มหัวข้อ |
| PUT | `/:id` | personnel | `{ name, description?, sort_order? }` | แก้ไข |
| DELETE | `/:id` | personnel | – | ลบหัวข้อ + ตัวชี้วัด |

## 5) Indicators — `/api/indicators`

| Method | Path | สิทธิ์ | Body | คำอธิบาย |
|--------|------|--------|------|----------|
| GET | `/` | login | `?periodId=1` หรือ `?topicId=1` | ตัวชี้วัด |
| POST | `/` | personnel | `{ topic_id, name, detail?, weight, eval_type: scale\|yesno, evidence_type: none\|file\|url\|both, sort_order? }` | เพิ่มตัวชี้วัด (weight > 0) |
| PUT | `/:id` | personnel | เหมือน POST | แก้ไข |
| DELETE | `/:id` | personnel | – | ลบ |

## 6) Assignments — `/api/assignments`

| Method | Path | สิทธิ์ | Body / Query | คำอธิบาย |
|--------|------|--------|--------------|----------|
| GET | `/` | personnel, committee | `?periodId=&evaluateeId=&committeeId=` | กรรมการเห็นเฉพาะงานของตัวเอง |
| POST | `/` | personnel | `{ period_id, evaluatee_id, committee_id, committee_role: president\|member }` | มอบหมาย (ซ้ำ = 409) |
| DELETE | `/:id` | personnel | – | ยกเลิกการมอบหมาย |

## 7) Uploads — `/api/uploads`

| Method | Path | สิทธิ์ | Body | คำอธิบาย |
|--------|------|--------|------|----------|
| POST | `/` | login | `multipart/form-data` ฟิลด์ `file` | คืน `{ file_name, file_path }` — PDF/PNG/JPG/WEBP ไม่เกิน 5 MB |

ไฟล์ที่อัปโหลดเข้าถึงได้ที่ `http://127.0.0.1:3000/uploads/<ชื่อไฟล์>`

## 8) My (ผู้รับการประเมิน) — `/api/my`

| Method | Path | Body / Query | คำอธิบาย |
|--------|------|--------------|----------|
| GET | `/assessment` | `?periodId=1` | หัวข้อ+ตัวชี้วัด, คะแนนตนเอง, หลักฐาน, ความคิดเห็นกรรมการที่ยืนยันแล้ว, ความคืบหน้า |
| GET | `/progress` | `?periodId=1` | `{ total, done, percent }` |
| PUT | `/assessments/:indicatorId` | `{ self_score, period_id }` | บันทึก/แก้คะแนนตนเอง (scale 0-4, yesno 0-1) |
| POST | `/assessments/:indicatorId/items` | `{ detail, evidence_url?, file_name?, file_path?, period_id }` | เพิ่มรายการหลักฐาน (ได้หลายรายการ) |
| PUT | `/items/:id` | เหมือน POST | แก้รายการหลักฐาน |
| DELETE | `/items/:id` | `?periodId=1` | ลบรายการ |

ทุก endpoint ตรวจว่าช่วงเวลายังเปิดอยู่ (ไม่เปิด = 403)

## 9) Committee (กรรมการ) — `/api/committee`

| Method | Path | Body | คำอธิบาย |
|--------|------|------|----------|
| GET | `/assignments` | `?periodId=1` | รายการงานที่ต้องประเมิน + สถานะ/ความคืบหน้า/ร้อยละ |
| GET | `/assignments/:id` | – | รายละเอียดงาน + ตัวชี้วัด + คะแนนที่ให้แล้ว + สรุป |
| PUT | `/assignments/:id/scores/:indicatorId` | `{ score, comment? }` | บันทึกคะแนนรายตัวชี้วัด (บันทึกร่างอัตโนมัติ) |
| PUT | `/assignments/:id` | `{ summary_comment, signature_path? }` | บันทึกความคิดเห็นสรุป/ลายเซ็น |
| POST | `/assignments/:id/submit` | – | ยืนยันผล (ต้องครบทุกตัวชี้วัด + มีสรุป + มีลายเซ็น) |

หลังยืนยันผลแล้วแก้ไขไม่ได้ (400)

## 10) Reports — `/api/reports`

| Method | Path | สิทธิ์ | คำอธิบาย |
|--------|------|--------|----------|
| GET | `/summary` | personnel, evaluatee | สถิติภาพรวมของช่วงเวลา (จำนวนงาน, ยืนยันแล้ว, ร่าง, ยังไม่เริ่ม, คะแนนเฉลี่ย ฯลฯ) |
| GET | `/results` | personnel, committee | ตารางรายบุคคล + สถานะ/ร้อยละของกรรมการแต่ละคน + คะแนนรวม |
| GET | `/evaluatees/:id` | login (evaluatee ดูได้เฉพาะตัวเอง) | รายละเอียดรายบุคคลทุกรายการ |
| GET | `/evaluatees/:id/pdf` | login (evaluatee ดูได้เฉพาะตัวเอง) | ดาวน์โหลด PDF (ฟอนต์ Sarabun) |

ทุก endpoint รับ `?periodId=1` (ไม่ส่ง = ช่วงเวลาล่าสุด)

## 11) Backup — `/api/backup` (ฝ่ายบุคลากร)

| Method | Path | Body | คำอธิบาย |
|--------|------|------|----------|
| GET | `/` | – | สำรองข้อมูลทุกตารางเป็น JSON |
| POST | `/restore` | `{ tables: { users: [...], periods: [...], ... } }` | แทนที่ข้อมูลทั้งระบบด้วยไฟล์สำรอง |

## ตัวอย่างเรียก API

```bash
# เข้าสู่ระบบ
curl -X POST http://127.0.0.1:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"hr1","password":"123456"}'

# ใช้ token ที่ได้
curl http://127.0.0.1:3000/api/reports/summary \
  -H "Authorization: Bearer eyJhbGciOi..."

# อัปโหลดไฟล์
curl -X POST http://127.0.0.1:3000/api/uploads \
  -H "Authorization: Bearer <token>" -F "file=@evidence.pdf"
```

## ตารางฐานข้อมูล (9 ตาราง)

`users`, `periods`, `topics`, `indicators`, `assignments`,
`self_assessments`, `evidence_items`, `committee_scores`, `evaluations`

ดูฟิลด์ทั้งหมดได้ใน `database/schema.sql`
