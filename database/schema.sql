-- ระบบประเมินบุคลากร : โครงสร้างฐานข้อมูล (MariaDB)
-- เปิดใช้ผ่าน HeidiSQL: File > Run SQL file... แล้วเลือกไฟล์นี้
CREATE DATABASE IF NOT EXISTS personnel_eval
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE personnel_eval;

-- 1) ผู้ใช้งาน (บุคลากร / ผู้รับการประเมิน / กรรมการ)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NULL,
  phone VARCHAR(20) NULL,
  department VARCHAR(150) NULL,
  position VARCHAR(150) NULL,
  role ENUM('personnel','evaluatee','committee') NOT NULL DEFAULT 'evaluatee',
  must_change_password TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2) ช่วงเวลาการประเมิน
CREATE TABLE IF NOT EXISTS periods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_open TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3) หัวข้อการประเมิน
CREATE TABLE IF NOT EXISTS topics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  period_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_topics_period FOREIGN KEY (period_id) REFERENCES periods(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4) ตัวชี้วัด
CREATE TABLE IF NOT EXISTS indicators (
  id INT AUTO_INCREMENT PRIMARY KEY,
  topic_id INT NOT NULL,
  name VARCHAR(200) NOT NULL,
  detail TEXT NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 1,
  eval_type ENUM('scale','yesno') NOT NULL DEFAULT 'scale',
  evidence_type ENUM('none','file','url','both') NOT NULL DEFAULT 'none',
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_indicators_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5) การมอบหมายกรรมการให้ผู้รับการประเมิน
CREATE TABLE IF NOT EXISTS assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  period_id INT NOT NULL,
  evaluatee_id INT NOT NULL,
  committee_id INT NOT NULL,
  committee_role ENUM('president','member') NOT NULL DEFAULT 'member',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_assignment (period_id, evaluatee_id, committee_id),
  CONSTRAINT fk_as_period FOREIGN KEY (period_id) REFERENCES periods(id) ON DELETE CASCADE,
  CONSTRAINT fk_as_evaluatee FOREIGN KEY (evaluatee_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_as_committee FOREIGN KEY (committee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6) การประเมินตนเอง (1 ตัวชี้วัด : 1 ผู้รับการประเมิน)
CREATE TABLE IF NOT EXISTS self_assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  indicator_id INT NOT NULL,
  evaluatee_id INT NOT NULL,
  self_score TINYINT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_self (indicator_id, evaluatee_id),
  CONSTRAINT fk_self_indicator FOREIGN KEY (indicator_id) REFERENCES indicators(id) ON DELETE CASCADE,
  CONSTRAINT fk_self_user FOREIGN KEY (evaluatee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7) รายละเอียด/หลักฐานประกอบการประเมิน (เพิ่มได้หลายรายการต่อตัวชี้วัด)
CREATE TABLE IF NOT EXISTS evidence_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT NOT NULL,
  detail TEXT NOT NULL,
  evidence_url VARCHAR(500) NULL,
  file_name VARCHAR(255) NULL,
  file_path VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_item_assessment FOREIGN KEY (assessment_id) REFERENCES self_assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8) คะแนนของกรรมการรายตัวชี้วัด
CREATE TABLE IF NOT EXISTS committee_scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  indicator_id INT NOT NULL,
  score TINYINT NULL,
  comment TEXT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_score (assignment_id, indicator_id),
  CONSTRAINT fk_score_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_score_indicator FOREIGN KEY (indicator_id) REFERENCES indicators(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9) สรุปผล/ลายเซ็น/สถานะการประเมินของกรรมการแต่ละคน
CREATE TABLE IF NOT EXISTS evaluations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL UNIQUE,
  summary_comment TEXT NULL,
  signature_path VARCHAR(500) NULL,
  status ENUM('draft','submitted') NOT NULL DEFAULT 'draft',
  submitted_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_eval_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE
) ENGINE=InnoDB;
