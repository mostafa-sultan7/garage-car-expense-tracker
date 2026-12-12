import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { AppText, Button, DateField, LoadingView, Row, Screen, SegmentedControl, SwitchRow, TextField } from '@/components/ui';
import { deleteFuel, getFuel, odometerReadings, saveFuel } from '@/db/repositories';
import { checkOdometer, parseLiters, pricePerLiter } from '@/features/car';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { formatMoney, parseAmount, toInputString } from '@/lib/money';
import { parseInteger } from '@/lib/validation';

type CostMode = 'total' | 'perLiter';

export default function EditFuel() {
  const db = useSQLiteContext();
  const { vehicleId, id } = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const { currency, code } = useCurrency();
  const [loaded, setLoaded] = useState(!id);
  const [date, setDate] = useState(todayKey());
  const [odo, setOdo] = useState('');
  const [liters, setLiters] = useState('');
  const [mode, setMode] = useState<CostMode>('total');
  const [cost, setCost] = useState('');
  const [full, setFull] = useState(true);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getFuel(db, id).then((f) => {
      if (f) {
        setDate(f.date);
        setOdo(String(f.odometer));
        setLiters(String(f.milliliters / 1000));
        setCost(toInputString(f.totalCost, currency.decimals));
        setFull(f.isFullTank);
        setNotes(f.notes);
      }
      setLoaded(true);
    });
  }, [db, id, currency.decimals]);

  const ml = parseLiters(liters);
  const money = parseAmount(cost, currency.decimals);
  // Price per litre is entered in minor units per litre; total = price × litres.
  const total = money === null || ml === null ? null : mode === 'total' ? money : Math.round((money * ml) / 1000);
  const unitPrice = total !== null && ml ? pricePerLiter(total, ml) : null;

  const onSave = async () => {
    const e: Record<string, string | undefined> = {};
    const o = parseInteger(odo);
    if (o === null || o < 0) e.odo = 'Enter the odometer reading.';
    else {
      const err = checkOdometer({ id, date, odometer: o }, await odometerReadings(db, vehicleId));
      if (err) e.odo = err;
    }
    if (ml === null) e.liters = 'Enter litres, e.g. 42.5';
    if (money === null) e.cost = 'Enter a valid amount.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setSaving(true);
    try {
      await saveFuel(db, { id, vehicleId, date, odometer: o!, milliliters: ml!, totalCost: total!, isFullTank: full, notes });
      router.back();
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit fill-up' : 'Add fill-up' }} />
      <Screen bottomInset footer={<Button title="Save fill-up" size="lg" onPress={onSave} loading={saving} />}>
        <DateField label="Date" value={date} onChange={setDate} maxDate={todayKey()} />
        <TextField label="Odometer" value={odo} onChangeText={setOdo} keyboardType="number-pad" suffix="km" error={errors.odo} autoFocus={!id} />
        <TextField label="Fuel quantity" value={liters} onChangeText={setLiters} keyboardType="decimal-pad" suffix="L" error={errors.liters} placeholder="e.g. 42.5" />
        <SegmentedControl value={mode} onChange={setMode} options={[{ value: 'total', label: 'Total cost' }, { value: 'perLiter', label: 'Price per litre' }]} />
        <TextField label={mode === 'total' ? 'Total cost' : 'Price per litre'} value={cost} onChangeText={setCost} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.cost} />
        {total !== null && unitPrice !== null ? (
          <AppText variant="caption" tone="muted">
            {mode === 'total' ? `${formatMoney(unitPrice, code)} per litre` : `Total ${formatMoney(total, code)}`}
          </AppText>
        ) : null}
        <SwitchRow label="Filled the tank completely" description="Consumption is measured between two full fill-ups. Turn off for partial top-ups." value={full} onValueChange={setFull} />
        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={120} placeholder="Station, fuel type…" />
        {id ? (
          <Row>
            <Button
              title="Delete"
              variant="danger"
              icon="trash-outline"
              style={{ flex: 1 }}
              onPress={async () => {
                if (await confirmDestructive('Delete fill-up?', 'Consumption figures will be recalculated.')) {
                  await deleteFuel(db, id);
                  router.back();
                }
              }}
            />
          </Row>
        ) : null}
      </Screen>
    </>
  );
}
