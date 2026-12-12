import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';

const migrations = [
  async (db: SQLiteDatabase) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS vehicles (
        id TEXT PRIMARY KEY NOT NULL,
        make TEXT NOT NULL,
        model TEXT NOT NULL,
        year INTEGER NOT NULL,
        engine_size TEXT NOT NULL DEFAULT '',
        license_plate TEXT NOT NULL DEFAULT '',
        current_odometer INTEGER NOT NULL DEFAULT 0,
        image_file TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS car_expenses (
        id TEXT PRIMARY KEY NOT NULL,
        vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        date TEXT NOT NULL,
        odometer INTEGER,
        notes TEXT NOT NULL DEFAULT '',
        service_id TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ce_vehicle ON car_expenses(vehicle_id, date);
      CREATE TABLE IF NOT EXISTS fuel_logs (
        id TEXT PRIMARY KEY NOT NULL,
        vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        odometer INTEGER NOT NULL,
        milliliters INTEGER NOT NULL CHECK (milliliters > 0),
        total_cost INTEGER NOT NULL CHECK (total_cost >= 0),
        is_full_tank INTEGER NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_fuel_vehicle ON fuel_logs(vehicle_id, odometer);
      CREATE TABLE IF NOT EXISTS maintenance (
        id TEXT PRIMARY KEY NOT NULL,
        vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        last_service_date TEXT,
        last_service_odometer INTEGER,
        interval_km INTEGER,
        interval_months INTEGER,
        reminder_enabled INTEGER NOT NULL DEFAULT 1,
        notification_ids TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS service_records (
        id TEXT PRIMARY KEY NOT NULL,
        maintenance_id TEXT REFERENCES maintenance(id) ON DELETE SET NULL,
        vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        date TEXT NOT NULL,
        odometer INTEGER,
        cost INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
    `);
  },
];

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}
