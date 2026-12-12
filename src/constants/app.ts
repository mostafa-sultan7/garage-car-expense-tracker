/** Per-app identity. Every storage key and the database name derive from this. */
export const APP_CONFIG = {
  name: 'Garage',
  storagePrefix: 'car-expense-tracker',
  databaseName: 'car-expense-tracker.db',
  accent: {
    light: '#0369A1',
    lightSoft: '#E0F2FE',
    dark: '#7DD3FC',
    darkSoft: '#0F2A3D',
  },
} as const;
