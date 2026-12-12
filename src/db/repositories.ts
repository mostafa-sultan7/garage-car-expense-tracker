import type { SQLiteDatabase } from 'expo-sqlite';

import { createId, nowISO } from '@/lib/id';
import type { CarExpense, FuelLog, Maintenance, ServiceRecord, Vehicle, VehicleWithTotals } from '@/types/models';

/* --------------------------------------------------------------- Vehicles */

interface VehicleRow {
  id: string;
  make: string;
  model: string;
  year: number;
  engine_size: string;
  license_plate: string;
  current_odometer: number;
  image_file: string | null;
  created_at: string;
  total_cost?: number | null;
}

const toVehicle = (r: VehicleRow): VehicleWithTotals => ({
  id: r.id,
  make: r.make,
  model: r.model,
  year: r.year,
  engineSize: r.engine_size,
  licensePlate: r.license_plate,
  currentOdometer: r.current_odometer,
  imageFile: r.image_file,
  createdAt: r.created_at,
  totalCost: r.total_cost ?? 0,
});

const VEHICLE_SELECT = `SELECT v.*,
  (COALESCE((SELECT SUM(amount) FROM car_expenses WHERE vehicle_id = v.id), 0) +
   COALESCE((SELECT SUM(total_cost) FROM fuel_logs WHERE vehicle_id = v.id), 0)) AS total_cost
  FROM vehicles v`;

export async function listVehicles(db: SQLiteDatabase): Promise<VehicleWithTotals[]> {
  return (await db.getAllAsync<VehicleRow>(`${VEHICLE_SELECT} ORDER BY v.created_at`)).map(toVehicle);
}

export async function getVehicle(db: SQLiteDatabase, id: string): Promise<VehicleWithTotals | null> {
  const r = await db.getFirstAsync<VehicleRow>(`${VEHICLE_SELECT} WHERE v.id = ?`, id);
  return r ? toVehicle(r) : null;
}

export async function saveVehicle(db: SQLiteDatabase, v: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
  if (v.id) {
    await db.runAsync(
      'UPDATE vehicles SET make = ?, model = ?, year = ?, engine_size = ?, license_plate = ?, current_odometer = ?, image_file = ? WHERE id = ?',
      v.make.trim(), v.model.trim(), v.year, v.engineSize.trim(), v.licensePlate.trim().toUpperCase(), v.currentOdometer, v.imageFile, v.id,
    );
    return v.id;
  }
  const id = createId();
  await db.runAsync(
    'INSERT INTO vehicles (id, make, model, year, engine_size, license_plate, current_odometer, image_file, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, v.make.trim(), v.model.trim(), v.year, v.engineSize.trim(), v.licensePlate.trim().toUpperCase(), v.currentOdometer, v.imageFile, nowISO(),
  );
  return id;
}

/** Raises the stored odometer if a new reading is higher. */
export async function bumpOdometer(db: SQLiteDatabase, vehicleId: string, odometer: number | null): Promise<void> {
  if (odometer === null) return;
  await db.runAsync('UPDATE vehicles SET current_odometer = MAX(current_odometer, ?) WHERE id = ?', odometer, vehicleId);
}

export async function deleteVehicle(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const t of ['service_records', 'maintenance', 'fuel_logs', 'car_expenses']) await db.runAsync(`DELETE FROM ${t} WHERE vehicle_id = ?`, id);
    await db.runAsync('DELETE FROM vehicles WHERE id = ?', id);
  });
}

/** All odometer readings for consistency checks. */
export async function odometerReadings(db: SQLiteDatabase, vehicleId: string): Promise<{ id: string; date: string; odometer: number }[]> {
  return db.getAllAsync(
    `SELECT id, date, odometer FROM fuel_logs WHERE vehicle_id = ?
     UNION ALL SELECT id, date, odometer FROM car_expenses WHERE vehicle_id = ? AND odometer IS NOT NULL
     UNION ALL SELECT id, date, odometer FROM service_records WHERE vehicle_id = ? AND odometer IS NOT NULL`,
    vehicleId, vehicleId, vehicleId,
  );
}

/* --------------------------------------------------------------- Expenses */

interface ExpenseRow {
  id: string;
  vehicle_id: string;
  category: CarExpense['category'];
  amount: number;
  date: string;
  odometer: number | null;
  notes: string;
  created_at: string;
}

