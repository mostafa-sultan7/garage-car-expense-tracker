import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppProviders, useStackOptions } from '@/components/AppProviders';
import { AppText, Button, LoadingView } from '@/components/ui';
import { APP_CONFIG } from '@/constants/app';
import { initDatabase } from '@/db/schema';
import { useOnboardingDone } from '@/hooks/useSettings';
import { configureNotifications } from '@/services/notifications';

configureNotifications();

function RootStack() {
  const options = useStackOptions();
  const [done, , ready] = useOnboardingDone();
  if (!ready) return <LoadingView />;
  return (
    <Stack screenOptions={options}>
      <Stack.Protected guard={!done}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={done}>
        <Stack.Screen name="index" options={{ title: 'Garage' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="vehicle/edit" options={{ presentation: 'modal', title: 'Vehicle' }} />
        <Stack.Screen name="vehicle/[id]" options={{ title: 'Vehicle' }} />
        <Stack.Screen name="vehicle/fuel" options={{ title: 'Fuel log' }} />
        <Stack.Screen name="vehicle/history" options={{ title: 'Maintenance history' }} />
        <Stack.Screen name="vehicle/reminders" options={{ title: 'Maintenance reminders' }} />
        <Stack.Screen name="vehicle/stats" options={{ title: 'Statistics' }} />
        <Stack.Screen name="expense/edit" options={{ presentation: 'modal', title: 'Expense' }} />
        <Stack.Screen name="fuel/edit" options={{ presentation: 'modal', title: 'Fill-up' }} />
        <Stack.Screen name="maintenance/edit" options={{ presentation: 'modal', title: 'Maintenance item' }} />
        <Stack.Screen name="maintenance/log" options={{ presentation: 'modal', title: 'Log service' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [dbError, setDbError] = React.useState<Error | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  return (
    <AppProviders>
      {dbError ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          <AppText variant="heading">Could not open your data</AppText>
          <AppText tone="muted" align="center">
            {dbError.message}
          </AppText>
          <Button title="Try again" onPress={() => { setDbError(null); setAttempt((a) => a + 1); }} />
        </View>
      ) : (
        <SQLiteProvider key={attempt} databaseName={APP_CONFIG.databaseName} onInit={initDatabase} onError={setDbError}>
          <RootStack />
        </SQLiteProvider>
      )}
    </AppProviders>
  );
}
