# D-TECH Rewards

This project includes a responsive web frontend, a shared design system and a native Android app.

## Web frontend

The pages are plain HTML/CSS/JS — no build step. Open `index.html` or serve the directory with any static server.

| Page | Purpose |
| --- | --- |
| `index.html` | Sign in / create account |
| `dashboard.html` | Balance, progress, earnings overview and point sync |
| `berserker.html` | Earn page (ad-watch tracking; keep this filename — the app detects it) |
| `withdraw.html` | Cash-out methods, tiers, details and history |
| `profile.html` | Account details, balance and reward history |
| `admin.html` | Admin console for users and withdrawal requests |
| `help.html`, `terms.html`, `privacy.html` | Help centre and legal pages |

### Design system & shared runtime

- `assets/css/base.css` — design tokens, typography, forms, cards, badges, modals, toasts, skeletons.
- `assets/css/app.css` — app shell, page layouts, auth screen, admin console, responsive rules.
- `assets/js/core.js` — one shared runtime: session/API handling, icon sprite, shell rendering, dialogs, toasts, notices, network detection and point syncing.

To add a page, load both stylesheets plus `assets/js/core.js`, put page content in `<main id="page-content">`, then call `DT.ready.then(...)` → `DT.requireAuth()` → `DT.mountShell(activePage, { title, subtitle })` → `DT.paintIcons()`.

## Android App
The Android app is located in the `android_app` directory. It uses Kotlin and XML layouts to provide a native equivalent to the web frontend UI and logic, communicating with the exact same Cloudflare Worker backend.

To build the APK:
1. Ensure you have the Android SDK setup.
2. In the root directory, run: `gradle assembleDebug`
3. The resulting APK will be at `android_app/build/outputs/apk/debug/android_app-debug.apk`
