# Deploy runbook

Nothing here is run by CI. Each step touches production: do them in order.

## 0. Backup
`gcloud firestore export gs://<bucket>/backup-$(date +%F)` or the console export.

## 1. Admin allowlist (already live)
`admins/<owner uid> {role: 'owner'}` must exist. The web admin checks the same doc.

## 2. Migrate public lookups (before the rules deploy)
Old lookups (`RB-MMDD-NNN`, name-searchable) stop working under the new rules.
```
GOOGLE_APPLICATION_CREDENTIALS=~/ricebowl-key.json FIREBASE_PROJECT_ID=ricebowltracker node scripts/migrate-lookups.mjs          # dry run
GOOGLE_APPLICATION_CREDENTIALS=~/ricebowl-key.json FIREBASE_PROJECT_ID=ricebowltracker node scripts/migrate-lookups.mjs --apply  # asks you to type the project id
```
Keep the key outside the repo and delete it afterwards.

## 3. Indexes, then rules
```
npx firebase deploy --only firestore:indexes --project ricebowltracker
# wait until indexes show "Enabled" in the console
npx firebase deploy --only firestore:rules --project ricebowltracker
```
Indexes matter: the Owed and Reports totals use `sum(totalAmount)`, and production refuses an
aggregation whose summed field is not in the index. The emulator does not check this, so tests stay
green without it. After deploying, open Today and Reports and confirm the figures load.

Tell the DonburiX app owner first: the rules carry their contract.

## 4. Hosting
`npm run build && npx firebase deploy --only hosting --project ricebowltracker`

## 5. Recommended (free on Spark)
- Firebase Auth: turn off email/password self sign-up (Settings → User actions), or keep it: rules no longer trust sign-in alone.
- App Check: register web (reCAPTCHA Enterprise, set `VITE_RECAPTCHA_ENTERPRISE_KEY`) and Flutter (Play Integrity / App Attest). Enforce for Firestore only after both send tokens.
- Budget alert in Google Cloud billing if the project ever moves to Blaze.

## Rollback
Rules: redeploy the previous `firestore.rules` from git. Hosting: `firebase hosting:rollback`.
