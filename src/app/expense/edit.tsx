import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, DateField, IconCircle, LoadingView, Screen, TextField } from '@/components/ui';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { deleteExpense, getExpense, odometerReadings, saveExpense } from '@/db/repositories';
import { checkOdometer } from '@/features/car';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { parseAmount, toInputString } from '@/lib/money';
import { parseInteger } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';
import type { CarExpense } from '@/types/models';

export default function EditExpense() {
  const db = useSQLiteContext();
  const { colors, radius } = useTheme();
  const { vehicleId, id } = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const { currency } = useCurrency();
  const [loaded, setLoaded] = useState(!id);
  const [category, setCategory] = useState<CarExpense['category'] | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayKey());
  const [odo, setOdo] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getExpense(db, id).then((e) => {
      if (e) {
        setCategory(e.category);
        setAmount(toInputString(e.amount, currency.decimals));
        setDate(e.date);
        setOdo(e.odometer !== null ? String(e.odometer) : '');
        setNotes(e.notes);
      }
      setLoaded(true);
    });
  }, [db, id, currency.decimals]);

  const onSave = async () => {
    const e: Record<string, string | undefined> = {};
    if (!category) e.category = 'Choose a category.';
    const a = parseAmount(amount, currency.decimals);
    if (a === null || a <= 0) e.amount = 'Enter an amount greater than zero.';
    let o: number | null = null;
    if (odo.trim()) {
      o = parseInteger(odo);
      if (o === null) e.odo = 'Enter a whole number.';
      else {
        const err = checkOdometer({ id, date, odometer: o }, await odometerReadings(db, vehicleId));
        if (err) e.odo = err;
      }
    }
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setSaving(true);
    try {
      await saveExpense(db, { id, vehicleId, category: category!, amount: a!, date, odometer: o, notes });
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
      <Stack.Screen options={{ title: id ? 'Edit expense' : 'Add expense' }} />
      <Screen bottomInset footer={<Button title="Save" size="lg" onPress={onSave} loading={saving} />}>
        <AppText variant="label" tone="muted">
          Category
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EXPENSE_CATEGORIES.map((c) => {
            const active = c.value === category;
            return (
              <Pressable
                key={c.value}
                onPress={() => {
                  if (c.value === 'fuel') {
                    router.replace({ pathname: '/fuel/edit', params: { vehicleId } });
                    return;
                  }
                  setCategory(c.value);
                  setErrors((x) => ({ ...x, category: undefined }));
                }}
                disabled={!!id && c.value === 'fuel'}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={c.value === 'fuel' ? 'Fuel, opens the fill-up form' : c.label}
                style={{ width: '23%', minWidth: 76, alignItems: 'center', gap: 4, padding: 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: active ? c.color : colors.border, backgroundColor: active ? c.color + '18' : colors.surface, opacity: id && c.value === 'fuel' ? 0.4 : 1 }}
              >
                <IconCircle icon={c.icon} color={c.color} size={34} />
                <AppText variant="caption" numberOfLines={1}>
                  {c.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {errors.category ? (
          <AppText variant="caption" tone="danger">
            {errors.category}
          </AppText>
        ) : null}
        <TextField label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.amount} />
        <DateField label="Date" value={date} onChange={setDate} maxDate={todayKey()} />
        <TextField label="Odometer (optional)" value={odo} onChangeText={setOdo} keyboardType="number-pad" suffix="km" error={errors.odo} />
        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={300} />
        {id ? (
          <Button
            title="Delete expense"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete expense?', 'This cannot be undone.')) {
                await deleteExpense(db, id);
                router.back();
              }
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}
