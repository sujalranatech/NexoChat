# Vercel deployment

Import `sujalranatech/NexoChat` from GitHub with the repository root `./` and the Services preset. The root `vercel.json` builds the Vite frontend and Express backend together. `/api/*`, `/socket.io/*`, and `/health` reach the backend; other paths reach the frontend. Both use the same HTTPS origin and cookies. No separate backend hosting or frontend API URL is needed.

Set `VITE_FIREBASE_API_KEY` in the Vercel project environment for the frontend build (Production, and Preview if needed) to the restricted Firebase browser key. This value is visible in the browser; it is not a server credential. Set it before deploying this change, so Google sign-in continues to work.

Set these server environment variables in the Vercel project before deployment:

- `MONGO_DB_URI`: Atlas replica-set connection string.
- `JWT_SECRET`: a random secret of at least 32 characters.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete service-account JSON for `nexochat-49933`.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `NODE_ENV=production`.

Vercel supplies `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL`; these exact hosts are allowed automatically. Add `APP_ORIGIN=https://your-custom-domain` if using a custom domain. Do not use wildcard origins. Keep credentials out of GitHub, frontend `VITE_*` variables and build logs. `.vercelignore` excludes local `.env` files and service-account JSON from CLI uploads; function bundling also excludes credential files.

MongoDB Atlas Network Access must permit Vercel's outbound connections. Allowing only your computer's IP is insufficient. Configure an appropriate Atlas access rule or supported private/static egress arrangement before using the deployed backend.

Firebase Console → Authentication → Settings → Authorized domains must include the production hostname shown by Vercel (hostname only, without `https://`). Google sign-in must be enabled in Sign-in method.

Socket.IO uses WebSocket transport directly. Its MongoDB adapter shares messages, typing and presence across function instances using a TTL event collection. MongoDB also stores atomic expiring rate-limit counters. Atlas must support change streams (replica set or sharded cluster). Reconnects refetch persisted message history; an instance ending does not remove messages. The function duration is 300 seconds, so reconnection is expected. Image uploads are limited to 3 MB to fit Vercel's request-size limit after base64 encoding.

Run `npm run test:all` before pushing. It includes an isolated two-instance check for cross-instance delivery, persisted history, typing, multi-tab presence, and shared rate-limit counters. Local single-server development continues to work without Vercel.

The GitHub integration automatically deploys later pushes to `main`. Inspect the Vercel deployment and build logs to confirm the release is Ready. Keep preview and production databases separate if untrusted preview code will run.
