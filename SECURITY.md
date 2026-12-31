# Security and deployment

## Implemented controls

- Password and Firebase authentication remain required for protected APIs and sockets.
- Helmet supplies security headers. Production CSP permits the Firebase authentication iframe/API and configured image hosts.
- The opener policy is `same-origin-allow-popups` to support Google sign-in.
- Cross-site writes are rejected by an exact origin allowlist and Fetch Metadata checks.
- HTTP-only, SameSite=Strict JWT cookies use Secure in production. Cookie and token expiry are both 15 days.
- Login failures, registration, uploads, sends, and general API traffic have rate limits.
- Uploaded image content is checked against PNG/JPEG/GIF/WebP signatures; images are limited to 3 MB.
- Client message IDs have a unique per-sender database index. Retrying the same payload returns the same message; reusing its ID for different content returns 409.
- A MongoDB transaction commits the message and conversation summary together.
- Secrets and service-account files are excluded from git; none are exposed as VITE variables.

The default rate-limit store and socket presence are in process memory. Deploy one backend instance; shared stores/adapters are needed before scaling to multiple instances.

## Cloudinary credential rotation: account action required

The Cloudinary API secret previously shared in chat should be replaced. This cannot be completed from the product-environment upload credentials alone.

1. Open Cloudinary Console → Settings → API Keys.
2. Create a replacement key/secret with the access needed for server uploads and asset cleanup.
3. Put the new values into the ignored backend environment or your deployment secret store.
4. Restart the backend and run `npm run test:all -- --uploads`.
5. After verification succeeds, disable the old key.

Do not paste the replacement secret into source code, screenshots, test reports, or browser configuration.

Official instructions: https://cloudinary.com/documentation/solution_overview#rotating_api_keys_in_the_console

## Firebase web configuration

The frontend uses `VITE_FIREBASE_API_KEY` from its build environment instead of hardcoding a key in source. This is a public browser identifier, not a secret; it remains visible in the bundled JavaScript. Set appropriate API restrictions in Google Cloud and verify Firebase Authentication authorized domains. Keep service-account JSON and other server credentials out of all `VITE_*` variables. Use Firebase Security Rules and App Check as appropriate for any Firebase data services in use.

Before replacing a browser key, test the replacement with a preview build, verify Google sign-in, and only then remove an obsolete key. Moving a key to an environment variable does not invalidate earlier commits.

See https://firebase.google.com/docs/projects/api-keys.

## Deployment configuration

Set NODE_ENV=production, APP_ORIGIN to the exact HTTPS origin, a strong JWT_SECRET, and a transaction-capable MongoDB URI. Use TLS at the hosting edge. Keep Firebase service-account JSON outside the repository or use Application Default Credentials.

Do not set trust proxy broadly. Configure TRUST_PROXY_HOPS only for your actual trusted proxy topology.

Rate-limit defaults can be configured through API_RATE_LIMIT, AUTH_RATE_LIMIT, SIGNUP_RATE_LIMIT, UPLOAD_RATE_LIMIT, and SEND_RATE_LIMIT. The isolated test harness increases only its own general API allowance to accommodate automated requests.

## Verification limits

A fresh Google account chooser/consent flow requires an interactive account and is not automated. Firebase-backed model validation, invalid-token rejection, and compatible production popup/CSP headers are tested. The workflow is configured locally; its first hosted GitHub run happens after pushing.
