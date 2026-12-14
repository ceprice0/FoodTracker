# My Fitness Tracker

An iPhone-first, installable PWA for local nutrition and weight tracking. It runs as a static website; it does not need Capacitor, Xcode, a Mac, an account, or an app-store submission.

## What works

- Dark, responsive five-tab interface with standalone PWA metadata, safe-area layout and custom icons.
- Calorie/protein targets (2,800 kcal / 160 g by default), daily meal diary and precise per-100 g calculations.
- Open Food Facts search and barcode scanning using the phone camera (HTTPS or localhost required).
- Editable nutrition values, manually saved foods, favourites and reusable recipes, including the overnight-oats starter meal. Its ingredient weights are prefilled; enter package nutrition values before logging it so missing data is never guessed.
- Daily weight prompt, historical weigh-ins with explicit editing, charts and averages.
- Week-by-week calorie, protein, carbohydrate and fat summaries; empty days are excluded.
- Meal history, duplicate-resistant copying from a chosen prior date, JSON backup/restore and CSV export.
- IndexedDB persistence with migration from the earlier localStorage data, offline app-shell caching and cached Open Food Facts responses.

## Run locally on Windows

Install Node.js 22 LTS, open this folder in VS Code, then run in PowerShell:

```powershell
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Run checks with:

```powershell
npm test
npm run build
npm run preview
```

Camera and service-worker features need `localhost` or HTTPS. On an iPhone, the easiest test is to deploy the site and open its HTTPS URL in Safari.

## Free GitHub Pages deployment

The included `.github/workflows/deploy-pages.yml` builds and deploys the static `dist` folder on pushes to `main`.

1. Push the repository to GitHub.
2. In repository **Settings → Pages**, choose **GitHub Actions** as the build and deployment source.
3. Wait for the workflow to finish. The site URL is shown in the workflow deployment.
4. Open that HTTPS URL in Safari on the iPhone.

GitHub Pages is a free static host for public repositories; private-repository availability depends on the GitHub plan. No paid hosting service is configured by this project.

## Install on iPhone

1. Open the deployed HTTPS address in Safari.
2. Tap **Share** → **Add to Home Screen**.
3. Keep the name **Fitness** or edit it, then tap **Add**.
4. Launch from the home-screen icon. It opens in standalone mode without Safari's address bar.

The manifest, 192/512 px icons, Apple touch icon, service worker, offline navigation fallback and shell asset precache are generated and included in production builds. After a first successful load, the app shell and saved IndexedDB data remain available offline. Product searches and barcode lookups still need internet unless the product data was already saved/cached.

## Privacy and integration boundaries

- Food diary, custom foods, recipes, preferences and weigh-ins stay in this browser's IndexedDB. Clearing website data or removing browser storage can delete them; export backups regularly.
- Camera access is requested by the browser only when barcode scanning starts. Safari requires HTTPS.
- Apple Health/HealthKit is intentionally not exposed or simulated in this PWA. Native HealthKit can be added in a later native build.
- Hevy is not connected in the client. `server/hevy-proxy.ts` is a read-only GET-only starting proxy; it needs a separate HTTPS backend deployment and a server-side `HEVY_API_KEY`. Never put that key in this website or its build. Free-tier backend availability/limits vary by provider; no service has been provisioned and no ongoing charge is created here.
- Browser notifications do not reliably run scheduled reminders while the PWA is closed. The in-app weigh-in prompt remains available.

## Checks

`npm test` covers nutrition arithmetic and an IndexedDB save/reload round trip. `npm run build` type-checks and emits the installable PWA. Camera permission and the iPhone home-screen installation must still be confirmed on a physical iPhone over HTTPS.
