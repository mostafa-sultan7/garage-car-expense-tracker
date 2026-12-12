<div align="center">

<img src="docs/icon.png" alt="Garage icon" width="120" height="120" />

# 🚗 Garage

**Log fuel, expenses and maintenance for your cars, with service reminders.**

![Expo](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-on--device-003B57?logo=sqlite&logoColor=white) ![Offline](https://img.shields.io/badge/100%25-offline-2ea44f) ![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-lightgrey)

</div>

---

Garage keeps every cost of owning a car in one place. Log fill-ups, expenses and services for one or more vehicles and see your real fuel consumption, your cost per kilometre and which maintenance is coming up next. It works without an account and without an internet connection.

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/1-garage.png" alt="Garage" width="220"/><br/><sub><b>Garage</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/2-vehicle.png" alt="Vehicle" width="220"/><br/><sub><b>Vehicle</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/3-fuel-log.png" alt="Fuel Log" width="220"/><br/><sub><b>Fuel Log</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/4-reminders.png" alt="Reminders" width="220"/><br/><sub><b>Reminders</b></sub></td>
  </tr>
</table>

## ✨ Highlights

- Garage dashboard with every vehicle, its photo, odometer and total ownership cost, plus a "Maintenance due" panel across all vehicles
- Add vehicles with make, model, year, engine size, license plate, odometer and a photo from the gallery or camera
- Vehicle details with total cost, average consumption, cost per km, quick actions and recent activity
- Record expenses: fuel, oil change, tires, repairs, insurance, registration, parking and more, with date, odometer and notes
- Fuel log with litres, cost, price per litre and full or partial tank, with consumption per segment, average L/100 km and fuel cost per km
- Accurate full-tank-to-full-tank consumption, with partial top-ups added to the next full segment
- Odometer checks that catch readings entered out of order
- Maintenance reminders by kilometres, months or both, with OK, due soon and overdue status

## 🔒 Privacy first

- **No account, no sign-up.** Open the app and start.
- **No internet required.** Everything is stored and computed on the device.
- **No ads, no trackers, no analytics.**
- Privacy policy: <https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.garage/>

## Screens

1. **Garage dashboard:** every vehicle with photo, odometer and total ownership cost, plus a "Maintenance due" panel across all vehicles.
2. **Add / edit vehicle:** make, model, year, engine size, license plate, odometer and a photo from the library or camera.
3. **Vehicle details:** total cost, average consumption, cost per km, quick actions (expense, fill-up, service), upcoming maintenance and recent activity.
4. **Add expense:** fuel, oil change, tires, repairs, insurance, registration, parking, other (choosing Fuel opens the fill-up form), with amount, date, optional odometer and notes.
5. **Fuel log:** fill-ups with litres, cost, price per litre, partial or full tank, consumption per segment, average L/100 km, fuel cost per km and totals.
6. **Maintenance history:** logged services (deleting one also removes its linked expense) and all non-fuel expenses.
7. **Maintenance reminders:** items with km and/or month intervals, due status (OK, due soon, overdue), a progress bar, and "Log service", which resets the interval and can record the cost as an expense.
8. **Statistics:** total ownership cost, monthly average, cost per km, average consumption, category breakdown donut and a six-month chart.

## How things are calculated

- **Fuel consumption** uses the full-tank-to-full-tank method. Consumption is only measured between two full fill-ups; partial top-ups in between are added to the next full segment. Fill-ups before the first full tank are not used. The app explains this limitation on the Fuel log screen and flags partial and starting fill-ups.
- **Odometer consistency:** a reading can't be lower than an earlier-dated reading or higher than a later-dated one, across fuel logs, expenses and services. The vehicle's odometer only moves forward automatically.
- **Maintenance due** = whichever comes first: last service + interval km, or last service date + interval months. "Due soon" means within 30 days or 1,000 km.
- **Cost per km** = all recorded costs ÷ (highest − lowest odometer reading).
- Litres are stored as integer millilitres and money as integer minor units.

## Data model (SQLite)

| Table | Columns |
| --- | --- |
| `vehicles` | id, make, model, year, engine_size, license_plate, current_odometer, image_file, created_at |
| `car_expenses` | id, vehicle_id, category, amount, date, odometer, notes, service_id, created_at |
| `fuel_logs` | id, vehicle_id, date, odometer, milliliters, total_cost, is_full_tank, notes, created_at |
| `maintenance` | id, vehicle_id, title, last_service_date, last_service_odometer, interval_km, interval_months, reminder_enabled, notification_ids, notes |
| `service_records` | id, maintenance_id, vehicle_id, title, date, odometer, cost, notes, created_at |

**Photos** are copied into the app's document directory (`vehicle-images/`). The temporary picker URI is never stored. A missing or unreadable file falls back to a placeholder, and photos are deleted along with their vehicle.

## Additional dependency

| Package | Why |
| --- | --- |
| `expo-image-picker` | Choosing or taking a vehicle photo |

## Tests

`src/features/__tests__/car.test.ts` covers full-to-full consumption (baseline skip, partial accumulation, unsorted input, missing data), distance-weighted averages, litre parsing and unit price, odometer consistency rules (including editing), distance driven, maintenance status by date or km (ok, soon, overdue, unknown), category totals and monthly averages.

## Native permissions

| Permission | When |
| --- | --- |
| Photo library | When you tap **Choose photo** (iOS uses the system picker; some Android versions ask) |
| Camera | Only when you tap **Take photo**. If denied, the app explains how to enable it or choose from the library instead |
| Notifications | The first time you save a maintenance item with reminders on. If denied, due items still appear in the app |

Reminders are local notifications at 09:00, a week before and on the due date for date-based intervals.

## Getting started

Requirements: Node.js 20+ and npm. For a phone, install **Expo Go** or build a development client (see below).

```bash
npm install
npm start            # starts the Expo dev server; press a (Android) or i (iOS)
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm start` | Start the Metro dev server |
| `npm run android` / `npm run ios` | Start and open on a device or emulator |
| `npm run typecheck` | `tsc --noEmit` with strict mode |
| `npm test` | Run the Jest unit tests |

### Production builds

The project uses Continuous Native Generation (no committed `ios/` or `android/` folders).

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
# or build locally (requires Android Studio / Xcode):
npx expo run:android --variant release
npx expo run:ios --configuration Release
```

Run `npx eas-cli@latest build:configure` once to create `eas.json`. The bundle identifiers in `app.json` (`com.offline.*`) are placeholders, so change them to your own before publishing.

## Offline guarantee

- No backend, no accounts, no analytics, no network requests anywhere in the code.
- All data lives on the device (SQLite and/or AsyncStorage). Static content ships as JSON in `src/data/`.
- Exports go through the operating system's share sheet; the app itself never uploads anything.
- The test for this: put the device in airplane mode and use the app normally.

## Architecture

```
src/
  app/            Expo Router screens (file-based routes). Only UI + wiring.
  components/
    ui/           Design-system kit: Text, Card, Button, fields, pickers, charts, onboarding…
    AppProviders  Safe area, theme, navigation theme, status bar
  hooks/          React hooks (data loading on focus, persisted preferences, settings)
  services/       Side-effects: notifications, sharing/export, domain services
  db/             SQLite schema, versioned migrations (PRAGMA user_version) and repositories
  features/       Pure business logic (no React, no I/O) + unit tests
  lib/            Pure utilities: money (integer minor units), dates (timezone-safe day keys), CSV, ids, validation
  types/          Domain models
  constants/      App identity, icon sets and other constants
  data/           Static JSON content
  theme/          Design tokens (colors for light/dark, spacing, radius, typography) and ThemeProvider
```

Principles:

- **Business logic is pure and tested.** Screens call repositories/services; calculations live in `src/features` and `src/lib`.
- **Money is stored as integers** in minor units (cents) and formatted only for display.
- **Dates are local calendar days** (`YYYY-MM-DD`). Day arithmetic happens in UTC on those keys, so daylight-saving changes and time zones never shift a day.
- **Light and dark mode** follow the system by default and can be overridden in Settings.
- **Accessibility:** every interactive element has a role and label; touch targets are at least 44pt; charts carry text descriptions.

## Shared dependencies

| Package | Why |
| --- | --- |
| `expo`, `react`, `react-native` | Runtime |
| `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler` | Navigation |
| `expo-sqlite` | Structured local database |
| `@react-native-async-storage/async-storage` | Small preferences (theme, currency, onboarding flag) |
| `expo-notifications` | Local (on-device) scheduled notifications. No push service is used |
| `expo-file-system`, `expo-sharing` | Writing export files and opening the share sheet |
| `react-native-svg` | Charts and rings |
| `@expo/vector-icons` | Icons |
| `expo-haptics` | Subtle tap feedback |
| `expo-clipboard` | Copy to clipboard |
| `expo-status-bar`, `expo-constants`, `expo-linking`, `expo-font`, `expo-splash-screen` | Standard Expo app plumbing |
| `jest`, `babel-jest`, `@types/jest` (dev) | Unit tests |

Packages an app doesn't use have been removed from its `package.json`.

## Verification performed

- `npm run typecheck`: passes with `strict` and `noUncheckedIndexedAccess`
- `npm test`: all suites pass
- `npx expo export --platform android`: bundles successfully with networking disabled (`EXPO_OFFLINE=1`)
- Screens were rendered and exercised in a headless browser (light and dark) to check for runtime errors.

---

<div align="center">

**Garage** v1.0.0 · `com.mostafasultan.garage` · Built with Expo + React Native + TypeScript

Made by [Mostafa Sultan](https://github.com/mostafa-sultan7)

</div>
