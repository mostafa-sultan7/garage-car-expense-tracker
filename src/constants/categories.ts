import type { IconName } from '@/components/ui';
import type { ExpenseCategory } from '@/types/models';

export const EXPENSE_CATEGORIES: readonly { value: ExpenseCategory; label: string; icon: IconName; color: string }[] = [
  { value: 'fuel', label: 'Fuel', icon: 'speedometer', color: '#F97316' },
  { value: 'oil_change', label: 'Oil change', icon: 'water', color: '#A16207' },
  { value: 'tires', label: 'Tires', icon: 'disc', color: '#475569' },
  { value: 'repairs', label: 'Repairs', icon: 'construct', color: '#DC2626' },
  { value: 'insurance', label: 'Insurance', icon: 'shield-checkmark', color: '#2563EB' },
  { value: 'registration', label: 'Registration', icon: 'document-text', color: '#7C3AED' },
  { value: 'parking', label: 'Parking', icon: 'car', color: '#0D9488' },
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle', color: '#64748B' },
];

export function categoryMeta(c: string) {
  return EXPENSE_CATEGORIES.find((x) => x.value === c) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]!;
}

export const MAINTENANCE_PRESETS: readonly { title: string; intervalKm: number | null; intervalMonths: number | null }[] = [
  { title: 'Oil change', intervalKm: 10000, intervalMonths: 12 },
  { title: 'Annual inspection', intervalKm: null, intervalMonths: 12 },
  { title: 'Tire rotation', intervalKm: 10000, intervalMonths: null },
  { title: 'Brake check', intervalKm: 20000, intervalMonths: 24 },
  { title: 'Air filter', intervalKm: 20000, intervalMonths: 24 },
  { title: 'Coolant', intervalKm: 60000, intervalMonths: 48 },
];