const toExpense = (r: ExpenseRow): CarExpense => ({ id: r.id, vehicleId: r.vehicle_id, category: r.category, amount: r.amount, date: r.date, odometer: r.odometer, notes: r.notes, createdAt: r.created_at });

export async function listExpenses(db: SQLiteDatabase, vehicleId: string): Promise<CarExpense[]> {
  return (await db.getAllAsync<ExpenseRow>('SELECT * FROM car_expenses WHERE vehicle_id = ? ORDER BY date DESC, created_at DESC', vehicleId)).map(toExpense);
}

export async function getExpense(db: SQLiteDatabase, id: string): Promise<CarExpense | null> {
  const r = await db.getFirstAsync<ExpenseRow>('SELECT * FROM car_expenses WHERE id = ?', id);
  return r ? toExpense(r) : null;
}

export async function saveExpense(db: SQLiteDatabase, e: Omit<CarExpense, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
  if (e.id) {
    await db.runAsync('UPDATE car_expenses SET category = ?, amount = ?, date = ?, odometer = ?, notes = ? WHERE id = ?', e.category, e.amount, e.date, e.odometer, e.notes.trim(), e.id);
  } else {
    await db.runAsync(
      'INSERT INTO car_expenses (id, vehicle_id, category, amount, date, odometer, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      createId(), e.vehicleId, e.category, e.amount, e.date, e.odometer, e.notes.trim(), nowISO(),
    );
  }
  await bumpOdometer(db, e.vehicleId, e.odometer);
}

export async function deleteExpense(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM car_expenses WHERE id = ?', id);
}

/* ------------------------------------------------------------------- Fuel */

interface FuelRow {
  id: string;
  vehicle_id: string;
  date: string;
  odometer: number;
  milliliters: number;
  total_cost: number;
  is_full_tank: number;
  notes: string;
  created_at: string;
}

const toFuel = (r: FuelRow): FuelLog => ({
  id: r.id,
  vehicleId: r.vehicle_id,
  date: r.date,
  odometer: r.odometer,
  milliliters: r.milliliters,
  totalCost: r.total_cost,
  isFullTank: r.is_full_tank === 1,
  notes: r.notes,
  createdAt: r.created_at,
});

export async function listFuel(db: SQLiteDatabase, vehicleId: string): Promise<FuelLog[]> {
  return (await db.getAllAsync<FuelRow>('SELECT * FROM fuel_logs WHERE vehicle_id = ? ORDER BY odometer DESC, date DESC', vehicleId)).map(toFuel);
}

export async function getFuel(db: SQLiteDatabase, id: string): Promise<FuelLog | null> {
  const r = await db.getFirstAsync<FuelRow>('SELECT * FROM fuel_logs WHERE id = ?', id);
  return r ? toFuel(r) : null;
}

