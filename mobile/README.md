# FitTrack Android APK (Expo / EAS Build)

Ready-to-build Expo (SDK 58) Android app wrapping the full FitTrack web experience with dark obsidian theme, neon-green FitTrack launcher icons, splash screen, Android hardware back button support, pull-to-refresh, and in-app server URL configuration.

## Build the Installable `.apk`

Run these commands inside `mobile/`:

```powershell
npx eas-cli login
npx eas-cli init
npx eas-cli build -p android --profile preview
```

Expo builds your Android `.apk` in the cloud and prints a **direct download link + QR code** you can install on any Android phone (no Android Studio needed).

## Pre-configure Your Live Server URL (Optional)

Before building, set `expo.extra.defaultAppUrl` in `app.json` to your deployed HTTPS FitTrack URL (e.g., from Railway or Render). If left empty, the app prompts you once on first launch and saves the URL on-device.
