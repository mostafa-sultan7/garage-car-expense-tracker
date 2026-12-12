import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { AppText, Button, Chip, ChipRow, DateField, LoadingView, Row, Screen, SwitchRow, TextField } from '@/components/ui';
import { MAINTENANCE_PRESETS } from '@/constants/categories';
import { deleteMaintenance, getMaintenance, saveMaintenance } from '@/db/repositories';
import { confirmDestructive, notify } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { parseInteger } from '@/lib/validation';
import { cancelNotification } from '@/services/notifications';
import { syncMaintenanceReminder } from '@/services/maintenanceReminders';

export default function EditMaintenance() {
  const db = useSQLiteContext();
  const { vehicleId, id } = useLocalSearchParams<{ vehicleId: string; id?: string }>();
  const [loaded, setLoaded] = useState(!id);
  const [title, setTitle] = useState('');
  const [km, setKm] = useState('');
  const [months, setMonths] = useState('');
  const [lastDate, setLastDate] = useState<string | null>(null);
  const [lastOdo, setLastOdo] = useState('');
  const [reminder, setReminder] = useState(true);
  const [notes, setNotes] = useState('');
  const [notificationIds, setNotificationIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getMaintenance(db, id).then((m) => {
      if (m) {
        setTitle(m.title);
        setKm(m.intervalKm ? String(m.intervalKm) : '');
        setMonths(m.intervalMonths ? String(m.intervalMonths) : '');
        setLastDate(m.lastServiceDate);
        setLastOdo(m.lastServiceOdometer !== null ? String(m.lastServiceOdometer) : '');
        setReminder(m.reminderEnabled);
        setNotes(m.notes);
        setNotificationIds(m.notificationIds);
      }
      setLoaded(true);
    });
  }, [db, id]);

  const onSave = async () => {
    const e: Record<string, string | undefined> = {};
    if (!title.trim()) e.title = 'Enter a name.';
    const k = km.trim() ? parseInteger(km) : null;
    const mo = months.trim() ? parseInteger(months) : null;
    if (km.trim() && (k === null || k <= 0)) e.km = 'Enter a positive number.';
    if (months.trim() && (mo === null || mo <= 0 || mo > 120)) e.months = 'Enter 1–120 months.';
    if (!e.km && !e.months && k === null && mo === null) e.km = 'Set a distance or time interval (or both).';
    const lo = lastOdo.trim() ? parseInteger(lastOdo) : null;
    if (lastOdo.trim() && (lo === null || lo < 0)) e.lastOdo = 'Enter a whole number.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setSaving(true);
    try {
      const mid = await saveMaintenance(db, { id, vehicleId, title, intervalKm: k, intervalMonths: mo, lastServiceDate: lastDate, lastServiceOdometer: lo, reminderEnabled: reminder, notes });
      const r = await syncMaintenanceReminder(db, mid, reminder);
      if (r === 'denied') notify('Reminder not scheduled', 'Notifications are turned off for this app. Due items still show in the app.');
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
      <Stack.Screen options={{ title: id ? 'Edit maintenance' : 'New maintenance item' }} />
      <Screen bottomInset footer={<Button title="Save" size="lg" onPress={onSave} loading={saving} />}>
        {!id ? (
          <ChipRow>
            {MAINTENANCE_PRESETS.map((p) => (
              <Chip
                key={p.title}
                label={p.title}
                selected={title === p.title}
                onPress={() => {
                  setTitle(p.title);
                  setKm(p.intervalKm ? String(p.intervalKm) : '');
                  setMonths(p.intervalMonths ? String(p.intervalMonths) : '');
                }}
              />
            ))}
          </ChipRow>
        ) : null}
        <TextField label="Name" value={title} onChangeText={setTitle} error={errors.title} maxLength={40} placeholder="e.g. Oil change" />
        <Row>
          <TextField containerStyle={{ flex: 1 }} label="Every (km)" value={km} onChangeText={setKm} keyboardType="number-pad" error={errors.km} placeholder="10000" />
          <TextField containerStyle={{ flex: 1 }} label="Every (months)" value={months} onChangeText={setMonths} keyboardType="number-pad" error={errors.months} placeholder="12" />
        </Row>
        <AppText variant="label" tone="muted">
          Last service
        </AppText>
        <DateField label="Date" value={lastDate} onChange={setLastDate} maxDate={todayKey()} clearable onClear={() => setLastDate(null)} placeholder="Not recorded" />
        <TextField label="Odometer" value={lastOdo} onChangeText={setLastOdo} keyboardType="number-pad" suffix="km" error={errors.lastOdo} placeholder="Not recorded" />
        <SwitchRow label="Reminder notifications" description="A week before and on the due date (date-based intervals)" value={reminder} onValueChange={setReminder} />
        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={300} placeholder="Oil grade, part numbers…" />
        {id ? (
          <Button
            title="Delete item"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete maintenance item?', 'Its service history stays.')) {
                for (const n of notificationIds) await cancelNotification(n);
                await deleteMaintenance(db, id);
                router.back();
              }
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}
