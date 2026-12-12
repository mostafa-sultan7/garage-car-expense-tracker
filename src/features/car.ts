import { addMonths, diffDays, type DateKey } from '@/lib/date';

/* ------------------------------------------------------------ Fuel economy */

export interface FuelEntry {
  id: string;
  date: DateKey;
  odometer: number;
  /** Litres × 1000 (millilitres) to keep integer maths. */
  milliliters: number;
  totalCost: number;
  isFullTank: boolean;
}

export interface ConsumptionSegment {
  /** Fill-up that closes the segment. */
  endId: string;
  fromOdometer: number;
  toOdometer: number;
  distance: number;
  milliliters: number;
  cost: number;
  /** L/100 km */
  lPer100: number;
  /** minor units per km */
  costPerKm: number;
}

/** Sorts by odometer, then date, for stable chronological order. */
export function sortFuel<T extends { odometer: number; date: DateKey }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.odometer - b.odometer || a.date.localeCompare(b.date));
}

/**
 * Full-tank-to-full-tank method. Fuel consumption can only be measured
 * between two full fill-ups: the fuel added after the first full tank (all
 * partial fills plus the closing full fill) was burned over that distance.
 * Fill-ups before the first full tank can't be measured and are skipped.
 */
export function consumptionSegments(entries: readonly FuelEntry[]): ConsumptionSegment[] {
  const sorted = sortFuel(entries);
  const out: ConsumptionSegment[] = [];
  let anchor: FuelEntry | null = null;
  let ml = 0;
  let cost = 0;
  for (const e of sorted) {
    if (!anchor) {
      if (e.isFullTank) anchor = e;
      continue;
    }
    ml += e.milliliters;
    cost += e.totalCost;
    if (e.isFullTank) {
      const distance = e.odometer - anchor.odometer;
      if (distance > 0) {
        out.push({
          endId: e.id,
          fromOdometer: anchor.odometer,
          toOdometer: e.odometer,
          distance,
          milliliters: ml,
          cost,
          lPer100: ml / (distance * 10),
          costPerKm: cost / distance,
        });
      }
      anchor = e;
      ml = 0;
      cost = 0;
    }
  }
  return out;
}

/** Distance-weighted average L/100 km across segments (null if none). */
export function averageConsumption(segments: readonly ConsumptionSegment[]): number | null {
  const d = segments.reduce((a, s) => a + s.distance, 0);
  if (!d) return null;
  const ml = segments.reduce((a, s) => a + s.milliliters, 0);
  return ml / (d * 10);
}

/** Price per litre in minor units (rounded). */
export function pricePerLiter(totalCost: number, milliliters: number): number {
  if (milliliters <= 0) return 0;
  return Math.round((totalCost * 1000) / milliliters);
}

/** Parses litres like "42.35" into millilitres. */
export function parseLiters(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{0,3})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const ml = Number(w) * 1000 + Number((f + '000').slice(0, 3));
  return ml > 0 ? ml : null;
}

export function formatLiters(ml: number): string {
  return `${(ml / 1000).toFixed(2).replace(/\.?0+$/, '')} L`;
}

/* -------------------------------------------------------------- Odometer */

export interface OdometerReading {
  id?: string;
  date: DateKey;
  odometer: number;
}

/**
 * Checks a new reading against existing ones: readings must not go backwards
 * in time (a later date can't have a lower odometer, an earlier date can't
 * have a higher one). Returns an error message or null.
 */
export function checkOdometer(reading: OdometerReading, existing: readonly OdometerReading[]): string | null {
  if (!Number.isInteger(reading.odometer) || reading.odometer < 0) return 'Enter a valid odometer reading.';
  if (reading.odometer > 2_000_000) return 'That reading looks too high.';
  for (const e of existing) {
    if (reading.id && e.id === reading.id) continue;
    if (e.date < reading.date && e.odometer > reading.odometer) {
      return `Lower than an earlier reading (${e.odometer.toLocaleString('en-US')} km on ${e.date}).`;
    }
    if (e.date > reading.date && e.odometer < reading.odometer) {
      return `Higher than a later reading (${e.odometer.toLocaleString('en-US')} km on ${e.date}).`;
    }
  }
  return null;
}

/** Distance covered across all readings. */
export function distanceDriven(readings: readonly { odometer: number }[]): number {
  if (readings.length < 2) return 0;
  const odos = readings.map((r) => r.odometer);
  return Math.max(...odos) - Math.min(...odos);
}

/* ----------------------------------------------------------- Maintenance */

export interface MaintenanceItem {
  lastServiceDate: DateKey | null;
  lastServiceOdometer: number | null;
  intervalKm: number | null;
  intervalMonths: number | null;
}

export type MaintenanceState = 'ok' | 'soon' | 'overdue' | 'unknown';

export interface MaintenanceStatus {
  dueDate: DateKey | null;
  dueOdometer: number | null;
  daysLeft: number | null;
  kmLeft: number | null;
  state: MaintenanceState;
  /** 0..1 of the interval used (max of the date and km measures). */
  used: number;
}

export const SOON_DAYS = 30;
export const SOON_KM = 1000;

/** Whichever comes first: date-based or distance-based interval. */
export function maintenanceStatus(item: MaintenanceItem, currentOdometer: number, today: DateKey): MaintenanceStatus {
  const dueDate = item.lastServiceDate && item.intervalMonths ? addMonths(item.lastServiceDate, item.intervalMonths) : null;
  const dueOdometer = item.lastServiceOdometer !== null && item.intervalKm ? item.lastServiceOdometer + item.intervalKm : null;
  const daysLeft = dueDate ? diffDays(today, dueDate) : null;
  const kmLeft = dueOdometer !== null ? dueOdometer - currentOdometer : null;
  let used = 0;
  if (dueDate && item.lastServiceDate) {
    const total = Math.max(1, diffDays(item.lastServiceDate, dueDate));
    used = Math.max(used, diffDays(item.lastServiceDate, today) / total);
  }
  if (dueOdometer !== null && item.lastServiceOdometer !== null && item.intervalKm) {
    used = Math.max(used, (currentOdometer - item.lastServiceOdometer) / item.intervalKm);
  }
  let state: MaintenanceState = 'unknown';
  if (daysLeft !== null || kmLeft !== null) {
    state = 'ok';
    if ((daysLeft !== null && daysLeft <= SOON_DAYS) || (kmLeft !== null && kmLeft <= SOON_KM)) state = 'soon';
    if ((daysLeft !== null && daysLeft < 0) || (kmLeft !== null && kmLeft <= 0)) state = 'overdue';
  }
  return { dueDate, dueOdometer, daysLeft, kmLeft, state, used: Math.max(0, used) };
}

/* ------------------------------------------------------------ Statistics */

export interface CostLike {
  amount: number;
  date: DateKey;
  category: string;
}

export function totalsByCategory(items: readonly CostLike[]): { category: string; total: number }[] {
  const map = new Map<string, number>();
  for (const i of items) map.set(i.category, (map.get(i.category) ?? 0) + i.amount);
  return [...map.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

/** Average monthly cost from the first record to today (at least one month). */
export function monthlyAverage(items: readonly CostLike[], today: DateKey): number {
  if (!items.length) return 0;
  const first = items.reduce((m, i) => (i.date < m ? i.date : m), items[0]!.date);
  const months = Math.max(1, diffDays(first, today) / 30.4375);
  return Math.round(items.reduce((a, i) => a + i.amount, 0) / months);
}
