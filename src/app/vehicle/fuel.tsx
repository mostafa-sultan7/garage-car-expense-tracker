import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Badge, Card, Divider, EmptyState, Fab, ListRow, LoadingView, Row, Screen, StatCard } from '@/components/ui';
import { listFuel } from '@/db/repositories';
import { averageConsumption, consumptionSegments, formatLiters, pricePerLiter } from '@/features/car';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';

export default function FuelLog() {
  const db = useSQLiteContext();
  const { code } = useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useFocusData(() => listFuel(db, id), [db, id]);
  if (loading || !data) return <LoadingView />;

  const segments = consumptionSegments(data);
  const bySegmentEnd = new Map(segments.map((s) => [s.endId, s]));
  const avg = averageConsumption(segments);
  const totalMl = data.reduce((a, f) => a + f.milliliters, 0);
  const totalCost = data.reduce((a, f) => a + f.totalCost, 0);
  const segDistance = segments.reduce((a, s) => a + s.distance, 0);
  const segCost = segments.reduce((a, s) => a + s.cost, 0);

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <Row>
          <StatCard label="Average" value={avg !== null ? `${avg.toFixed(2)} L/100km` : '—'} icon="speedometer-outline" />
          <StatCard label="Fuel cost / km" value={segDistance ? formatMoney(Math.round(segCost / segDistance), code) : '—'} icon="cash-outline" />
        </Row>
        <Row>
          <StatCard label="Total fuel" value={formatLiters(totalMl)} icon="water-outline" />
          <StatCard label="Total spent" value={formatMoney(totalCost, code, { compact: true })} icon="wallet-outline" />
        </Row>
        <Card tone="alt">
          <AppText variant="caption" tone="muted">
            Consumption is measured from one full tank to the next: the fuel you add (including partial top-ups) is divided by the distance driven. The first full fill-up only sets the starting point, and fill-ups before it aren’t counted. Forgetting to log a fill-up will make the next figure look too high.
          </AppText>
        </Card>
        {data.length === 0 ? (
          <EmptyState icon="speedometer-outline" title="No fill-ups yet" message="Log every fill-up with the odometer reading. Fill the tank completely when you can for accurate figures." actionLabel="Add fill-up" onAction={() => router.push({ pathname: '/fuel/edit', params: { vehicleId: id } })} />
        ) : (
          <Card>
            {data.map((f, i) => {
              const seg = bySegmentEnd.get(f.id);
              return (
                <View key={f.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={`${formatLiters(f.milliliters)} · ${formatMoney(f.totalCost, code)}`}
                    subtitle={`${formatDate(f.date)} · ${f.odometer.toLocaleString('en-US')} km · ${formatMoney(pricePerLiter(f.totalCost, f.milliliters), code)}/L`}
                    icon="speedometer"
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        {seg ? <AppText variant="label">{seg.lPer100.toFixed(1)} L/100</AppText> : null}
                        {!f.isFullTank ? <Badge label="Partial" tone="warning" /> : !seg ? <Badge label="Start" tone="muted" /> : null}
                      </View>
                    }
                    onPress={() => router.push({ pathname: '/fuel/edit', params: { vehicleId: id, id: f.id } })}
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Screen>
      <Fab accessibilityLabel="Add fill-up" onPress={() => router.push({ pathname: '/fuel/edit', params: { vehicleId: id } })} />
    </View>
  );
}
