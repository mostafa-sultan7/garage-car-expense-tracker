import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { Button, DateField, LoadingView, Screen, SelectField, TextField } from '@/components/ui';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { getVehicle, listMaintenance, logService, odometerReadings } from '@/db/repositories';
import { checkOdometer } from '@/features/car';
import { useCurrency } from '@/hooks/useSettings';
import { notify } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { parseAmount } from '@/lib/money';
import { parseInteger } from '@/lib/validation';
import { syncMaintenanceReminder } from '@/services/maintenanceReminders';
import type { CarExpense, Maintenance } from '@/types/models';

const OTHER = '__other__';

export default function LogService() {
  const db = useSQLiteContext();
  const { vehicleId, maintenanceId } = useLocalSearchParams<{ vehicleId: string; maintenanceId?: string }>();
  const { currency } = useCurrency();
  const [items, setItems] = useState<Maintenance[] | null>(null);
  const [itemId, setItemId] = useState<string>(maintenanceId ?? OTHER);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey());
  const [odo, setOdo] = useState('');
  const [cost, setCost] = useState('');
  const [category, setCategory] = useState<CarExpense['category']>('repairs');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([listMaintenance(db, vehicleId), getVehicle(db, vehicleId)]).then(([list, v]) => {
      setItems(list);
      if (v) setOdo(String(v.currentOdometer));
      const m = list.find((x) => x.id === maintenanceId);
      if (m && /oil/i.test(m.title)) setCategory('oil_change');
      if (m && /tire|tyre/i.test(m.title)) setCategory('tires');
    });
  }, [db, vehicleId, maintenanceId]);

  if (!items) return <LoadingView />;
  const selected = items.find((m) => m.id === itemId);

  const onSave = async () => {
    const e: Record<string, string | undefined> = {};
    const t = selected ? selected.title : title.trim();
    if (!t) e.title = 'What was done?';
    let o: number | null = null;
    if (odo.trim()) {
      o = parseInteger(odo);
      if (o === null) e.odo = 'Enter a whole number.';
      else {
        const err = checkOdometer({ date, odometer: o }, await odometerReadings(db, vehicleId));
        if (err) e.odo = err;
      }
    }
    const c = cost.trim() ? parseAmount(cost, currency.decimals) : 0;
    if (c === null) e.cost = 'Enter a valid amount.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setSaving(true);
    try {
      await logService(db, { vehicleId, maintenanceId: selected?.id ?? null, title: t, date, odometer: o, cost: c!, notes, category });
      if (selected) await syncMaintenanceReminder(db, selected.id);
      router.back();
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomInset footer={<Button title="Save service" size="lg" onPress={onSave} loading={saving} />}>
      <SelectField label="Maintenance item" value={itemId} onChange={setItemId} options={[...items.map((m) => ({ value: m.id, label: m.title })), { value: OTHER, label: 'Other / one-off service' }]} />
      {!selected ? <TextField label="What was done" value={title} onChangeText={setTitle} error={errors.title} placeholder="e.g. Replaced wiper blades" maxLength={60} /> : null}
      <DateField label="Date" value={date} onChange={setDate} maxDate={todayKey()} />
      <TextField label="Odometer" value={odo} onChangeText={setOdo} keyboardType="number-pad" suffix="km" error={errors.odo} />
      <TextField label="Cost (optional)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.cost} helper="If entered, it’s also added to this vehicle’s expenses." />
      {cost.trim() ? (
        <SelectField label="Expense category" value={category} onChange={setCategory} options={EXPENSE_CATEGORIES.filter((c) => c.value !== 'fuel').map((c) => ({ value: c.value as CarExpense['category'], label: c.label, icon: c.icon, color: c.color }))} />
      ) : null}
      <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={300} placeholder="Garage, parts used…" />
    </Screen>
  );
}
