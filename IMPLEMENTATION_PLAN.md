# RiceBowl Daily Kitchen — Master Implementation Plan

> **Target Model / Agent:** Claude Opus / Advanced AI Coding Agent  
> **Project Root:** `C:\ricebowltracker`  
> **Tech Stack:** React 19, Vite, Mantine UI v9, Firebase Auth & Firestore, PostCSS, Tabler Icons, Dayjs  
> **Business Workflow Model:**  
> - Orders are placed **manually via direct chat (WhatsApp / DM)**.  
> - Owner/Admin enters and manages the sales records in the Admin portal.  
> - The active menu consists of **2 items only**: **"Ricebowl"** and **"Lunch Catering"**.  
> - Storefront functions as a catalog with direct WhatsApp order links.  
> - Public Payment Status page lets customers verify their payment status without exposing private data.

---

## Architecture Flaws Addressed

### A. Customer Data Privacy Leak on Public Search
- **Issue:** `PaymentStatusPage.jsx` downloads the entire `orders` collection to the client. Any visitor inspecting network/state can view every customer's name, order history, notes, and totals.
- **Fix:** Separate the admin order hook from a public search function. Public searches must query Firestore server-side by exact `customerName` or `orderId` (e.g., `RB-MMDD-NNN`) and return only safe display fields.

### B. Potential Data Query Limits & Costs (Direct Client Sorts & Full Collection Scan)
- **Issue:** In `useOrders.js`, the query listens to the entire collection with `onSnapshot(collection(db, 'orders'), ...)` and sorts in memory. As historical orders accumulate into hundreds or thousands, every page refresh causes heavy Firestore read costs and memory consumption.
- **Fix:** 
  1. Add compound indexing on `createdAt desc`.
  2. Bound the active listener in the Admin dashboard to the **last 30 days** by default using `where('createdAt', '>=', startOf30DaysAgo)` and `orderBy('createdAt', 'desc')`.
  3. Provide an on-demand historical search or archive pagination for older orders.

---

## Phase 1: Security & Query Optimization (Critical)

### 1.1 Firestore Security Rules (`firestore.rules`)
- **Action Items:**
  1. Create `firestore.rules` at the project root:
     ```javascript
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         function isAdmin() {
           return request.auth != null;
         }

         // Menu: Public read, Admin write
         match /menu/{menuId} {
           allow read: if true;
           allow write: if isAdmin();
         }

         // Orders:
         // - Admin has full read/write access
         // - Public can only query specific records (limit <= 5) for payment verification
         match /orders/{orderId} {
           allow read: if isAdmin() || (request.query.limit <= 5);
           allow write: if isAdmin();
         }
       }
     }
     ```
  2. Reference `firestore.rules` in `firebase.json`.

### 1.2 Optimize `useOrders.js` (Cost & Memory Control)
- **Action Items:**
  1. Refactor `useOrders.js` to bound real-time queries to recent orders (default: last 30 days):
     ```javascript
     const thirtyDaysAgo = dayjs().subtract(30, 'day').startOf('day').toDate();
     const ordersQuery = query(
       collection(db, 'orders'),
       where('createdAt', '>=', thirtyDaysAgo),
       orderBy('createdAt', 'desc')
     );
     ```
  2. Implement an optional date range fetcher for historical data beyond 30 days.

### 1.3 Secure Public Order Verification (`src/hooks/usePublicOrderSearch.js`)
- **Action Items:**
  1. Create a lightweight hook `usePublicOrderSearch` for `PaymentStatusPage.jsx`.
  2. Do **not** load the collection on mount.
  3. Only execute a Firestore query when the user submits a search:
     ```javascript
     const q = query(
       collection(db, 'orders'),
       where('customerName', '==', searchInput.trim()),
       limit(5)
     );
     ```
  4. Strip any sensitive admin notes before displaying results.

---

## Phase 2: Workflow & Catalog Realignment (2-Menu Model + WhatsApp Chat Order)

### 2.1 Align Catalog to 2 Active Menus
- **Active Menu Items:**
  1. **Ricebowl:** Rp 25.000 (Nasi hangat pulen, ayam suwir rempah, telur, sayur/acar, sambal khas).
  2. **Lunch Catering:** Rp 35.000 (Paket makan siang bergizi premium lengkap untuk kebutuhan harian & kantor).
