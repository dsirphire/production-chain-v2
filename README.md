# Production Chain V2 — Modular source

## What this version is
A compatibility-first refactor of the supplied Production Chain project, not a database migration or redesign. Original UI templates remain alongside their section logic in JavaScript, CSS is split by purpose (cascade order retained), and the original RPC contracts and custom mobile/PIN session authentication remain in place. Employees and Analytics have independent entry modules but intentionally share the Chain and Overview reporting engines. No live database calls were made during conversion.

## Existing Supabase — do not change
`config.js` is copied byte-for-byte from the provided ZIP, including the existing public/publishable key. Keep RLS and server-side authorization intact; never replace it with a service-role or secret key. All supplied SQL is in `original-reference/` for reference only. **Do not run these SQL files against the current production database.** The backup did not contain definitions for all the RPCs used by the current UI. Existing live RPCs are expected to be present; their definitions were not verified.

## Website deployment (same GitHub Pages root)
1. Keep the original ZIP and a known-working Git commit as your backup. Do not delete the existing production site before testing.
2. Extract this ZIP. Use a separate test repository/branch first. If deploying without changes to Supabase, this copy points to your live database: do not test import, scan, reset, deletion, or edits on real records. Use a separate staging Supabase project for write tests.
3. Upload `index.html`, `config.js`, `style.css`, `manifest.json`, `icon.svg`, `.nojekyll` and the entire `src/` directory at the repository root (not a nested folder). The old `app.js` is no longer used. Do not remove it until the new version is verified.
4. GitHub Pages Settings → Deploy from a branch → main → /(root). No Node installation is required for the direct static deployment. The scanner/barcode scripts use their original CDN URLs in this mode.
5. Verify login, roles, each navigation tab, scanner permissions, manual scan, batch import, print/export, sequence editing and reset permissions in staging. Then publish to production. Existing data is not migrated or copied by publishing the frontend.

## File map
| Section | Edit this file |
|---|---|
| Login/setup | src/modules/login/login.js |
| Scan, camera | src/modules/scan/scan.js |
| Scan batches, slips | src/modules/scan/batch.js |
| Dashboard | src/modules/dashboard/dashboard.js |
| Search | src/modules/search/search.js |
| Chain | src/modules/chain/chain.js |
| Journey and override controls | src/modules/chain/manage.js |
| Employees | src/modules/employees/employees.js (uses chain.js) |
| Overview | src/modules/overview/overview.js |
| Analytics | src/modules/analytics/analytics.js (uses overview.js) |
| Admin tabs | src/modules/admin/admin.js |
| Stages | src/modules/admin/stages.js |
| Users | src/modules/admin/users.js |
| Import | src/modules/admin/import.js |
| Batches | src/modules/admin/batches.js |
| Reset | src/modules/admin/reset.js |
| RPC transport | src/services/supabase.js |
| Configuration | config.js |
| Navigation | src/core/navigation.js |
| Routing | src/core/router.js |
| Session | src/core/session.js |
| Shared styles | src/styles/ (style.css defines their order) |

Each module registers its functions on a shared in-memory context in `src/main.js`; module order is intentional. Shared state and shared reporting functions mean changes to workflow rules may require more than one file. There is no framework rewrite, and no global app object is exported to window.

## Local development and future mobile app
Install Node.js 22+ and use a terminal from the extracted project root:

```sh
npm install
npm run test
npm run dev
npm run build
npm run preview
```

`npm run build` creates `dist/` for Capacitor or static hosting. It copies configuration/assets and replaces the two CDN script references with packaged scanner/barcode files. A network connection to Supabase is still required for operations. For Android, install Android Studio and the Android SDK compatible with Capacitor 7, then run:

```sh
npm run build
npm run android:add
npm run android:sync
npm run android:open
```

For iOS, use macOS with a compatible Xcode installation:

```sh
npm run build
npm run ios:add
npm run ios:sync
npm run ios:open
```

`android:add` and `ios:add` are one-time commands. After source changes run the sync command and build/sign a new app in Android Studio/Xcode. The app ID `com.sirphire.productionchain` is a proposed identifier; confirm before publishing. Both platforms can use the same Supabase project and RPCs, but native camera/permissions, printing, downloads, storage/origin, network access, signing and app store requirements must be tested. Native scanner plugins may be needed. Offline scan synchronization is not implemented. No APK/IPA or native project is included.

## Stage add / delete / optional skip — not yet implemented
The existing time-limit editor and sequence reorder are preserved. The supplied UI deliberately disables stage name and active edits and expects `admin_stage_sequence` on the server. The supplied SQL references stages by ID from employees, orders and scan history, and scan rules depend on active positions. Adding stages before Shipped, safely disabling/deleting stages without changing history, and per-order skip auditing need verified live RPC definitions, schema and business rules; a frontend-only bypass would not be safe. Do not change the database until these requirements have been reviewed. This is the next independent upgrade, starting in `src/modules/admin/stages.js` and the relevant server functions.

## Validation
- All modular JavaScript syntax checks passed.
- All 36 literal RPC names match the original JavaScript.
- Original config and the three SQL files are byte-identical.
- `node tests/smoke.mjs` passed: 23 module registrations, mocked login and stage markup, 8 route dispatches, member route restriction, RPC headers and action binding. This is a lightweight mock, not browser/end-to-end testing.
- Browser navigation was blocked in the execution environment; actual scanner, live database, rendering, imports, exports and production deployment remain unverified.
- npm registry DNS access was unavailable, so dependency installation, Vite production build and Capacitor native build were not tested. Package versions are specified in package.json; no lockfile could be generated.
- Missing SQL definitions in the supplied backup (not proof they are missing from the live project): admin_batch_label, admin_move, admin_remove_from_chain, admin_removed_list, admin_stage_sequence, chain_batch_progress, chain_batches, import_named_batch, set_priority.
