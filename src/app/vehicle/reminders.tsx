import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Badge, Button, Card, EmptyState, Fab, LoadingView, ProgressBar, Screen } from '@/components/ui';
import { getVehicle, listMaintenance } from '@/db/repositories';
import { maintenanceStatus } from '@/features/car';
import { useFocusData } from '@/hooks/useAsync';
import { formatDate, relativeDay, todayKey } from '@/lib/date';
import { useTheme } from '@/theme/ThemeProvider';

export default function Reminders() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useFocusData(async () => ({ v: await getVehicle(db, id), items: await listMaintenance(db, id) }), [db, id]);
  if (loading || !data?.v) return <LoadingView />;
  const today = todayKey();
  const rows = data.items.map((m) => ({ m, s: maintenanceStatus(m, data.v!.currentOdometer, today) })).sort((a, b) => b.s.used - a.s.used);

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <AppText variant="caption" tone="muted">
          Each item is due at whichever comes first: the distance or the time interval. Date-based items send a local notification a week before and on the due day. Distance-based items are checked against your latest odometer reading ({data.v.currentOdometer.toLocaleString('en-US')} km).
        </AppText>
        {rows.length === 0 ? (
          <EmptyState icon="alarm-outline" title="No maintenance items" message="Add oil changes, inspections, tire rotations and more." actionLabel="Add item" onAction={() => router.push({ pathname: '/maintenance/edit', params: { vehicleId: id } })} />
        ) : (
          rows.map(({ m, s }) => (
            <Card key={m.id} onPress={() => router.push({ pathname: '/maintenance/edit', params: { vehicleId: id, id: m.id } })} accessibilityLabel={`${m.title}, ${s.state}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <AppText variant="subheading" style={{ flex: 1 }}>
                  {m.title}
                </AppText>
                <Badge label={s.state === 'overdue' ? 'Overdue' : s.state === 'soon' ? 'Due soon' : s.state === 'ok' ? 'OK' : 'No history'} tone={s.state === 'overdue' ? 'danger' : s.state === 'soon' ? 'warning' : s.state === 'ok' ? 'success' : 'muted'} />
              </View>
              <AppText variant="caption" tone="muted" style={{ marginTop: 4 }}>
                Every {[m.intervalKm ? `${m.intervalKm.toLocaleString('en-US')} km` : null, m.intervalMonths ? `${m.intervalMonths} month${m.intervalMonths === 1 ? '' : 's'}` : null].filter(Boolean).join(' or ')}
                {m.reminderEnabled ? '' : ' · reminder off'}
              </AppText>
              <View style={{ marginVertical: 10 }}>
                <ProgressBar value={s.used} color={s.state === 'overdue' ? colors.danger : s.state === 'soon' ? colors.warning : colors.primary} />
              </View>
              <AppText variant="caption">
                {s.state === 'unknown'
                  ? 'Log a service to start tracking this interval.'
                  : [
                      s.dueDate ? `Due ${formatDate(s.dueDate)} (${relativeDay(s.dueDate).toLowerCase()})` : null,
                      s.kmLeft !== null ? (s.kmLeft <= 0 ? `${(-s.kmLeft).toLocaleString('en-US')} km overdue` : `${s.kmLeft.toLocaleString('en-US')} km left`) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </AppText>
              <Button title="Log service" size="sm" variant="secondary" icon="checkmark" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/maintenance/log', params: { vehicleId: id, maintenanceId: m.id } })} />
            </Card>
          ))
        )}
      </Screen>
      <Fab accessibilityLabel="Add maintenance item" onPress={() => router.push({ pathname: '/maintenance/edit', params: { vehicleId: id } })} />
    </View>
  );
}
