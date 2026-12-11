# Changelog

Changes to this repo and to the live Firebase project `ricebowltracker`.
Newest first. Every rules deploy is listed with how it was verified.

## 2026-12-11 — Admin allowlist (security fix, deployed)

**Problem found.** `isAdmin()` was `request.auth != null`. Email/password
sign-up is open to the public in Firebase Auth, so anyone could create an
account with the public web API key and read, edit or delete every order,
counter and lookup. The project also had 4 old anonymous accounts.

**Changes**

- `firestore.rules`: admin = signed in **and** listed in `admins/{uid}`.
  `admins` cannot be written from any client; a user can read only their own
  entry.
- `firestore.rules`: the public name search rule checked
  `request.query.filters`, which does not exist in the rules language, so it
  always denied and the name search on the payment status page never worked.
  It now allows list queries with `limit <= 5`.
- `tests/firestore.rules.test.mjs`: 7 emulator tests (`npm run test:rules`).
- Firestore data: added `admins/O89fAHXu0VMLY3jsm26kdSaU1G42` (`role: owner`),
  the only email account that signs in to the tracker.

**Before deploy:** full read-only backup of Firestore (495 orders, 151
lookups, 22 counters, 3 menu items) and of Auth users, kept outside the repo
in `C:\ricebowltracker-backups\`.

**Verified on production after deploy**

| Check | Result |
| --- | --- |
| New stranger account lists `orders` | 403 |
| New stranger account reads `orderCounters` | 403 |
| Signed-out visitor lists `orders` | 403 |
| Signed-out visitor reads `menu` | 200 |
| Probe account | deleted |

**To add another admin:** create the account in Firebase Console →
Authentication, then add a document `admins/<uid>` with `role: "staff"` in
Firestore. Removing the document removes admin access immediately.
