import "dotenv/config";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { MongoRateLimitStore } from "./mongoRateLimitStore.js";
export const allowedOrigins = () => [
  ...new Set([
    ...(process.env.APP_ORIGIN
      ? process.env.APP_ORIGIN.split(",").map((value) => value.trim())
      : process.env.NODE_ENV === "production"
        ? []
        : [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3002",
            "http://127.0.0.1:3002",
          ]),
    ...(process.env.VERCEL
      ? [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
          .filter(Boolean)
          .map((host) => "https://" + host)
      : []),
  ]),
];
export const securityHeaders = () =>
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    strictTransportSecurity:
      process.env.NODE_ENV === "production"
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
    contentSecurityPolicy:
      process.env.NODE_ENV === "production"
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "https://apis.google.com"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: [
                "'self'",
                "data:",
                "blob:",
                "https://res.cloudinary.com",
                "https://cdn-icons-png.flaticon.com",
                "https://static.vecteezy.com",
                "https://*.googleusercontent.com",
                "https://www.gstatic.com",
              ],
              connectSrc: [
                "'self'",
                "https://*.googleapis.com",
                "https://*.firebaseio.com",
                "wss://*.firebaseio.com",
                "https://*.firebaseapp.com",
              ],
              frameSrc: [
                "https://*.firebaseapp.com",
                "https://accounts.google.com",
              ],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
  });
export const createLimiter = (limit, windowMs = 60000, extra = {}, name = "api") =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again shortly." },
    ...(process.env.VERCEL || process.env.SHARED_STATE === "mongo"
      ? { store: new MongoRateLimitStore(name) } : {}),
    ...extra,
  });
export const authLimiter = createLimiter(
  Number(process.env.AUTH_RATE_LIMIT || 20),
  15 * 60000,
  { skipSuccessfulRequests: true },
  "auth",
);
export const signupLimiter = createLimiter(
  Number(
    process.env.SIGNUP_RATE_LIMIT ||
      (process.env.NODE_ENV === "production" ? 20 : 200),
  ),
  60 * 60000,
  {},
  "signup",
);
export const uploadLimiter = createLimiter(
  Number(process.env.UPLOAD_RATE_LIMIT || 30),
  60 * 60000,
  {
    skip: (req) =>
      !(req.body?.image || req.body?.profilePic?.startsWith?.("data:")),
    keyGenerator: (req) => String(req.user._id),
  },
  "upload",
);
export const sendLimiter = createLimiter(
  Number(process.env.SEND_RATE_LIMIT || 120),
  60000,
  { keyGenerator: (req) => String(req.user._id) },
  "send",
);
export function originGuard(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (
    (origin && !allowedOrigins().includes(origin)) ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    return res
      .status(403)
      .json({ error: "This request origin is not allowed." });
  next();
}
export function validateProductionConfig() {
  if (process.env.NODE_ENV !== "production") return;
  if (
    !allowedOrigins().length ||
    allowedOrigins().some((value) => !value.startsWith("https://"))
  )
    throw new Error("Set APP_ORIGIN to your HTTPS site origin.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new Error("Set a strong JWT_SECRET in the deployment environment.");
}
