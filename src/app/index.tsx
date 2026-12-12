import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { VehiclePhoto } from '@/components/VehiclePhoto';
import { AppText, Badge, Button, Card, EmptyState, Fab, IconButton, LoadingView, Row, Screen, SectionHeader, StatCard } from '@/components/ui';
import { listMaintenance, listVehicles } from '@/db/repositories';
import { maintenanceStatus } from '@/features/car';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { todayKey } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { loadSampleVehicle } from '@/services/sampleData';

export default function Garage() {
  const db = useSQLiteContext();
  const { code } = useCurrency();
  const { data, loading, reload } = useFocusData(async () => {
    const [vehicles, maint] = await Promise.all([listVehicles(db), listMaintenance(db)]);
    const today = todayKey();
    const due = maint
      .map((m) => {
        const v = vehicles.find((x) => x.id === m.vehicleId);
        return v ? { m, v, s: maintenanceStatus(m, v.currentOdometer, today) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x && (x.s.state === 'soon' || x.s.state === 'overdue'));
    return { vehicles, due };
  }, [db]);

  if (loading || !data) return <LoadingView />;
  const total = data.vehicles.reduce((a, v) => a + v.totalCost, 0);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerRight: () => <IconButton icon="settings-outline" accessibilityLabel="Settings" onPress={() => router.push('/settings')} /> }} />
      <Screen contentStyle={{ paddingBottom: 110 }}>
        {data.vehicles.length === 0 ? (
          <>
            <EmptyState icon="car-sport-outline" title="Your garage is empty" message="Add a vehicle to start tracking fuel, expenses and maintenance." actionLabel="Add vehicle" onAction={() => router.push('/vehicle/edit')} />
            <Button
              title="Add a sample car"
              variant="ghost"
              icon="sparkles-outline"
              onPress={async () => {
                await loadSampleVehicle(db, code);
                await reload();
              }}
            />
          </>
        ) : (
          <>
            <Row>
              <StatCard label="Vehicles" value={String(data.vehicles.length)} icon="car-outline" />
              <StatCard label="Total spent" value={formatMoney(total, code, { compact: true })} icon="wallet-outline" />
            </Row>
            {data.due.length ? (
              <Card tone="alt">
                <AppText variant="subheading" style={{ marginBottom: 6 }}>
                  Maintenance due
                </AppText>
                {data.due.map(({ m, v, s }) => (
                  <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 8 }}>
                    <AppText variant="label" style={{ flex: 1 }} numberOfLines={1}>
                      {m.title} · {v.make} {v.model}
                    </AppText>
                    <Badge label={s.state === 'overdue' ? 'Overdue' : 'Soon'} tone={s.state === 'overdue' ? 'danger' : 'warning'} />
                  </View>
                ))}
              </Card>
            ) : null}
            <SectionHeader title="My vehicles" />
            {data.vehicles.map((v) => (
              <Card key={v.id} padded={false} onPress={() => router.push({ pathname: '/vehicle/[id]', params: { id: v.id } })} accessibilityLabel={`${v.year} ${v.make} ${v.model}`}>
                <VehiclePhoto fileName={v.imageFile} height={130} radius={0} />
                <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="heading">
                      {v.make} {v.model}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {v.year}
                      {v.licensePlate ? ` · ${v.licensePlate}` : ''} · {v.currentOdometer.toLocaleString('en-US')} km
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <AppText variant="subheading">{formatMoney(v.totalCost, code, { compact: true })}</AppText>
                    <AppText variant="caption" tone="muted">
                      total cost
                    </AppText>
                  </View>
                </View>
              </Card>
            ))}
          </>
        )}
      </Screen>
      <Fab accessibilityLabel="Add vehicle" onPress={() => router.push('/vehicle/edit')} />
    </View>
  );
}
