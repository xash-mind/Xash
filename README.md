# Daily Fuel

A personal, mobile-first nutrition tracker packaged for Android with Capacitor.

## Product
- Maintain a personal food and supplement library with per-serving nutrition.
- Tap a food to log one serving; adjust the total quantity when needed.
- Track calories, protein, carbohydrates, fat, fibre, and custom nutrients.
- Save completed days into a persistent history and review weekly protein trends.
- Store data locally on the device/browser. No account or backend required.

## Development
```sh
npm install
npm run dev
```

## Android APK
The GitHub Actions workflow at `.github/workflows/android-apk.yml` builds an installable debug APK on pushes to `feature/protein-tracker`. Download the `daily-fuel-android-apk` artifact from the successful workflow run.

## Data
Food library, daily entries, custom nutrient definitions, and the protein target are stored in browser local storage on the device. Export/sync is not part of this first version.
