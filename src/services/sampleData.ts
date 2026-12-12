import type { SQLiteDatabase } from 'expo-sqlite';

import { logService, saveExpense, saveFuel, saveMaintenance, saveVehicle } from '@/db/repositories';
import { addDays, addMonths, todayKey } from '@/lib/date';
import { getCurrency } from '@/lib/money';

export async function loadSampleVehicle(db: SQLiteDatabase, currency: string): Promise<void> {
  const s = 10 ** getCurrency(currency).decimals;
  const t = todayKey();
  const id = await saveVehicle(db, { make: 'Toyota', model: 'Corolla', year: 2019, engineSize: '1.8L', licensePlate: 'ABC 1234', currentOdometer: 48200, imageFile: null });
  // Fill-ups roughly every 2 weeks, ~6.5 L/100 km.
  const fills: [number, number, number, boolean][] = [
    [-84, 48200, 42.0, true], [-70, 48780, 37.4, true], [-56, 49350, 38.1, true], [-45, 49700, 15.0, false],
    [-42, 49960, 24.3, true], [-28, 50540, 37.0, true], [-14, 51130, 39.2, true], [-2, 51690, 36.1, true],
  ];
  for (const [d, odo, liters, full] of fills) {
    await saveFuel(db, { vehicleId: id, date: addDays(t, d), odometer: odo, milliliters: Math.round(liters * 1000), totalCost: Math.round(liters * 1.62 * s), isFullTank: full, notes: '' });
  }
  await saveExpense(db, { vehicleId: id, category: 'insurance', amount: 540 * s, date: addDays(t, -80), odometer: null, notes: 'Annual policy' });
  await saveExpense(db, { vehicleId: id, category: 'parking', amount: 12 * s, date: addDays(t, -20), odometer: null, notes: 'Downtown' });
  await saveExpense(db, { vehicleId: id, category: 'registration', amount: 95 * s, date: addDays(t, -60), odometer: null, notes: '' });
  const oil = await saveMaintenance(db, { vehicleId: id, title: 'Oil change', lastServiceDate: null, lastServiceOdometer: null, intervalKm: 10000, intervalMonths: 12, reminderEnabled: true, notes: '5W-30 synthetic' });
  await logService(db, { vehicleId: id, maintenanceId: oil, title: 'Oil change', date: addMonths(t, -10), odometer: 42500, cost: 68 * s, notes: 'Quick Lube', category: 'oil_change' });
  await saveMaintenance(db, { vehicleId: id, title: 'Annual inspection', lastServiceDate: addMonths(addDays(t, 20), -12), lastServiceOdometer: 40100, intervalKm: null, intervalMonths: 12, reminderEnabled: true, notes: '' });
  await saveMaintenance(db, { vehicleId: id, title: 'Tire rotation', lastServiceDate: addMonths(t, -3), lastServiceOdometer: 49000, intervalKm: 10000, intervalMonths: null, reminderEnabled: false, notes: '' });
}
