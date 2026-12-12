import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, Screen, SectionHeader, SelectField, ThemeModePicker } from '@/components/ui';
import { AboutSection } from '@/components/AboutSection';
import { APP_CONFIG } from '@/constants/app';
import { listVehicles } from '@/db/repositories';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { CURRENCIES } from '@/lib/money';
import { cancelAllNotifications } from '@/services/notifications';
import { loadSampleVehicle } from '@/services/sampleData';
import { deleteVehicleImage } from '@/services/vehicleImages';

export default function Settings() {
  const db = useSQLiteContext();
  const { code, setCode } = useCurrency();
  return (
    <Screen>
      <SectionHeader title="Preferences" />
      <Card>
        <View style={{ gap: 16 }}>
          <SelectField label="Currency" value={code} searchable onChange={setCode} options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}`, description: c.symbol }))} />
          <AppText variant="caption" tone="muted">
            Distances are in kilometres and fuel in litres. Changing currency only changes the symbol shown.
          </AppText>
          <ThemeModePicker />
        </View>
      </Card>
      <SectionHeader title="Data" />
      <Card>
        <View style={{ gap: 10 }}>
          <Button title="Add a sample car" variant="secondary" icon="sparkles-outline" onPress={async () => { await loadSampleVehicle(db, code); notify('Sample car added'); }} />
          <Button
            title="Delete all data"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (!(await confirmDestructive('Delete everything?', 'All vehicles, photos, fuel logs, expenses and maintenance will be removed.', 'Delete everything'))) return;
              for (const v of await listVehicles(db)) deleteVehicleImage(v.imageFile);
              await cancelAllNotifications();
              await db.execAsync('DELETE FROM service_records; DELETE FROM maintenance; DELETE FROM fuel_logs; DELETE FROM car_expenses; DELETE FROM vehicles;');
              notify('All data deleted');
            }}
          />
        </View>
      </Card>
      <AppText variant="caption" tone="subtle" align="center">
        {APP_CONFIG.name} works offline. Photos and records never leave this device.
      </AppText>
      <AboutSection />
    </Screen>
  );
}
