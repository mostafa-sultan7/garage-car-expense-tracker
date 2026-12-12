import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { VehiclePhoto } from '@/components/VehiclePhoto';
import { AppText, Badge, Button, Card, Divider, EmptyState, IconButton, IconCircle, ListRow, LoadingView, ProgressBar, Row, Screen, SectionHeader, StatCard } from '@/components/ui';
import { categoryMeta } from '@/constants/categories';
import { getVehicle, listExpenses, listFuel, listMaintenance, odometerReadings } from '@/db/repositories';
import { averageConsumption, consumptionSegments, distanceDriven, formatLiters, maintenanceStatus } from '@/features/car';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatDate, todayKey } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function VehicleDetails() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { code } = useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useFocusData(async () => {
    const v = await getVehicle(db, id);
    if (!v) return null;
    const [expenses, fuel, maint, readings] = await Promise.all([listExpenses(db, id), listFuel(db, id), listMaintenance(db, id), odometerReadings(db, id)]);
    return { v, expenses, fuel, maint, readings };
  }, [db, id]);

  if (loading) return <LoadingView />;
  if (!data) return <Screen><EmptyState icon="alert-circle-outline" title="Vehicle not found" actionLabel="Back" onAction={() => router.back()} /></Screen>;
  const { v, expenses, fuel, maint, readings } = data;
  const today = todayKey();
  const avg = averageConsumption(consumptionSegments(fuel));
  const distance = distanceDriven(readings);
  const costPerKm = distance > 0 ? v.totalCost / distance : null;
  const statuses = maint.map((m) => ({ m, s: maintenanceStatus(m, v.currentOdometer, today) })).sort((a, b) => b.s.used - a.s.used);
  const recent = [
    ...expenses.map((e) => ({ id: e.id, kind: 'expense' as const, title: categoryMeta(e.category).label, sub: e.notes, date: e.date, amount: e.amount, cat: e.category })),
    ...fuel.map((f) => ({ id: f.id, kind: 'fuel' as const, title: 'Fuel', sub: `${formatLiters(f.milliliters)}${f.isFullTank ? '' : ' (partial)'}`, date: f.date, amount: f.totalCost, cat: 'fuel' })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <>
      <Stack.Screen options={{ title: `${v.make} ${v.model}`, headerRight: () => <IconButton icon="create-outline" accessibilityLabel="Edit vehicle" onPress={() => router.push({ pathname: '/vehicle/edit', params: { id } })} /> }} />
      <Screen>
        <VehiclePhoto fileName={v.imageFile} height={170} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Badge label={String(v.year)} tone="muted" />
          {v.engineSize ? <Badge label={v.engineSize} tone="muted" /> : null}
          {v.licensePlate ? <Badge label={v.licensePlate} tone="primary" /> : null}
          <Badge label={`${v.currentOdometer.toLocaleString('en-US')} km`} tone="muted" />
        </View>
        <Row>
          <StatCard label="Total cost" value={formatMoney(v.totalCost, code, { compact: true })} icon="wallet-outline" />
          <StatCard label="Avg consumption" value={avg !== null ? `${avg.toFixed(1)} L/100km` : '—'} icon="speedometer-outline" hint={avg === null ? 'Needs 2 full fill-ups' : undefined} />
        </Row>
        <Row>
          <StatCard label="Cost per km" value={costPerKm !== null ? formatMoney(Math.round(costPerKm), code) : '—'} icon="trending-up-outline" hint={costPerKm === null ? 'Log odometer readings' : `${distance.toLocaleString('en-US')} km tracked`} />
        </Row>
        <Row>
          <Button title="Expense" icon="add" size="sm" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/expense/edit', params: { vehicleId: id } })} />
          <Button title="Fill-up" icon="speedometer" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/fuel/edit', params: { vehicleId: id } })} />
          <Button title="Service" icon="build" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/maintenance/log', params: { vehicleId: id } })} />
        </Row>

        <Card>
          <ListRow title="Fuel log" subtitle={`${fuel.length} fill-up${fuel.length === 1 ? '' : 's'}`} icon="speedometer" chevron onPress={() => router.push({ pathname: '/vehicle/fuel', params: { id } })} />
          <Divider />
          <ListRow title="Maintenance reminders" subtitle={`${maint.length} item${maint.length === 1 ? '' : 's'}`} icon="alarm" chevron onPress={() => router.push({ pathname: '/vehicle/reminders', params: { id } })} />
          <Divider />
          <ListRow title="Maintenance history" subtitle="Services and expenses" icon="document-text" chevron onPress={() => router.push({ pathname: '/vehicle/history', params: { id } })} />
          <Divider />
          <ListRow title="Statistics" subtitle="Costs, consumption and breakdown" icon="stats-chart" chevron onPress={() => router.push({ pathname: '/vehicle/stats', params: { id } })} />
        </Card>

        {statuses.length ? (
          <>
            <SectionHeader title="Upcoming maintenance" actionLabel="All" onAction={() => router.push({ pathname: '/vehicle/reminders', params: { id } })} />
            <Card>
              {statuses.slice(0, 3).map(({ m, s }, i) => (
                <View key={m.id} style={{ paddingVertical: 10, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="label">{m.title}</AppText>
                    <Badge label={s.state === 'overdue' ? 'Overdue' : s.state === 'soon' ? 'Due soon' : s.state === 'ok' ? 'OK' : 'Set last service'} tone={s.state === 'overdue' ? 'danger' : s.state === 'soon' ? 'warning' : s.state === 'ok' ? 'success' : 'muted'} />
                  </View>
                  <ProgressBar value={s.used} color={s.state === 'overdue' ? colors.danger : s.state === 'soon' ? colors.warning : colors.primary} height={6} />
                  <AppText variant="caption" tone="muted">
                    {[s.dueDate ? `by ${formatDate(s.dueDate)}` : null, s.dueOdometer !== null ? `at ${s.dueOdometer.toLocaleString('en-US')} km` : null].filter(Boolean).join(' or ') || 'No interval history yet'}
                  </AppText>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Recent" />
        <Card>
          {recent.length === 0 ? (
            <AppText tone="muted">No fuel or expenses logged yet.</AppText>
          ) : (
            recent.map((r, i) => (
              <View key={r.id}>
                {i ? <Divider /> : null}
                <ListRow
                  title={r.title}
                  subtitle={[formatDate(r.date), r.sub].filter(Boolean).join(' · ')}
                  leading={<IconCircle icon={categoryMeta(r.cat).icon} color={categoryMeta(r.cat).color} size={36} />}
                  rightText={formatMoney(r.amount, code)}
                  onPress={() => router.push(r.kind === 'fuel' ? { pathname: '/fuel/edit', params: { vehicleId: id, id: r.id } } : { pathname: '/expense/edit', params: { vehicleId: id, id: r.id } })}
                />
              </View>
            ))
          )}
        </Card>
      </Screen>
    </>
  );
}
