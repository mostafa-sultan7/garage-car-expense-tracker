import type { SQLiteDatabase } from 'expo-sqlite';

import { getMaintenance, getVehicle, listMaintenance, setMaintenanceNotifications } from '@/db/repositories';
import { maintenanceStatus } from '@/features/car';
import { addDays, atTime, formatDate, todayKey } from '@/lib/date';
import { cancelNotification, ensureNotificationPermission, scheduleAt } from '@/services/notifications';

/**
 * Date-based maintenance gets two local notifications: a week before and on
 * the due day (09:00). Distance-based intervals can't be scheduled in advance,
 * so they appear on the dashboard and vehicle screens instead.
 */
export async function syncMaintenanceReminder(db: SQLiteDatabase, maintenanceId: string, askPermission = false): Promise<'scheduled' | 'off' | 'denied' | 'none'> {
  const m = await getMaintenance(db, maintenanceId);
  if (!m) return 'none';
  for (const id of m.notificationIds) await cancelNotification(id);
  const v = await getVehicle(db, m.vehicleId);
  if (!m.reminderEnabled || !v) {
    await setMaintenanceNotifications(db, m.id, []);
    return 'off';
  }
  const s = maintenanceStatus(m, v.currentOdometer, todayKey());
  if (!s.dueDate) {
    await setMaintenanceNotifications(db, m.id, []);
    return 'none';
  }
  if (askPermission && (await ensureNotificationPermission()) !== 'granted') {
    await setMaintenanceNotifications(db, m.id, []);
    return 'denied';
  }
  const name = `${v.make} ${v.model}`;
  const ids: string[] = [];
  const week = await scheduleAt(atTime(addDays(s.dueDate, -7), 9, 0), `${m.title} due next week`, `${name}: due ${formatDate(s.dueDate, 'long')}`);
  if (week) ids.push(week);
  const day = await scheduleAt(atTime(s.dueDate, 9, 0), `${m.title} is due today`, `${name}: time for ${m.title.toLowerCase()}.`);
  if (day) ids.push(day);
  await setMaintenanceNotifications(db, m.id, ids);
  return ids.length ? 'scheduled' : 'none';
}

export async function syncVehicleReminders(db: SQLiteDatabase, vehicleId: string): Promise<void> {
  for (const m of await listMaintenance(db, vehicleId)) await syncMaintenanceReminder(db, m.id);
}
