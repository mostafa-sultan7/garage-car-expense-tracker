import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, BarChart, Card, DonutChart, EmptyState, Legend, LoadingView, Row, Screen, SectionHeader, StatCard } from '@/components/ui';
import { categoryMeta } from '@/constants/categories';
import { getVehicle, listExpenses, listFuel, odometerReadings } from '@/db/repositories';
import { averageConsumption, consumptionSegments, distanceDriven, monthlyAverage, totalsByCategory, type CostLike } from '@/features/car';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { addMonths, MONTH_SHORT, startOfMonth, todayKey } from '@/lib/date';
import { formatMoney, formatPercent } from '@/lib/money';

export default function Stats() {
  const db = useSQLiteContext();
  const { code } = useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useFocusData(async () => {
    const [v, expenses, fuel, readings] = await Promise.all([getVehicle(db, id), listExpenses(db, id), listFuel(db, id), odometerReadings(db, id)]);
    return { v, expenses, fuel, readings };
  }, [db, id]);
  if (loading || !data?.v) return <LoadingView />;

  const costs: CostLike[] = [
    ...data.expenses.map((e) => ({ amount: e.amount, date: e.date, category: e.category })),
    ...data.fuel.map((f) => ({ amount: f.totalCost, date: f.date, category: 'fuel' })),
  ];
  if (!costs.length) return <Screen><EmptyState icon="stats-chart-outline" title="No data yet" message="Statistics appear after you log fuel or expenses." /></Screen>;

  const today = todayKey();
  const total = costs.reduce((a, c) => a + c.amount, 0);
  const distance = distanceDriven(data.readings);
  const avg = averageConsumption(consumptionSegments(data.fuel));
  const byCat = totalsByCategory(costs);
  const slices = byCat.map((c) => ({ label: categoryMeta(c.category).label, value: c.total, color: categoryMeta(c.category).color }));
  const start = startOfMonth(today);
  const series = Array.from({ length: 6 }, (_, i) => {
    const m = addMonths(start, i - 5).slice(0, 7);
    return { label: MONTH_SHORT[Number(m.slice(5)) - 1]!, value: costs.filter((c) => c.date.startsWith(m)).reduce((a, c) => a + c.amount, 0) };
  });

  return (
    <Screen>
      <Row>
        <StatCard label="Total ownership cost" value={formatMoney(total, code, { compact: true })} icon="wallet-outline" />
        <StatCard label="Monthly average" value={formatMoney(monthlyAverage(costs, today), code)} icon="calendar-outline" />
      </Row>
      <Row>
        <StatCard label="Cost per km" value={distance ? formatMoney(Math.round(total / distance), code) : '—'} hint={distance ? `${distance.toLocaleString('en-US')} km` : 'Needs 2+ odometer readings'} icon="trending-up-outline" />
        <StatCard label="Avg consumption" value={avg !== null ? `${avg.toFixed(1)} L/100` : '—'} hint={avg === null ? 'Needs 2 full fill-ups' : undefined} icon="speedometer-outline" />
      </Row>
      <SectionHeader title="Expense breakdown" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <DonutChart slices={slices} size={140} centerValue={formatMoney(total, code, { compact: true })} centerLabel="total" accessibilityLabel={`Costs by category: ${slices.map((s) => `${s.label} ${formatMoney(s.value, code)}`).join(', ')}`} />
          <Legend items={slices.map((s) => ({ label: s.label, color: s.color, value: formatPercent(s.value / total) }))} />
        </View>
      </Card>
      <SectionHeader title="Last 6 months" />
      <Card>
        <BarChart data={series} showValues formatValue={(v) => formatMoney(v, code, { compact: true })} accessibilityLabel={`Monthly vehicle costs: ${series.map((s) => `${s.label} ${formatMoney(s.value, code)}`).join(', ')}`} />
      </Card>
      <AppText variant="caption" tone="muted">
        Cost per km divides all recorded costs by the distance between your lowest and highest odometer readings.
      </AppText>
    </Screen>
  );
}
