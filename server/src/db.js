import mysql from 'mysql2/promise';
import './config.js';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_NAME || 'personnel_eval',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  charset: 'utf8mb4',
});

// query -> คืนเฉพาะ rows
export async function q(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}
