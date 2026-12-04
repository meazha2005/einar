import mysql from "mysql2/promise";
import { getDbConfig } from "./env";

declare global {
  var __einarMysqlPool: mysql.Pool | undefined;
}

const TRANSIENT_CODES = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "PROTOCOL_CONNECTION_LOST",
  "ECONNREFUSED",
  "EPIPE",
]);

export function getPool(): mysql.Pool {
  if (!globalThis.__einarMysqlPool) {
    const cfg = getDbConfig();
    const pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      timezone: "Z",
      waitForConnections: true,
      connectionLimit: 5,
      maxIdle: 5,
      idleTimeout: 30000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      connectTimeout: 25000,
    });
    // Force MySQL session time_zone to UTC so TIMESTAMP columns match timezone: "Z"
    // regardless of the remote MySQL server's local timezone.
    pool.pool.on("connection", (connection) => {
      connection.query("SET time_zone = '+00:00'", (err) => {
        if (err) {
          console.error("[einar] failed to set MySQL session time_zone:", err);
        }
      });
    });
    globalThis.__einarMysqlPool = pool;
  }
  return globalThis.__einarMysqlPool;
}

async function withDbRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code && TRANSIENT_CODES.has(code)) {
      await new Promise((r) => setTimeout(r, 400));
      return await fn();
    }
    throw err;
  }
}

export async function queryRows<T = mysql.RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  return withDbRetry(async () => {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      sql,
      params as Parameters<mysql.Pool["query"]>[1]
    );
    return rows as T[];
  });
}

export async function executeSql(
  sql: string,
  params: unknown[] = []
): Promise<mysql.ResultSetHeader> {
  return withDbRetry(async () => {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      sql,
      params as Parameters<mysql.Pool["execute"]>[1]
    );
    return result;
  });
}
