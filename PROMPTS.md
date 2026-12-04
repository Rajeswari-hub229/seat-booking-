# AI collaboration record

This records AI-assisted decisions and actual corrections. It does not claim the applicant independently caught issues or performed actions they have not performed.

## Problem statement
Build the supplied limited-capacity booking challenge with accounts, events, two-minute holds, retry-safe confirmation, cancellation and private booking history.

Decision: use PostgreSQL transactions, not application memory or client-side availability checks. Every inventory mutation locks the same event row. Users have no direct table write permission. Authenticated database functions derive ownership from `auth.uid()`.

## Expiry and reconciliation review
Risk: decrementing a counter and relying on a periodic job can strand seats or double-release them.

Design: no stored remaining-seat counter. Availability is capacity minus unexpired held seats minus confirmed booking seats. Expired holds are ignored on every read and claim. Sample the clock after acquiring the event lock, rather than transaction-start time after a long wait.

## Confirmation retries review
Risk: checking an idempotency key in application code races under concurrency.

Design: serialize user/key pairs with a transaction advisory lock, enforce unique `(user_id, idempotency_key)` and `hold_id`, and store the original result. Reuse for another hold is refused. A confirmed hold no longer counts as held inventory.

## Actual AI mistake: event photography
The AI chose a pottery photo URL that returned HTTP 404. Image generation was declined. The broken URL must be replaced with a successfully downloaded photograph, not a placeholder.

## Deliverable limits
AI cannot connect the project to the applicant's GitHub account or fill unknown submission questions truthfully. Repository connection and challenge-site submission require the applicant. No fabricated repository URL, submission or personal reflection is included.

## Verification
Test results and further corrections are recorded as they happen. README explains how to run the real database tests.

## Actual AI mistake: test setup
The initial real-database test command failed before executing any database tests: the shared setup unconditionally referenced `window`, which is absent in the Node test environment. Correction: browser mocks now run only when `window` exists. Routing and input tests subsequently passed (4 tests); database tests remain unverified because test-account access was not approved.

## Recovery-session review
A recovery URL hash may be consumed by the auth client before the reset screen checks it. Correction: the single root auth listener now also records `PASSWORD_RECOVERY`, and the reset page requires a verified user plus either the recovery hash or that recovery event. No competing auth subscription was added.

## Public browser verification
Desktop and 390px mobile checks verified category filters, event search, the reservation sign-in dialog and navigation to the sign-in page. No runtime exceptions or horizontal overflow. Signed-in booking and real concurrency checks are explicitly not claimed as passed. Generated images and temporary test-account access were declined; a working downloaded pottery photograph replaced the broken original URL.
