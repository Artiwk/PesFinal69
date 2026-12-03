// รวมฟังก์ชันกลางที่ทุก route ใช้
export function ok(res, data = null, message = 'สำเร็จ', status = 200) {
  return res.status(status).json({ status: 'success', message, data });
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ครอบ async handler ให้ error ไปถึง error middleware
export const ah = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ตรวจว่ามีค่าครบ (validation เบื้องต้น)
export function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new HttpError(400, `กรุณากรอกข้อมูลให้ครบ: ${missing.join(', ')}`);
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

// ช่วงเวลาประเมินเปิดอยู่หรือไม่ (ทั้งสวิตช์และช่วงวันที่)
export function periodIsOpen(period) {
  const d = today();
  return period.is_open === 1 && d >= period.start_date && d <= period.end_date;
}

// ร้อยละคะแนนถ่วงน้ำหนัก (เต็ม 4 คะแนน x น้ำหนัก)
export function weightedPercent(scores, indicators) {
  const totalWeight = indicators.reduce((sum, i) => sum + Number(i.weight), 0);
  if (!totalWeight) return 0;
  const got = indicators.reduce((sum, i) => sum + Number(scores[i.id] || 0) * Number(i.weight), 0);
  return Math.round((got / (totalWeight * 4)) * 1000) / 10;
}