export async function saveFuel(db: SQLiteDatabase, f: Omit<FuelLog, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
  if (f.id) {
    await db.runAsync(
      'UPDATE fuel_logs SET date = ?, odometer = ?, milliliters = ?, total_cost = ?, is_full_tank = ?, notes = ? WHERE id = ?',
      f.date, f.odometer, f.milliliters, f.totalCost, f.isFullTank ? 1 : 0, f.notes.trim(), f.id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO fuel_logs (id, vehicle_id, date, odometer, milliliters, total_cost, is_full_tank, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      createId(), f.vehicleId, f.date, f.odometer, f.milliliters, f.totalCost, f.isFullTank ? 1 : 0, f.notes.trim(), nowISO(),
    );
  }
  await bumpOdometer(db, f.vehicleId, f.odometer);
}

export async function deleteFuel(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM fuel_logs WHERE id = ?', id);
}

/* ------------------------------------------------------------ Maintenance */

interface MaintRow {
  id: string;
  vehicle_id: string;
  title: string;
  last_service_date: string | null;
  last_service_odometer: number | null;
  interval_km: number | null;
  interval_months: number | null;
  reminder_enabled: number;
  notification_ids: string;
  notes: string;
}

const toMaint = (r: MaintRow): Maintenance => {
  let ids: string[] = [];
  try {
    ids = JSON.parse(r.notification_ids) as string[];
  } catch {
    ids = [];
  }
  return {
    id: r.id,
    vehicleId: r.vehicle_id,
    title: r.title,
    lastServiceDate: r.last_service_date,
    lastServiceOdometer: r.last_service_odometer,
    intervalKm: r.interval_km,
    intervalMonths: r.interval_months,
    reminderEnabled: r.reminder_enabled === 1,
    notificationIds: ids,
    notes: r.notes,
  };
};

export async function listMaintenance(db: SQLiteDatabase, vehicleId?: string): Promise<Maintenance[]> {
  const rows = vehicleId
    ? await db.getAllAsync<MaintRow>('SELECT * FROM maintenance WHERE vehicle_id = ? ORDER BY title', vehicleId)
    : await db.getAllAsync<MaintRow>('SELECT * FROM maintenance ORDER BY title');
  return rows.map(toMaint);
}

export async function getMaintenance(db: SQLiteDatabase, id: string): Promise<Maintenance | null> {
  const r = await db.getFirstAsync<MaintRow>('SELECT * FROM maintenance WHERE id = ?', id);
  return r ? toMaint(r) : null;
}

export async function saveMaintenance(db: SQLiteDatabase, m: Omit<Maintenance, 'id' | 'notificationIds'> & { id?: string }): Promise<string> {
  if (m.id) {
    await db.runAsync(
      'UPDATE maintenance SET title = ?, last_service_date = ?, last_service_odometer = ?, interval_km = ?, interval_months = ?, reminder_enabled = ?, notes = ? WHERE id = ?',
      m.title.trim(), m.lastServiceDate, m.lastServiceOdometer, m.intervalKm, m.intervalMonths, m.reminderEnabled ? 1 : 0, m.notes.trim(), m.id,
    );
    return m.id;
  }
  const id = createId();
  await db.runAsync(
    'INSERT INTO maintenance (id, vehicle_id, title, last_service_date, last_service_odometer, interval_km, interval_months, reminder_enabled, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, m.vehicleId, m.title.trim(), m.lastServiceDate, m.lastServiceOdometer, m.intervalKm, m.intervalMonths, m.reminderEnabled ? 1 : 0, m.notes.trim(),
  );
  return id;
}

export async function setMaintenanceNotifications(db: SQLiteDatabase, id: string, ids: string[]): Promise<void> {
  await db.runAsync('UPDATE maintenance SET notification_ids = ? WHERE id = ?', JSON.stringify(ids), id);
}

export async function deleteMaintenance(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM maintenance WHERE id = ?', id);
}

/* ------------------------------------------------------------- Services */

interface ServiceRow {
  id: string;
  maintenance_id: string | null;
  vehicle_id: string;
  title: string;
  date: string;
  odometer: number | null;
  cost: number;
  notes: string;
}

const toService = (r: ServiceRow): ServiceRecord => ({ id: r.id, maintenanceId: r.maintenance_id, vehicleId: r.vehicle_id, title: r.title, date: r.date, odometer: r.odometer, cost: r.cost, notes: r.notes });

export async function listServices(db: SQLiteDatabase, vehicleId: string): Promise<ServiceRecord[]> {
  return (await db.getAllAsync<ServiceRow>('SELECT * FROM service_records WHERE vehicle_id = ? ORDER BY date DESC, created_at DESC', vehicleId)).map(toService);
}

/**
 * Records a completed service: stores the history entry, resets the
 * maintenance item's "last service" and, when it cost money, adds a matching
 * expense so totals stay complete.
 */
export async function logService(
  db: SQLiteDatabase,
  input: { vehicleId: string; maintenanceId: string | null; title: string; date: string; odometer: number | null; cost: number; notes: string; category: CarExpense['category'] },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const id = createId();
    await db.runAsync(
      'INSERT INTO service_records (id, maintenance_id, vehicle_id, title, date, odometer, cost, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, input.maintenanceId, input.vehicleId, input.title.trim(), input.date, input.odometer, input.cost, input.notes.trim(), nowISO(),
    );
    if (input.maintenanceId) {
      await db.runAsync('UPDATE maintenance SET last_service_date = ?, last_service_odometer = COALESCE(?, last_service_odometer) WHERE id = ?', input.date, input.odometer, input.maintenanceId);
    }
    if (input.cost > 0) {
      await db.runAsync(
        'INSERT INTO car_expenses (id, vehicle_id, category, amount, date, odometer, notes, service_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        createId(), input.vehicleId, input.category, input.cost, input.date, input.odometer, input.title.trim(), id, nowISO(),
      );
    }
    await bumpOdometer(db, input.vehicleId, input.odometer);
  });
}

export async function deleteService(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM car_expenses WHERE service_id = ?', id);
    await db.runAsync('DELETE FROM service_records WHERE id = ?', id);
  });
}
