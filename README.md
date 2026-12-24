# RiceBowl Daily Kitchen

Storefront + order tracker for a Jakarta home kitchen. React 19, Vite, TypeScript,
Astryx components with the "enamel" theme (src/theme/enamel.ts), matching the storefront, Firebase (Auth + Firestore, Spark plan).
Shares its Firestore with the DonburiX Flutter app: see `docs/data-model.md`.

## Develop
```
cp .env.example .env   # fill Firebase web config
npm install
npm run dev            # uses the project in .env: the LIVE shop data
npm run emulators      # safe: local emulators, sample orders, prints a login (needs Java 21)
```

## Verify
```
npm run lint && npm run typecheck
npm test               # unit
npm run coverage       # unit + 80% threshold
npm run test:rules     # Firestore emulator: rules + integration (needs Java 21)
npm run build
```

## Layout
- `src/shared` domain rules (ids, pricing, statuses, CSV, time). Pure, tested.
- `src/lib` Firestore operations and formatting. Integration-tested on the emulator.
- `src/hooks` React data hooks. `src/pages/public`, `src/pages/admin` screens.
- `scripts/` Admin SDK ops (seed, migration). `docs/` data model and deploy runbook.
