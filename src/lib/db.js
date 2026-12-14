import mysql from 'mysql2/promise';

// A "pool" keeps a few connections open and reuses them (faster than reconnecting each time).
// In development Next.js reloads files often, so we keep one pool on globalThis.
//
// Online databases (TiDB Cloud) require an encrypted connection: set DB_SSL=true.
// On your laptop with XAMPP, leave DB_SSL out.
const g = globalThis;

function createPool() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: process.env.VERCEL ? 3 : 10, // serverless: keep it small
    dateStrings: true, // return dates as '2026-11-25' text, avoids time-zone bugs
    ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  });

  // Make NOW() / CURRENT_TIMESTAMP use Bangladesh time (online servers default to UTC)
  pool.on('connection', (conn) => {
    conn.query(`SET time_zone = '${process.env.DB_TIMEZONE || '+06:00'}'`);
  });

  return pool;
}

export const db = g._mysqlPool ?? createPool();
if (process.env.NODE_ENV !== 'production') g._mysqlPool = db;
