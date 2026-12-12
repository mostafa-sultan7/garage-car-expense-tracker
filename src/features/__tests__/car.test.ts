import {
  averageConsumption,
  checkOdometer,
  consumptionSegments,
  distanceDriven,
  maintenanceStatus,
  monthlyAverage,
  parseLiters,
  pricePerLiter,
  totalsByCategory,
  type FuelEntry,
} from '../car';

const fill = (id: string, odometer: number, liters: number, cost: number, full = true, date = '2025-01-01'): FuelEntry => ({
  id, date, odometer, milliliters: liters * 1000, totalCost: cost, isFullTank: full,
});

describe('fuel consumption (full-to-full)', () => {
  it('skips the first fill and measures between full tanks', () => {
    const segs = consumptionSegments([fill('a', 10000, 40, 6000), fill('b', 10500, 35, 5250), fill('c', 11000, 30, 4500)]);
    expect(segs).toHaveLength(2);
    expect(segs[0]).toMatchObject({ distance: 500, milliliters: 35000, lPer100: 7 });
    expect(segs[1]!.lPer100).toBe(6);
    expect(segs[0]!.costPerKm).toBe(10.5);
  });

  it('accumulates partial fills into the next full tank', () => {
    const segs = consumptionSegments([fill('a', 0, 50, 0), fill('b', 300, 20, 0, false), fill('c', 600, 22, 0)]);
    expect(segs).toHaveLength(1);
    expect(segs[0]!.milliliters).toBe(42000);
    expect(segs[0]!.lPer100).toBe(7);
  });

  it('ignores partial fills before the first full tank and handles unsorted input', () => {
    const segs = consumptionSegments([fill('c', 1400, 40, 0), fill('a', 800, 10, 0, false), fill('b', 1000, 45, 0)]);
    expect(segs).toHaveLength(1);
    expect(segs[0]!.distance).toBe(400);
    expect(segs[0]!.lPer100).toBe(10);
  });

  it('returns nothing without two full tanks', () => {
    expect(consumptionSegments([fill('a', 0, 40, 0, false), fill('b', 500, 40, 0)])).toEqual([]);
    expect(averageConsumption([])).toBeNull();
  });

  it('averages weighted by distance', () => {
    const segs = consumptionSegments([fill('a', 0, 1, 0), fill('b', 100, 10, 0), fill('c', 1100, 50, 0)]);
    expect(averageConsumption(segs)).toBeCloseTo((60 / 1100) * 100);
  });
});

describe('fuel helpers', () => {
  it('parses litres and computes unit price', () => {
    expect(parseLiters('42.35')).toBe(42350);
    expect(parseLiters('40,5')).toBe(40500);
    expect(parseLiters('0')).toBeNull();
    expect(parseLiters('abc')).toBeNull();
    expect(pricePerLiter(6000, 40000)).toBe(150);
  });
});

describe('odometer checks', () => {
  const existing = [
    { id: '1', date: '2025-01-10', odometer: 10000 },
    { id: '2', date: '2025-02-10', odometer: 11000 },
  ];
  it('accepts consistent readings', () => {
    expect(checkOdometer({ date: '2025-01-20', odometer: 10500 }, existing)).toBeNull();
    expect(checkOdometer({ date: '2025-03-01', odometer: 11000 }, existing)).toBeNull();
  });
  it('rejects readings that go backwards', () => {
    expect(checkOdometer({ date: '2025-03-01', odometer: 10900 }, existing)).toMatch(/Lower than an earlier/);
    expect(checkOdometer({ date: '2025-01-01', odometer: 10100 }, existing)).toMatch(/Higher than a later/);
    expect(checkOdometer({ date: '2025-01-01', odometer: -5 }, existing)).toMatch(/valid/);
  });
  it('ignores the entry being edited', () => {
    expect(checkOdometer({ id: '2', date: '2025-02-10', odometer: 10800 }, existing)).toBeNull();
  });
  it('computes distance driven', () => {
    expect(distanceDriven(existing)).toBe(1000);
    expect(distanceDriven([existing[0]!])).toBe(0);
  });
});

describe('maintenance status', () => {
  const item = { lastServiceDate: '2025-01-01', lastServiceOdometer: 50000, intervalKm: 10000, intervalMonths: 12 };
  it('is ok when far from due', () => {
    const s = maintenanceStatus(item, 52000, '2025-03-01');
    expect(s).toMatchObject({ dueDate: '2026-01-01', dueOdometer: 60000, kmLeft: 8000, state: 'ok' });
  });
  it('is due soon by distance or date', () => {
    expect(maintenanceStatus(item, 59200, '2025-03-01').state).toBe('soon');
    expect(maintenanceStatus(item, 52000, '2025-12-15').state).toBe('soon');
  });
  it('is overdue by whichever comes first', () => {
    expect(maintenanceStatus(item, 60000, '2025-03-01').state).toBe('overdue');
    expect(maintenanceStatus(item, 51000, '2026-01-02').state).toBe('overdue');
  });
  it('is unknown without history', () => {
    expect(maintenanceStatus({ lastServiceDate: null, lastServiceOdometer: null, intervalKm: 10000, intervalMonths: null }, 0, '2025-01-01').state).toBe('unknown');
  });
});

describe('statistics', () => {
  it('groups and averages costs', () => {
    const items = [
      { amount: 5000, date: '2025-01-01', category: 'Fuel' },
      { amount: 3000, date: '2025-02-01', category: 'Repairs' },
      { amount: 2000, date: '2025-03-01', category: 'Fuel' },
    ];
    expect(totalsByCategory(items)).toEqual([
      { category: 'Fuel', total: 7000 },
      { category: 'Repairs', total: 3000 },
    ]);
    expect(monthlyAverage(items, '2025-03-02')).toBe(Math.round(10000 / (60 / 30.4375)));
  });
});
