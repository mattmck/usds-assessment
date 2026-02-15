import Database from "better-sqlite3";
import path from "path";
import { mkdirSync } from "fs";

const DB_PATH = path.join(process.cwd(), "data", "ecfr.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const dbDir = path.dirname(DB_PATH);
    mkdirSync(dbDir, { recursive: true });
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    initSchema();
  }
  return db;
}

function initSchema() {
  const database = db!;
  database.exec(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY,
      synced_at TEXT NOT NULL,
      cfr_date TEXT,
      agency_slug TEXT NOT NULL,
      agency_name TEXT NOT NULL,
      word_count INTEGER,
      section_count INTEGER,
      checksum TEXT,
      avg_sentence_length REAL,
      words_per_section REAL
    );
    CREATE INDEX IF NOT EXISTS idx_snapshots_agency ON snapshots(agency_slug);
    CREATE INDEX IF NOT EXISTS idx_snapshots_date ON snapshots(synced_at);
    CREATE INDEX IF NOT EXISTS idx_snapshots_cfr_date ON snapshots(cfr_date);
  `);

  // Add cfr_date column if it doesn't exist (migration for existing DBs)
  try {
    database.exec(`ALTER TABLE snapshots ADD COLUMN cfr_date TEXT`);
  } catch {
    // Column already exists
  }
}

export interface Snapshot {
  agency_slug: string;
  agency_name: string;
  word_count: number;
  section_count: number;
  checksum: string;
  avg_sentence_length: number;
  words_per_section: number;
  synced_at?: string;
  cfr_date?: string | null;
}

export function saveSnapshot(data: Snapshot & { cfr_date?: string | null }) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO snapshots (synced_at, cfr_date, agency_slug, agency_name, word_count, section_count, checksum, avg_sentence_length, words_per_section)
    VALUES (datetime('now'), ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    data.cfr_date || null,
    data.agency_slug,
    data.agency_name,
    data.word_count,
    data.section_count,
    data.checksum,
    data.avg_sentence_length,
    data.words_per_section
  );
}

export function getLatestMetrics(): Snapshot[] {
  const db = getDb();
  return db.prepare(`
    SELECT agency_slug, agency_name, word_count, section_count, checksum, avg_sentence_length, words_per_section, synced_at, cfr_date
    FROM snapshots
    WHERE id IN (SELECT MAX(id) FROM snapshots GROUP BY agency_slug)
    ORDER BY word_count DESC
  `).all() as Snapshot[];
}

export function getHistoricalMetrics(agencySlug: string): Snapshot[] {
  const db = getDb();
  return db.prepare(`
    SELECT agency_slug, agency_name, word_count, section_count, checksum, avg_sentence_length, words_per_section, synced_at, cfr_date
    FROM snapshots
    WHERE agency_slug = ?
    ORDER BY COALESCE(cfr_date, synced_at) ASC
  `).all(agencySlug) as Snapshot[];
}

export function getAvailableDates(): string[] {
  const db = getDb();
  const results = db.prepare(`
    SELECT DISTINCT cfr_date FROM snapshots WHERE cfr_date IS NOT NULL ORDER BY cfr_date DESC
  `).all() as { cfr_date: string }[];
  return results.map(r => r.cfr_date);
}