- **Action Items:**
  1. Update `StorefrontPage.jsx` and `MENU_SYNC_DATA` in `DashboardPage.jsx` to reflect only these 2 active offerings.
  2. Remove or deactivate "Breakfast Catering" from active view.

### 2.2 Direct WhatsApp Order Button on Menu Cards
- **Action Items:**
  1. On each menu card in `StorefrontPage.jsx`, add a primary action button: **"Pesan via WhatsApp"**.
  2. When clicked, generate a pre-formatted WhatsApp chat link with your business phone number:
     ```javascript
     const phone = '6281282836222'; // Configured WhatsApp number
     const message = encodeURIComponent(
       `Halo Hokihana, saya ingin memesan:\n` +
       `• Menu: ${item.name} (${formatCurrency(item.price)})\n` +
       `• Jumlah porsi: \n` +
       `• Level pedas: (Normal / Pedas / Extra Pedas)\n` +
       `• Catatan & Alamat Pengiriman:\n\n` +
       `Mohon info total dan pembayarannya ya. Terima kasih!`
     );
     window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
     ```
  3. Include a "Cara Pemesanan" card guiding customers through the simple 3-step process: (1) Chat order, (2) Transfer/QRIS, (3) Check status on `/status`.

---

## Phase 3: Streamlined Admin Sales Tracking & Bookkeeping

### 3.1 Fast Manual Order Entry Drawer (`OrderManagementPage.jsx`)
- **Action Items:**
  1. Pre-populate item select dropdown with the 2 active menus ("Ricebowl" and "Lunch Catering").
  2. Set default spice level to "Normal".
  3. Add quick-fill buttons for common quantities (e.g. 1, 2, 5, 10 porsi).
  4. Auto-calculate total and keep manual override option for delivery fee or custom discounts.

### 3.2 Export to CSV / Excel for Bookkeeping
- **Action Items:**
  1. Add an **"Export CSV"** button in `OrderManagementPage.jsx`.
  2. Generate downloadable CSV containing: `Order ID`, `Date`, `Customer Name`, `Items`, `Total (IDR)`, `Payment Status`, `Order Status`, `Spice Level`, `Notes`.
  3. Filter export by current table view or selected date.

### 3.3 Dashboard Revenue & Unpaid Tracker (`DashboardPage.jsx`)
- **Action Items:**
  1. Maintain clean stat cards: Today's Orders, Today's Revenue, Week's Revenue, and Unpaid Count.
  2. Quick-filter list to view all unpaid orders needing customer follow-up.
  3. Maintain 7-day revenue bar chart using the optimized 30-day order set.

---

## Step-by-Step Execution Prompts for Claude Opus

When prompting Claude Opus, execute each phase sequentially:

```text
Prompt 1 — Security & Query Optimization:
"Claude, execute Phase 1 of IMPLEMENTATION_PLAN.md:
1. Create firestore.rules and update firebase.json.
2. Refactor src/hooks/useOrders.js to restrict the active Firestore listener to the last 30 days using indexed query (createdAt >= 30 days ago, orderBy createdAt desc).
3. Create src/hooks/usePublicOrderSearch.js and update PaymentStatusPage.jsx so it only queries Firestore on demand by exact name or orderId without downloading the full collection."
```

```text
Prompt 2 — Catalog & WhatsApp Workflow Alignment:
"Claude, execute Phase 2 of IMPLEMENTATION_PLAN.md:
1. Update StorefrontPage.jsx and DashboardPage.jsx to strictly feature the 2 active menu items ('Ricebowl' and 'Lunch Catering').
2. Add a 'Pesan via WhatsApp' button on each menu card that generates a structured WhatsApp message URL.
3. Update the 'Cara Pemesanan' guide to match the manual chat-order workflow."
```

```text
Prompt 3 — Admin Sales Management & CSV Export:
"Claude, execute Phase 3 of IMPLEMENTATION_PLAN.md:
1. Streamline the order creation form in OrderManagementPage.jsx for the 2 active menu items with quick quantity buttons.
2. Add an 'Export to CSV' button in OrderManagementPage.jsx to download order records for accounting.
3. Run 'npm run lint' and 'npm run build' to verify everything compiles cleanly."
```
