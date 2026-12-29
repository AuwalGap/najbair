# Najbair app + website scaffold

TEST MODE scaffold for Android, iPhone and web. Sample prices only.
No real payment, supplier booking, store binary or deployment is included.

## What is here
- `App.js`, `src/screens.js` — splash, login/create account/guest, Home,
  Hotels, Flights, Transfers list/detail, one-service Naira checkout,
  My Trips, Profile and Support. Navy `#001b48`, gold `#c8a24a`.
- `src/api.js` — reads public `EXPO_PUBLIC_API_URL`; without it, uses
  clearly labelled mock/test data. Supplier secrets must never be in the app.
- `src/mock.js` — sample hotels, flights and transfers.
- `web/index.html` — simple static website sharing Najbair branding.
  Open it in a browser, or serve the `web/` folder with any static host later.
- `app.json`, `eas.json` — Expo/EAS configuration. Bundle/package ID is
  `com.najbair.app`; management should confirm this before store submission.

## Run online / on a phone (small laptop friendly)
Use a cloud workspace or a normal computer only as a terminal; builds run
on Expo EAS cloud, not on Prince's laptop.

```bash
npm install
npx expo install --fix
EXPO_PUBLIC_API_URL=https://your-backend.example.com npx expo start
```

Scan the QR code with Expo Go for a quick test, or press `w` for web.
Leave `EXPO_PUBLIC_API_URL` unset to stay in mock TEST MODE.

Expected backend endpoints when ready:
- `GET /catalog` returning `{ hotels: [], flights: [], transfers: [] }`
- `POST /bookings` accepting one service, traveller, payment method and
  `amountNGN`, returning at least `{ reference, status }`
Payment confirmation must happen on the backend before supplier booking.

## Cloud builds with EAS (Android + iPhone)
Management owns store accounts and approvals. Do not buy accounts or submit
until management says so.

1. Create/sign in to an Expo account for the project owner.
2. Install CLI anywhere: `npm install -g eas-cli`
3. In this folder: `eas login`, then `eas init` (links the Expo project).
4. Set public API URL for builds, e.g. in EAS environment variables:
   `EXPO_PUBLIC_API_URL=https://api.your-domain.example`
5. Internal test builds:
   - Android APK: `eas build --platform android --profile preview`
   - iPhone internal: `eas build --platform ios --profile preview`
     (Apple signing is handled in the cloud; an Apple Developer account is
     needed for real-device/TestFlight distribution.)
6. Store builds after management approval:
   - `eas build --platform android --profile production`
   - `eas build --platform ios --profile production`
7. Submit only after store listings, privacy policy, screenshots, support
   details and review information are ready:
   - `eas submit --platform android --profile production`
   - `eas submit --platform ios --profile production`

## Store accounts (later, by management)
- Google Play Console: US$25 one-time developer registration.
- Apple Developer Program: US$99 per year.
Prices can change and taxes may apply; management should confirm at signup.
Organisation accounts may require company verification/D-U-N-S details.
Travel bookings are real-world services, so customer payment should use the
approved payment provider, not Apple/Google in-app purchase.

## Website options
- Fastest: publish `web/index.html` as a static site later.
- App web version: `npm run export:web`, then publish the generated `dist/`.
- Later, if SEO/marketing pages grow, rebuild the public website in Next.js
  while keeping this Expo app for Android/iPhone; both call the same backend.

## Before real launch
Connect approved backend/payment/suppliers, replace sample prices, add real
auth, privacy/terms, refund/cancellation rules, app icons/splash assets,
accessibility checks, and test on real Android and iPhone devices.
