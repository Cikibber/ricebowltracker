# Firestore data model

Shared contract between the tracker web app (this repo) and the DonburiX
Flutter app. Source of truth for values: `src/shared/constants.ts`.
Enforced by `firestore.rules`; tests in `tests/rules/` and `tests/donburix.rules.test.mjs`.

## Status values (exact strings)

| Field | Values |
|---|---|
| `orderStatus` | `Pending`, `Cooking`, `Ready`, `Delivered`, `Cancelled` |
| `paymentStatus` | `Unpaid`, `Paid` |
| `source` | `tracker` (admin-entered), `donburix` (customer app). Legacy tracker docs have no `source`. |

`Delivered` and `Cancelled` are finished. An admin can step back once for a mis-tap: `Delivered` to
`Ready` (both apps), `Cancelled` to `Pending` (tracker orders only: a DonburiX cancel already put its
stock back on sale). Clients must accept a status that moves backwards. `Cancelled` never counts as revenue.
All dates are Asia/Jakarta (WIB, UTC+7, no DST).

## Collections

| Path | Who writes | Who reads | Notes |
|---|---|---|---|
| `admins/{uid}` | console / Admin SDK only | that admin | Allowlist. Being signed in is not admin. |
| `menu/{id}` | admin | public | `name, description, price, category, imagePath, isAvailable, sortOrder` |
| `settings/store` | admin | public | `isOpen, waNumber, openHours, announcement`. Public: no secrets. |
| `orders/{id}` | admin; DonburiX customer create/cancel/arrive | admin; customer own (`userId`) | See below |
| `orders/{id}/events/{id}` | admin | admin | Audit: `type (status/payment/edit), from, to, actor, at`. For `edit`, from/to are totals |
| `orderCounters/{YYYY-MM-DD}` | admin | admin | Tracker daily sequence |
| `donburixCounters/{YYYYMMDD}` | DonburiX customer | signed-in | DonburiX daily sequence |
| `ingredients/{id}` | admin; customer stock steps tied to own order | public | `name, category, price, stock, maxStock, sortOrder` |
| `publicOrderLookups/{ref}-{code}` | admin | anyone with the exact key (get only) | Masked name, items, total, statuses |
| `users/{uid}` | self | self, admin | `name, phone, address, fcmTokens` (size-capped) |

## Order document

Common: `orderId, source, userId, customerName, customerNameLower, items[{menuItemId,name,qty,price}],
totalAmount (int rupiah), paymentStatus, orderStatus, spiceLevel, deliveryNotes, createdAt, updatedAt`.

Tracker (`RB-YYMMDD-NNN`, auto doc id): `customerPhone (62…), subtotal, adjustment, adjustmentNote,
lookupKey, paidAt`. `paidAt` is set when marked paid and cleared when marked unpaid; "Received" figures use it. Price comes from `menu`; legacy ids are `RB-MMDD-NNN`.

DonburiX (`DX-YYYYMMDD-NNN`, doc id = orderId): `customerEmail, orderType (takeaway|dineIn),
estimatedMinutes, arrived, stockUse{ingredientId: portions}, discountCode`. A customer can cancel only while `Pending` and `Unpaid`.
Text limits: `deliveryNotes` 500, `spiceLevel` 40, `discountCode` 40 characters (or null). `items[]` may carry
`ingredientIds, note`. Total is client-supplied: treat as unverified until paid.

## Public status lookup

Key = `<orderId>-<code>`. The code is 8 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`
(crypto random), never derived from personal data. The admin shares
`/status?ref=<orderId>&code=<code>`.
