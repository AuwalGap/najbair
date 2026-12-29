# Najbair backend MVP

Real backend foundation for Najbair: accounts, trips, one-service-at-a-time
bookings (flight / hotel / transfer), orders, money ledger, payment webhook,
and Al Kiswah transport webhook + adapter. Zero runtime dependencies
(Node.js 20+ standard library only), so the same code runs on a laptop,
Render free (testing), and a Truehost VPS (production) via Docker.

**Status: MVP, not live-money ready.** Payment provider is a mock webhook
contract; Platnova is a placeholder; persistence is a JSON file until the
Postgres repository is switched on. No real keys are in this folder.

## Run locally
```bash
cp .env.example .env   # fill secrets; or export them in your shell
AUTH_SECRET=dev PAYMENT_WEBHOOK_SECRET=dev ALKISWAH_WEBHOOK_SECRET=dev npm start
# http://localhost:3000/health
npm test               # node --test, 8 tests
```

## API (JSON; money = integer kobo for NGN)
| Route | Auth | Purpose |
|---|---|---|
| GET / · GET /health | – | Human root page, health + provider configured flags |
| POST /api/auth/register · /login | – | scrypt-hashed password, HMAC token (7 days) |
| GET/PATCH /api/profile | Bearer | Own profile (never returns password hash) |
| POST/GET /api/trips · GET /api/trips/:id | Bearer | Trips; detail includes its bookings |
| GET /api/catalogue | Bearer | Server price list (sample/test prices, clearly marked) |
| POST /api/quotes | Bearer | Create a server-priced locked quote. Body: sku, quantity? (hotel nights / flight passengers, 1–30), tripId?, details?. Returns quote id, customer/supplier/fee/margin in kobo, pricingBasis, expiresAt (default 30 min) |
| GET /api/quotes/:id | Bearer | Own quote only |
| POST /api/bookings | Bearer | One service = one booking + one order. Body: quoteId (required), tripId?, details?. Amounts/title/service come ONLY from the locked quote; client-sent price fields are ignored (`ignoredClientPrices: true`). Quote is single-use, owner-only, expiry enforced |
| GET /api/bookings · /:id · POST /:id/cancel | Bearer | Own bookings; detail includes order + ledger. Paid cancel → `cancellation_requested` (provider cancel + refund still required) |
| GET /api/orders · /:id | Bearer | Own orders + ledger entries |
| POST /api/bookings/:id/test-pay | Bearer (owner) | TEST money circle only: 403 unless `ALLOW_TEST_PAYMENTS=true`. Idempotent; marks order paid, writes the 4 ledger entries once, booking → `paid_awaiting_supplier`, clearly flagged `testPayment` |
| GET /admin | – | Professional admin dashboard (navy/gold, sidebar menus: Dashboard, Bookings, Payments, Ledger, Customers, Quotes, Catalogue, Suppliers, Settings); token typed in page, kept in memory only |
| GET /api/admin/* (summary, bookings, bookings/:id, orders, ledger, customers, quotes, catalogue, suppliers, settings, activity) | `x-admin-token` header | 401 when `ADMIN_TOKEN` unset/wrong (timing-safe). Read-only. Search/filter/pagination on lists; money totals from ledger (net of refunds); today/7-day Africa/Lagos; secret values never returned, only set/not-set flags |
| POST /webhooks/payment | HMAC | Mock payment provider (below) |
| POST /webhooks/alkiswah | HMAC | Al Kiswah status updates (below) |
| GET /api/providers/alkiswah/products · POST quote/book/cancel | Bearer | Adapter proxy; 503 until `ALKISWAH_API_KEY` env is set |
| GET /api/providers/platnova/status | Bearer | Placeholder status; no live calls |

### Booking / order states
Booking: `pending_payment → paid_awaiting_supplier → supplier_confirmed →
completed`, plus `supplier_booking_failed`, `cancellation_requested`,
`cancelled`, `refunded`, `no_show`.
Order: `awaiting_payment → paid → refunded`, plus `payment_failed`, `cancelled`.
A failed service refunds on its own; other services on the same trip are
untouched, matching the one-at-a-time buying model.

### Ledger
Written once when payment confirms: `customer_payment` (credit),
`supplier_payable`, `payment_fee`, `margin_retained` (debits), all NGN kobo.
Refund writes reversal entries. Duplicate webhooks never write twice.

### Payment webhook (mock contract — replace with the real provider's)
Header `x-webhook-signature` = hex HMAC-SHA256(raw body, `PAYMENT_WEBHOOK_SECRET`).
Body: `{eventId, type: payment.confirmed|payment.failed|payment.refunded,
orderId, amountMinor, currency: "NGN", providerRef}`. Idempotent by
`eventId`; amount must match the order. On `payment.confirmed`, if the
booking is an Al Kiswah transfer with `details.providerPayload` and
`ALKISWAH_API_KEY` is set, the supplier booking is sent automatically with
the booking id as idempotency key; otherwise it waits visibly as
`paid_awaiting_supplier`.

### Al Kiswah webhook
Header `x-alkiswah-signature: t=<unix>,v1=<hmac hex>` over `<t>.<rawBody>`
with `ALKISWAH_WEBHOOK_SECRET`, 5-minute tolerance, timing-safe compare.
Duplicate `x-alkiswah-delivery` ids are ignored. Booking is matched by
`providerRef` and its status updated; unmatched events are stored and
answered 200 so Al Kiswah stops retrying.

## Environment
See `.env.example`. `ADMIN_TOKEN` (long random value) unlocks `/admin`; `AUTH_SECRET` must be set in production (Render `generateValue`); `ALLOW_TEST_PAYMENTS=true` enables the test-pay button for testing only — never with real customers. Secrets only via env/host settings — never in code,
chat, or git. `ALKISWAH_API_KEY` decides sandbox vs live by which key
management supplies; without it the adapter refuses every call.

## Deploy: Render (free testing only)
Push this folder to a repo, create a Docker web service (or use
`render.yaml`), set the env secrets in the dashboard, health path `/health`.
Free tier sleeps after idle (~1 min wake) and its disk is ephemeral — the
JSON data file will not survive restarts. Testing only; an external pinger
can reduce sleep but cannot make free hosting production-safe.

## Deploy: Truehost VPS (production)
```bash
# On the VPS (Ubuntu): install Docker + compose plugin, clone/copy this folder
cp .env.example .env && nano .env        # real secrets, strong POSTGRES_PASSWORD
docker compose up -d --build
curl http://127.0.0.1:3000/health
```
Put HTTPS in front (Caddy is simplest: `api.yourdomain { reverse_proxy
127.0.0.1:3000 }`), point the app/website at that domain, set webhook URLs
to `https://api.yourdomain/webhooks/alkiswah` and the payment provider's.
Back up the `backend-data` and `postgres-data` volumes daily; test a restore.

## Postgres migration path
`docker-compose.yml` already runs Postgres 16 and `migrations/001_init.sql`
creates the schema (unique constraints enforce webhook idempotency in the
database). Next step: implement a `PostgresStore` with the same
insert/find/findOne/update interface as `src/store.mjs` (add the `pg`
package then), import the JSON file once, and run one backend replica.
Until then: JSON store = single process, small scale, back up `data/db.json`.

## Honest limits / next work
- No email verification, password reset, rate limiting, or admin roles yet.
- Payment provider is mock; connect the chosen licensed provider's real
  checkout + webhook format and refund API before taking money.
- Platnova flights/hotels are placeholders pending management account,
  written fees, and Travel enablement.
- Prices now come from server-side locked quotes (`src/catalogue.mjs`),
  never from the client — but catalogue prices are still SAMPLE/test:
  transfers use the Al Kiswah list SAR × `NGN_PER_SAR` (default 400) with
  an assumed 20%-below-list supplier net that is NOT agreed yet, and
  hotels/flights are sample NGN. Replace with real supplier-API prices
  (Platnova/Al Kiswah agreed net rates, live FX + buffer) before live money.
- Add customer notifications and monitoring/alerts.
