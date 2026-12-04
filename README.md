# Seatwise

Limited-capacity event booking built with React 19, TanStack Start, TypeScript, Tailwind CSS, and PostgreSQL on Lovable Cloud.

## What works

- Email/password signup and login, Google and Lovable sign-in, logout, and password reset.
- Any signed-in account can organise an event with a fixed capacity.
- Signed-in event browsing with availability refreshed every five seconds.
- Seat holds for exactly two minutes, a visible countdown, confirmation and cancellation.
- Private holds and bookings, including cancelled and expired history.

Signed-out event previews are editorial examples, not live availability. Dates are displayed and entered in India Standard Time. Seat capacity cannot be edited after creation. There is no payment flow.

## Run locally

Prerequisites: Bun and access to the configured backend. The public backend configuration in `.env` is not a privileged secret; database access is still protected by authentication, grants and RLS.

```sh
bun install
bun run dev
```

Vite prints the local URL. For a separate environment, configure the client with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_SUPABASE_PROJECT_ID`. Server requests additionally require `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Never prefix privileged credentials with `VITE_`.

## Database setup

The applied, self-contained SQL is in `drizzle/migrations/0000_transactional_event_booking.sql`. A new compatible PostgreSQL/Auth environment needs this migration applied once, after its auth schema and standard roles exist. It creates events, holds, bookings, access grants, RLS policies, six authenticated RPCs and sample events. No app-startup seeding is performed. In Lovable, ask Lovable to apply the migration rather than changing the generated migration journal.

Email/password and the Google/Lovable providers are enabled on the project's hosted backend. Email confirmation stays enabled; successful signup without a session displays a confirmation notice, not a signed-in state. Configure origin/redirect allowlists for a separate host. Google/Lovable sign-in uses Lovable's managed broker, so another host needs provider/runtime configuration; do not assume it works without setup.

## Guarantees

### G1: no oversell

`place_hold` locks the event with `SELECT ... FOR UPDATE`. While holding that lock, it samples database time, sums active holds and confirmed bookings, and inserts only if enough seats remain. Confirmations and cancellations acquire the same event lock. User table-write privileges are not granted, so ordinary callers cannot bypass these functions. No application memory or client-side check is trusted for inventory. The locking system serializes claims, but does not promise strict FIFO scheduling.

### G2: expiry

An active hold is `status = 'held' AND expires_at > database_time`. Expired holds immediately stop counting in read and claim queries; no background sweeper is needed. Expired confirmation is rejected. The UI refreshes availability every five seconds, but claim-time checks always use current database time.

### G3: idempotency

A transaction advisory lock serializes `(user_id, idempotency_key)`. Unique constraints cover `(user_id, idempotency_key)` and `hold_id`. A booking stores its initial result; retries with that key and hold return exactly that result. Reusing a key for a different hold is refused. A cancelled booking's retry returns its original result without reactivating it; the current status comes from My bookings.

### G4: ownership

Server functions require a verified bearer token. SQL derives identity from `auth.uid()`, never a supplied owner ID. Confirmation and cancellation select only the caller's rows; private history and table-read policies filter by the caller's ID. Anonymous execution and direct user writes are revoked.

### G5: reconciliation

`available = capacity - sum(unexpired held seats) - sum(confirmed booking seats)`.

Confirmation marks the hold confirmed and creates its booking in one transaction, so it is never counted twice. Cancellation changes status without a fragile counter increment. Repeated cancellation cannot double-release seats.

Security-definer functions are intentionally callable by authenticated users, with an empty search path and schema-qualified objects. The security linter flags those six functions as warnings; this is the controlled transactional write boundary, not unrestricted table access.

## Tests

```sh
bunx vitest run --maxWorkers=2
```

The real database suite is opt-in and never mocks the database. In an isolated test environment, provide `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` securely, then run:

```sh
RUN_DATABASE_TESTS=1 bunx vitest run src/test/booking-database.test.ts --maxWorkers=2
```

It creates two confirmed test accounts and isolated events, runs 30 simultaneous claims against seven seats, races for one final seat, waits a real 121 seconds for TTL expiry, retries confirmation concurrently 20 times, tests owner rejection and verifies reconciliation. It removes its fixtures afterwards. The service key is only used by the Node test runner for fixtures; never include it in source or browser configuration. Normal application code does not require it.

### Verification status

- Four routing/input tests passed.
- Seven real-database tests are included but **not yet run successfully**. The initial attempt failed because the shared browser test setup referenced `window` in a Node test; that setup was corrected. The later run intentionally skipped real database tests because test-account access was not approved.
- Desktop and mobile public browsing, category filtering, search, reserve-sign-in dialog and auth navigation passed; no browser runtime errors or horizontal overflow observed.
- All desktop images loaded. Mobile images below the viewport use lazy loading.
- Signed-in create → hold → confirm → read-back → cancel: **UNVERIFIED**. Temporary test-account sign-in was declined. Email delivery, OAuth completion and password-reset email round-trip remain unverified.
- Latest preview build check passed.

This is not a claim that G1–G5 have passed a real concurrency test. Run the opt-in suite and signed-in flow before submitting.

## Images and portability

Event images are hosted asset pointers under `src/assets`. Their `/__l5e/assets-v1/` URLs are served by Lovable. A separate host needs those assets downloaded/rehosted and the pointers updated. Photos are illustrative, not photos of the fictional sample venues.

## Deploy and submit

1. In Lovable, Publish → Publish changes to obtain a public application URL. Preview is not a permanent public deployment.
2. In Project Settings → Git, connect GitHub. Lovable creates a new private repository; it cannot connect an already-existing repository. Confirm the provider's repository visibility at the required time.
3. Verify the five guarantees, sign-up/sign-in, and the complete booking flow on the public URL.
4. Review `PROMPTS.md` and add your own genuine reflections and test outcomes.
5. Submit the live URL and repository URL on the challenge site yourself. This project does not include the submission site's URL or account details and no submission has been made.

The challenge text is inconsistent about seven days and the date range and does not specify a timezone for its midnight deadline. Verify the actual deadline on the challenge site rather than relying on this app.

## Download scope

The ZIP contains source, public configuration, migrations, tests and documentation. It excludes repository metadata, dependencies, build/cache output and private platform metadata. Database rows, user accounts and session credentials are not part of a source download.
