# Garage

Garage tracks what it actually costs to own a car: fuel, oil changes, tires, insurance, repairs. It also calculates real fuel consumption and reminds you when maintenance is due. Works with more than one car.

<p align="center">
  <img src="docs/screenshots/1-garage.png" width="200" alt="Garage" />
  <img src="docs/screenshots/2-vehicle.png" width="200" alt="Vehicle" />
  <img src="docs/screenshots/3-fuel-log.png" width="200" alt="Fuel log" />
  <img src="docs/screenshots/4-reminders.png" width="200" alt="Reminders" />
</p>

## Features

- Multiple vehicles with photo, plate and odometer
- Expenses by category with date, odometer and notes
- Fuel log with L/100 km and cost per km
- Maintenance reminders by km, by months, or both
- "Log service" resets the reminder and can save the cost as an expense
- Stats: total cost, monthly average and a category breakdown

It works fully offline. No account, no ads, no analytics, and nothing gets uploaded anywhere.

## Running it

You need Node 20+.

```bash
npm install
npx expo start
```

Then press `a` to open it on an Android emulator, or scan the QR code with Expo Go.

To run the tests:

```bash
npm test
npm run typecheck
```

For a release build: `npx expo prebuild` and then `npx expo run:android --variant release`, or use EAS Build.

## Built with

Expo + React Native, TypeScript, Expo Router, SQLite (expo-sqlite), local notifications (expo-notifications).

```
src/
  app/         screens (Expo Router)
  components/  UI components
  db/          SQLite schema and queries
  features/    business logic + tests
  lib/         helpers (money, dates, ...)
  data/        static JSON content
```

## A few notes

- Consumption is calculated full tank to full tank. Partial fill-ups are added to the next full segment, otherwise the numbers jump around.
- The odometer value is checked against previous entries so readings entered out of order get caught.

## Privacy

Privacy policy: https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.garage/
