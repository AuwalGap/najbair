# Najbair — Real Android Test App (APK) Step by Step

This builds a **real installed Android app** (preview APK) with Expo EAS cloud.
No Google Play account needed. No money needed. The app talks to
`https://najbair.onrender.com` (already set in `eas.json`).

> Honest note: EAS free plan has a monthly build limit and your build waits in
> a queue behind paying users, so it can take a while (sometimes long). Check
> current free limits at https://expo.dev/pricing . One preview build is all
> we need now — do not rebuild many times for small things.

## Route A — Phone/browser only (recommended for Prince)

1. Go to https://expo.dev and tap **Sign Up**. Create a free account
   (use an email you control; keep the password private, never send it in chat).
2. Verify your email if Expo asks.
3. In the Expo dashboard, create/open a project named **najbair**.
4. Connect GitHub: dashboard → project → **GitHub** → connect your GitHub
   account and choose the private repo **AuwalGap/najbair**.
5. Important monorepo setting: set the project **root directory** to `app`
   (the Expo app lives in the `app/` folder of the repo).
6. Start a build: **Builds → Build from GitHub** (or "Create build"),
   platform **Android**, profile **preview**.
   - `preview` = internal distribution, `buildType: apk` (installable file).
   - First build: when EAS asks about Android keystore/credentials, choose
     **Generate new keystore** / let EAS manage credentials. Keep it in EAS;
     never download/share keystore files in chat.
7. Wait for the build to finish (queue + build). Expo emails you / shows it
   in the dashboard under **Builds**.
8. Open the finished build page on your Android phone → tap **Install** /
   download the **.apk** (or scan the QR code with your phone camera).
9. Install: open the downloaded APK. Android will ask to allow installing
   unknown apps for your browser/Files app → **Settings → Allow from this
   source** → back → **Install**. If Play Protect warns, tap
   **More details → Install anyway** (this is our own test build).
10. Open **Najbair** from your home screen. Navy/gold N icon = correct.

## Route B — Computer commands (alternative)

Needs Node.js on a computer and the repo cloned:

```bash
cd najbair/app
npm install
npx eas-cli login
npx eas-cli build:configure   # only if EAS asks to link the project
npx eas-cli build --platform android --profile preview
```

When it finishes, EAS prints a build page link + QR code. Open it on your
phone and install the APK as in steps 9–10 above.

## Test checklist on the real app

- [ ] Splash screen shows navy Najbair logo, then login screen
- [ ] Register a new account (first open may wait ~1 minute: free Render waking)
- [ ] Home loads real server prices (not "Offline sample prices")
- [ ] Open Hotels / Flights / Transfers, open one item
- [ ] Checkout shows locked price + expiry; quantity change re-quotes
- [ ] Book → **Pay test** → paid state shows
- [ ] My Trips shows the voucher
- [ ] Admin page shows the booking: https://najbair.onrender.com/admin
- [ ] Close app, reopen — note: login is memory-only for now, you sign in again
- [ ] Screenshot anything ugly/broken and send to Noor with your mark /100

## Later (not now)

- `production` profile builds an **.aab** for Google Play (autoIncrement on).
- Play Console account (US$25 one-time, management) only when uploading.
- iPhone build needs Apple Developer account (US$99/year, management).
- Before real customers: turn off `ALLOW_TEST_PAYMENTS`, real payment +
  suppliers, PostgreSQL on VPS, secure token storage in app.
