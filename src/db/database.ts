import * as SQLite from 'expo-sqlite';

import type { Category, WaitEvent } from '@/lib/types';

const DB_NAME = 'trackyourlate.db';
const SCHEMA_VERSION = 1;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await migrate(db);
  return db;
}

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    // Drop the cached promise on failure so a later call can retry instead of
    // being permanently stuck on a rejected open().
    dbPromise = open().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const version = row?.user_version ?? 0;

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS waits (
        id TEXT PRIMARY KEY NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        startedAtWall INTEGER NOT NULL,
        endedAtWall INTEGER NOT NULL,
        durationMs INTEGER NOT NULL,
        pausedMs INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        createdAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_waits_started ON waits(startedAtWall);
    `);
  }

  // Future migrations: if (version < 2) { ... }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}

export async function insertWait(w: WaitEvent): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO waits
      (id, category, title, startedAtWall, endedAtWall, durationMs, pausedMs, notes, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    w.id,
    w.category,
    w.title,
    w.startedAtWall,
    w.endedAtWall,
    w.durationMs,
    w.pausedMs,
    w.notes ?? null,
    w.createdAt,
  );
}

export async function getAllWaits(): Promise<WaitEvent[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<WaitEvent>(
    `SELECT * FROM waits ORDER BY startedAtWall DESC`,
  );
  return rows;
}

export async function deleteWait(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM waits WHERE id = ?`, id);
}

export async function updateWaitLabel(
  id: string,
  category: Category,
  title: string,
  notes?: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE waits SET category = ?, title = ?, notes = ? WHERE id = ?`,
    category,
    title,
    notes ?? null,
    id,
  );
}

export async function deleteAllWaits(): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM waits`);
}

/** SQL monthly rollup (kept for parity with the plan; the dashboard also
 *  aggregates in JS over the in-memory cache for richer breakdowns). */
export async function getMonthlyTotals(): Promise<
  { month: string; sessions: number; totalMs: number }[]
> {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT strftime('%Y-%m', startedAtWall / 1000, 'unixepoch', 'localtime') AS month,
            COUNT(*) AS sessions,
            SUM(durationMs) AS totalMs
     FROM waits
     GROUP BY month
     ORDER BY month DESC`,
  );
}
