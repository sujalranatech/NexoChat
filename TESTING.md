# Verification report

## Latest complete pipeline

Command: `npm run test:all -- --uploads`

| Stage | Result |
| --- | --- |
| Frontend lint | Passed |
| Frontend state/avatar/refresh/reliability tests | 15 passed |
| Backend authentication/profile/security/cursor tests | 14 passed |
| Production build | Passed |
| Production startup/static frontend/CSP/popup headers | Passed |
| API/socket integration checks with real Cloudinary uploads | 39 passed |
| Desktop Chromium browser cases | 7 passed |
| Mobile Chromium browser cases | 7 passed |
| Two-instance delivery, history, typing, presence and atomic rate limits | Passed |

The full pipeline uses its own temporary local MongoDB replica set and an ephemeral session secret. Production/Atlas conversations are not changed. Temporary accounts, test messages, and generated Cloudinary images are cleaned up.

## Coverage

API and database tests exercise password registration/login/logout, conflicting usernames, private field omission, Firebase-token rejection, authenticated sockets, multi-tab presence, typing event routing, live messaging/replies, concurrent sends, sequential/concurrent idempotent retries, conflicting retry payloads, delivery/read receipts, unread count clearing, invalid read targets, stable before/after cursors, invalid page requests, origin checks, recipient validation, and real image/profile uploads with history reload.

Browser tests run the same seven cases at desktop and phone sizes:

1. Live typing, message previews, unread badges, read receipts, and refresh persistence.
2. Failed network send followed by retry with no duplicate database message.
3. Initial 30-message page, loading older messages by scrolling, and scroll anchoring.
4. Offline period followed by reconnect and retrieval of missed messages.
5. Profile gender, avatar reset, bio, appearance, and session persistence.
6. Logout, incorrect password, and signup mismatch validation.
7. Real Cloudinary profile/message images and reload persistence.

Security unit tests cover the configured headers, compatible popup policy, 429 response/Retry-After, cross-site write rejection, matching token/cookie duration, cursor validation, and image content validation.

## Repeat the checks

Install dependencies in backend and frontend. Install Playwright's browser:

```powershell
cd frontend
npx playwright install --only-shell chromium
cd ..
npm run test:all
```

Use `npm run test:all -- --uploads` when Cloudinary is configured. Without that flag, real-upload browser cases are explicitly skipped.

The first run downloads MongoDB 7.0.24 to the ignored project cache. Test API/frontend ports are 5100/3100; the production startup smoke check uses 5200. Two additional backend instances on 5301/5302 check shared rate limits, cross-instance messages, history, typing and multi-tab presence through MongoDB. The runner stops these temporary services afterward.

A browser HTML report is generated at `frontend/playwright-report/index.html`; failure screenshots and traces go into `frontend/test-results`. These outputs are ignored by git. The GitHub Actions workflow uploads the report as an artifact.

## Remaining account/deployment steps

- Rotate the previously shared Cloudinary key/secret in the Cloudinary Console, then update the backend environment and verify before disabling the old key.
- A fresh Google OAuth consent flow is a manual account check; it is not counted as an automated pass.
- Hosted GitHub CI runs the same suite with real Cloudinary uploads disabled.
- This suite is functional verification, not a production load test or exhaustive browser compatibility audit.

Atlas connectivity was restored after the user updated the current-IP allowlist. Existing message field spelling (`reciverId`) is retained for compatibility; no destructive data migration is required.
