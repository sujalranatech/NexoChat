# NexoChat

A React and Express chat application with Google/password sign-in, Cloudinary images, and Socket.IO messaging.

## Features

- Inbox previews, timestamps, unread counts, and newest-conversation ordering.
- Optimistic sending, failed-message retry, and duplicate-safe client message IDs.
- Atomic MongoDB message/conversation writes.
- Sending, sent, delivered, and read states.
- Typing indicators, multi-tab presence, and recovery of missed messages after reconnect.
- Cursor-paginated history: 30 messages initially, with older messages loaded on scroll.
- Profile settings, gender-based default avatars, image uploads, and light/dark appearance.
- Login/signup/upload/send rate limits, image content validation, origin checks, and production security headers.

## Local development

Use Node.js 22 or newer.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
```

Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_FIREBASE_API_KEY` to the restricted browser API key from the Firebase web app configuration. This value is public in the compiled client bundle; never use a service-account key here. Configure `backend/.env` using `backend/.env.example`. MongoDB must support transactions: Atlas or a local replica set. Keep the Firebase service-account JSON at `backend/config/serviceAccountKey.json`, set `FIREBASE_SERVICE_ACCOUNT_PATH`, or supply the complete JSON in the server-only `FIREBASE_SERVICE_ACCOUNT_JSON` environment variable. Google Application Default Credentials are also supported.

Cloudinary requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Keep these on the backend.

Start each server in a separate terminal:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev -- --host 127.0.0.1 --port 3002 --strictPort
```

Open http://127.0.0.1:3002. Firebase Authentication must have Google enabled and authorize the local hostname.

## Verification

```powershell
cd frontend
npx playwright install --only-shell chromium
cd ..
npm run test:all
```

The runner creates an isolated temporary MongoDB replica set, generates its own session secret, builds the frontend, checks production startup, runs unit/API checks, and runs desktop/mobile Chromium browser tests. It does not use or modify your Atlas conversations.

The first run downloads MongoDB. Test cache and database files live under the backend's ignored `node_modules/.cache` directory.

To include real Cloudinary uploads and cleanup:

```powershell
npm run test:all -- --uploads
```

Without `--uploads`, the two real-upload browser cases are explicitly skipped. Cloudinary credentials are not required in CI.

See `TESTING.md` for coverage and `SECURITY.md` for deployment and credential rotation.

## Production

```powershell
npm run build --prefix frontend
```

Set `VITE_FIREBASE_API_KEY` in the frontend build environment before building. Configure the backend environment with:

- `NODE_ENV=production`
- A MongoDB replica-set connection URI.
- A random `JWT_SECRET` of at least 32 characters.
- `APP_ORIGIN=https://your-chat-domain.example` (the exact origin).
- Firebase credentials and matching frontend Firebase configuration.
- Cloudinary credentials.

Then run `npm start` inside `backend`. Express serves `frontend/dist` and the API/socket endpoints from one origin. Terminate HTTPS at your trusted hosting proxy. Set `TRUST_PROXY_HOPS` only if your deployment has a known number of trusted proxy hops.

The included GitHub Actions workflow runs verification on pushes and pull requests. Deployment itself is not automatically published.
