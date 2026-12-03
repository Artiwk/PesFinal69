# ผังงานและโครงสร้างข้อมูล

## 1) Use Case ภาพรวม 3 บทบาท

```mermaid
flowchart LR
  subgraph บุคลากร["ฝ่ายบุคลากร"]
    A1[จัดการผู้ใช้ / Reset Password]
    A2[กำหนดช่วงเวลาเปิด-ปิด]
    A3[กำหนดหัวข้อ + ตัวชี้วัด]
    A4[มอบหมายกรรมการ]
    A5[ติดตาม/รายงาน + PDF]
    A6[สำรอง/กู้คืนข้อมูล]
  end
  subgraph ผู้รับการประเมิน
    B1[ประเมินตนเอง 1-4 / มี-ไม่มี]
    B2[เพิ่มหลักฐานหลายรายการ + อัปโหลดไฟล์]
    B3[ดูความคิดเห็นกรรมการ]
    B4[Export PDF ของตนเอง]
  end
  subgraph กรรมการ
    C1[ดูรายการที่ต้องประเมิน]
    C2[ให้คะแนน + ความคิดเห็นรายตัวชี้วัด]
    C3[สรุปผล + แนบลายเซ็น]
    C4[ยืนยันผล]
  end
  A2 --> B1
  A3 --> B1
  A4 --> C1
  B1 --> C2
  B2 --> C2
  C4 --> B3
  C4 --> A5
```

## 2) ขั้นตอนการประเมิน (Sequence)

```mermaid
sequenceDiagram
  participant HR as ฝ่ายบุคลากร
  participant EMP as ผู้รับการประเมิน
  participant COM as กรรมการ
  participant SYS as ระบบ

  HR->>SYS: สร้างช่วงเวลา + หัวข้อ/ตัวชี้วัด + มอบหมายกรรมการ
  EMP->>SYS: บันทึกคะแนนประเมินตนเอง + หลักฐาน
  SYS-->>EMP: แสดงความคืบหน้า (%)
  COM->>SYS: ให้คะแนนรายตัวชี้วัด + ความคิดเห็น
  COM->>SYS: กรอกสรุป + แนบลายเซ็น
  COM->>SYS: ยืนยันผล (ตรวจครบทุกตัวชี้วัด)
  SYS-->>EMP: แสดงความคิดเห็นกรรมการที่ยืนยันแล้ว
  SYS-->>HR: รายงาน/สถิติ + Export PDF
```

## 3) การตัดสินใจตอนบันทึกคะแนน

```mermaid
flowchart TD
  S([เริ่ม]) --> P{ช่วงเวลาเปิดอยู่?}
  P -- ไม่ --> E1[403 ปิดการประเมิน]
  P -- ใช่ --> R{บทบาท}
  R -- ผู้รับการประเมิน --> SC{คะแนนในช่วงที่อนุญาต?}
  R -- กรรมการ --> L{ยืนยันผลแล้ว?}
  L -- ใช่ --> E2[400 แก้ไขไม่ได้]
  L -- ไม่ --> SC
  SC -- ไม่ --> E3[400 คะแนนไม่ถูกต้อง]
  SC -- ใช่ --> W[บันทึกคะแนน]
  W --> D[สร้าง/อัปเดต evaluations เป็น draft]
```

## 4) สูตรคำนวณคะแนน

```mermaid
flowchart LR
  A[คะแนนแต่ละตัวชี้วัด] --> B[คูณน้ำหนัก]
  B --> C[รวมทุกตัวชี้วัด]
  C --> D[หารด้วย น้ำหนักรวม x 4]
  D --> E[คูณ 100 = ร้อยละ]
  F[เฉพาะกรรมการที่ submitted] --> G[เฉลี่ย = คะแนนรวมรายบุคคล]
  E --> G
```

## 5) ER Diagram

```mermaid
erDiagram
  users ||--o{ assignments : "committee"
  users ||--o{ assignments : "evaluatee"
  users ||--o{ self_assessments : "ประเมินตนเอง"
  periods ||--o{ topics : "มี"
  periods ||--o{ assignments : "อยู่ใน"
  topics ||--o{ indicators : "มี"
  indicators ||--o{ self_assessments : "ถูกประเมิน"
  indicators ||--o{ committee_scores : "ถูกให้คะแนน"
  self_assessments ||--o{ evidence_items : "มีหลักฐาน"
  assignments ||--o| evaluations : "สรุปผล"
  assignments ||--o{ committee_scores : "ให้คะแนน"

  users {
    int id PK
    varchar username
    varchar password_hash
    varchar full_name
    enum role "personnel/evaluatee/committee"
    tinyint must_change_password
  }
  periods {
    int id PK
    varchar name
    date start_date
    date end_date
    tinyint is_open
  }
  topics {
    int id PK
    int period_id FK
    varchar name
    int sort_order
  }
  indicators {
    int id PK
    int topic_id FK
    varchar name
    decimal weight
    enum eval_type "scale/yesno"
    enum evidence_type "none/file/url/both"
  }
  assignments {
    int id PK
    int period_id FK
    int evaluatee_id FK
    int committee_id FK
    enum committee_role "president/member"
  }
  self_assessments {
    int id PK
    int indicator_id FK
    int evaluatee_id FK
    tinyint self_score
  }
  evidence_items {
    int id PK
    int assessment_id FK
    text detail
    varchar evidence_url
    varchar file_path
  }
  committee_scores {
    int id PK
    int assignment_id FK
    int indicator_id FK
    tinyint score
    text comment
  }
  evaluations {
    int id PK
    int assignment_id FK
    text summary_comment
    varchar signature_path
    enum status "draft/submitted"
  }
```
