import bcrypt from 'bcryptjs';
import { q, pool } from './src/db.js';

const PASSWORD = '123456';
const hash = await bcrypt.hash(PASSWORD, 10);

const users = [
  ['hr1', 'ฝ่ายบุคลากร', 'hr@example.com', 'สำนักงาน', 'เจ้าหน้าที่บุคลากร', 'personnel'],
  ['emp1', 'นายสมชาย ใจดี', 'somchai@example.com', 'เทคโนโลยีสารสนเทศ', 'นักวิชาการคอมพิวเตอร์', 'evaluatee'],
  ['emp2', 'นางสาวสมหญิง รักงาน', 'somying@example.com', 'เทคโนโลยีสารสนเทศ', 'โปรแกรมเมอร์', 'evaluatee'],
  ['com1', 'นายวิชัย ตรวจสอบ', 'wichai@example.com', 'ฝ่ายบริหาร', 'ผู้อำนวยการ', 'committee'],
  ['com2', 'นางสาวปิยะ ประเมินผล', 'piya@example.com', 'ฝ่ายบุคคล', 'หัวหน้างาน', 'committee'],
];

for (const [username, fullName, email, dept, position, role] of users) {
  const exists = await q('SELECT id FROM users WHERE username = ?', [username]);
  if (exists.length) {
    console.log(`ข้ามผู้ใช้ ${username} (มีอยู่แล้ว)`);
    continue;
  }
  await q(
    `INSERT INTO users (username, password_hash, full_name, email, department, position, role, must_change_password)
     VALUES (?,?,?,?,?,?,?,0)`,
    [username, hash, fullName, email, dept, position, role]
  );
  console.log(`เพิ่มผู้ใช้ ${username} (รหัสผ่าน ${PASSWORD})`);
}

let periods = await q('SELECT * FROM periods LIMIT 1');
if (!periods.length) {
  const result = await q(
    `INSERT INTO periods (name, start_date, end_date, is_open) VALUES (?,?,?,1)`,
    ['การประเมินผลการปฏิบัติงาน ปีการศึกษา 2569', '2026-01-01', '2026-12-31']
  );
  const periodId = result.insertId;

  const t1 = await q('INSERT INTO topics (period_id, name, description, sort_order) VALUES (?,?,?,1)',
    [periodId, 'ผลการปฏิบัติงาน', 'ผลงานตามภาระหน้าที่ที่ได้รับมอบหมาย']);
  const t2 = await q('INSERT INTO topics (period_id, name, description, sort_order) VALUES (?,?,?,2)',
    [periodId, 'สมรรถนะการทำงาน', 'ความรู้ความสามารถและพฤติกรรมในการทำงาน']);

  await q(
    `INSERT INTO indicators (topic_id, name, detail, weight, eval_type, evidence_type, sort_order) VALUES
     (?,?,?,?,?,?,1),(?,?,?,?,?,?,2),(?,?,?,?,?,?,1),(?,?,?,?,?,?,2)`,
    [
      t1.insertId, 'ปริมาณงานที่รับผิดชอบ', 'ผลงานครบตามแผนงานที่กำหนด', 3, 'scale', 'file',
      t1.insertId, 'คุณภาพของผลงาน', 'ความถูกต้อง ครบถ้วน และทันเวลา', 3, 'scale', 'both',
      t2.insertId, 'การทำงานเป็นทีม', 'ร่วมมือกับเพื่อนร่วมงานอย่างมีประสิทธิภาพ', 2, 'scale', 'url',
      t2.insertId, 'การพัฒนาตนเอง', 'เข้าร่วมอบรม/พัฒนาความรู้อย่างต่อเนื่อง', 1, 'yesno', 'file',
    ]
  );

  const [e1] = await q("SELECT id FROM users WHERE username = 'emp1'");
  const [e2] = await q("SELECT id FROM users WHERE username = 'emp2'");
  const [c1] = await q("SELECT id FROM users WHERE username = 'com1'");
  const [c2] = await q("SELECT id FROM users WHERE username = 'com2'");

  if (e1 && e2 && c1 && c2) {
    await q(`INSERT INTO assignments (period_id, evaluatee_id, committee_id, committee_role) VALUES
      (?,?,?,'president'), (?,?,?,'member'), (?,?,?,'president')`,
      [periodId, e1.id, c1.id, periodId, e1.id, c2.id, periodId, e2.id, c1.id]);

    // ตัวอย่างข้อมูลการประเมินตนเองของผู้รับการประเมินคนแรก
    const ind = await q(
      `SELECT i.id FROM indicators i JOIN topics t ON t.id = i.topic_id
       WHERE t.period_id = ? ORDER BY i.id LIMIT 1`, [periodId]);
    if (ind.length) {
      const sa = await q('INSERT INTO self_assessments (indicator_id, evaluatee_id, self_score) VALUES (?,?,3)',
        [ind[0].id, e1.id]);
      await q(`INSERT INTO evidence_items (assessment_id, detail, evidence_url) VALUES (?,?,?)`,
        [sa.insertId, 'จัดทำระบบฐานข้อมูลบุคลากรเสร็จตามกำหนด', 'https://example.com/evidence']);
    }
  }
  console.log('สร้างข้อมูลตัวอย่างเรียบร้อย');
} else {
  console.log('มีช่วงเวลาการประเมินอยู่แล้ว ข้ามการสร้างข้อมูลตัวอย่าง');
}

await pool.end();
