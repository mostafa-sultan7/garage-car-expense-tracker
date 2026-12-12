import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { View } from 'react-native';

import { AppText, Card, Divider, EmptyState, Fab, IconButton, IconCircle, ListRow, LoadingView, Screen, SegmentedControl } from '@/components/ui';
import { categoryMeta } from '@/constants/categories';
import { deleteService, listExpenses, listServices } from '@/db/repositories';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';

type Tab = 'services' | 'expenses';

export default function History() {
  const db = useSQLiteContext();
  const { code } = useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('services');
  const { data, loading, reload } = useFocusData(async () => ({ services: await listServices(db, id), expenses: await listExpenses(db, id) }), [db, id]);
  if (loading || !data) return <LoadingView />;

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <SegmentedControl value={tab} onChange={setTab} options={[{ value: 'services', label: `Services (${data.services.length})` }, { value: 'expenses', label: `Expenses (${data.expenses.length})` }]} />
        {tab === 'services' ? (
          data.services.length === 0 ? (
            <EmptyState icon="build-outline" title="No services logged" message="Log oil changes, inspections and repairs to build a complete history." actionLabel="Log service" onAction={() => router.push({ pathname: '/maintenance/log', params: { vehicleId: id } })} />
          ) : (
            <Card>
              {data.services.map((s, i) => (
                <View key={s.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={s.title}
                    subtitle={[formatDate(s.date), s.odometer !== null ? `${s.odometer.toLocaleString('en-US')} km` : null, s.notes].filter(Boolean).join(' · ')}
                    icon="build"
                    right={
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {s.cost ? <AppText variant="subheading">{formatMoney(s.cost, code)}</AppText> : null}
                        <IconButton
                          icon="trash-outline"
                          size={18}
                          accessibilityLabel={`Delete ${s.title}`}
                          onPress={async () => {
                            if (await confirmDestructive('Delete service record?', s.cost ? 'Its linked expense will also be removed.' : 'This cannot be undone.')) {
                              await deleteService(db, s.id);
                              await reload();
                            }
                          }}
                        />
                      </View>
                    }
                  />
                </View>
              ))}
            </Card>
          )
        ) : data.expenses.length === 0 ? (
          <EmptyState icon="receipt-outline" title="No expenses" message="Insurance, parking, repairs and other costs appear here. Fuel is in the fuel log." actionLabel="Add expense" onAction={() => router.push({ pathname: '/expense/edit', params: { vehicleId: id } })} />
        ) : (
          <Card>
            {data.expenses.map((e, i) => {
              const c = categoryMeta(e.category);
              return (
                <View key={e.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={c.label}
                    subtitle={[formatDate(e.date), e.odometer !== null ? `${e.odometer.toLocaleString('en-US')} km` : null, e.notes].filter(Boolean).join(' · ')}
                    leading={<IconCircle icon={c.icon} color={c.color} size={36} />}
                    rightText={formatMoney(e.amount, code)}
                    onPress={() => router.push({ pathname: '/expense/edit', params: { vehicleId: id, id: e.id } })}
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Screen>
      <Fab
        accessibilityLabel={tab === 'services' ? 'Log service' : 'Add expense'}
        onPress={() => router.push(tab === 'services' ? { pathname: '/maintenance/log', params: { vehicleId: id } } : { pathname: '/expense/edit', params: { vehicleId: id } })}
      />
    </View>
  );
}
