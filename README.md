# Kaasu – Money Tracker

Split your salary, get a safe daily spending limit, track monthly bills and savings goals.
Private by design: everything stays on the user's device. No account, no server, no tracking, no network calls.

## Features (v1.1)
- **Malayalam and English** (switch in Settings, or with the button on the welcome screen). The phone's language is used the first time.
- **Recurring income:** salary and other monthly income, each with a day of month, a "Received" tick per month, and a reminder 3 days before. One-time extra income (bonus etc.) too.
- **Reports:** month-by-month income vs spending chart (last 6 months), where-the-money-went breakdown by category, and the month's spends.
- Daily "safe to spend" limit (based on all income, bills and your save %), spend add/edit/delete
- Monthly bills with due-date alerts and a per-month "Paid" status
- Multiple savings goals, one-tap payday split
- Custom categories, dark/light theme, PIN lock (PBKDF2), JSON backup export/import
- Works offline, installable, in-app update prompt
- Data from v1.0 is upgraded automatically (the old salary becomes a recurring income).

## Adding or changing translations
All Malayalam text is in `i18n.js`. The key is the English text, the value is the Malayalam. Missing keys simply show English.

## 1. Put it on GitHub (free hosting)
1. Create a new **public** repository (for example `kaasu`).
2. Upload **everything inside this folder** (index.html, app.js, i18n.js, sw.js, style.css, manifest.webmanifest, icons/, ...) to the repo root.
3. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
4. After a minute your app is live at `https://YOUR-USERNAME.github.io/kaasu/`.

## 2. Install on a phone
Open the link in Chrome (Android) or Safari (iPhone) → **Add to Home screen / Install app**.

## 3. Make an Android APK
**Easiest:** go to https://www.pwabuilder.com, paste your GitHub Pages link, choose **Android**, download the package.
**Or Capacitor** (needs Node + Android Studio):
```
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init Kaasu com.yourname.kaasu --web-dir .
npx cap add android && npx cap sync && npx cap open android
```
A Play Store listing needs your own privacy policy link (see PRIVACY.md) and a signing key. Keep that key safe.

## 4. Releasing updates
1. Edit the files, then change `V` in `sw.js` (e.g. `kaasu-v1.1.1`) and `APP_VERSION` in `app.js`.
2. Commit to GitHub. Users see "Update ready. Tap to reload."
Any new file you add must also be listed in `FILES` in `sw.js` (`i18n.js` already is).

## Security notes
- Strict Content-Security-Policy: only this app's own scripts and styles run, nothing loads from outside.
- All user text is written with `textContent` (no `innerHTML`), so typed data cannot inject code.
- All stored and imported data is validated and size-limited. Bad backups are rejected.
- PIN: PBKDF2-SHA-256 hashed with a random salt, 5 wrong tries = 30 s wait, auto-lock after 60 s in background.
- **Limits, honestly:** data is stored in the browser's local storage, not encrypted. The PIN stops casual access, not a determined attacker with the device. If you use another host, add the headers `X-Content-Type-Options: nosniff` and `frame-ancestors 'none'` (GitHub Pages can't set headers). Clearing browser data erases the app data, so export backups.
- This is a tracking tool, not financial advice.
