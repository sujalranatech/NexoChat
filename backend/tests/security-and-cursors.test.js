import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import { once } from "node:events";
import {
  securityHeaders,
  createLimiter,
  originGuard,
  allowedOrigins,
  validateProductionConfig,
} from "../config/security.js";
import {
  encodeCursor,
  decodeCursor,
  cursorFilter,
} from "../utils/messageCursor.js";
import { validateImage } from "../utils/uploadImage.js";
import { SESSION_SECONDS } from "../utils/generateTokens.js";
test("Vercel allows its exact deployment hosts, without trusting arbitrary preview domains", () => {
  const keys = ["VERCEL", "VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL", "NODE_ENV", "APP_ORIGIN", "JWT_SECRET"];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, {
      VERCEL: "1", NODE_ENV: "production", APP_ORIGIN: "",
      VERCEL_URL: "nexochat-deployment.example.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "nexochat-production.example.vercel.app",
      JWT_SECRET: "temporary-validation-secret-of-at-least-32-characters",
    });
    assert.deepEqual(allowedOrigins(), [
      "https://nexochat-deployment.example.vercel.app",
      "https://nexochat-production.example.vercel.app",
    ]);
    validateProductionConfig();
    assert.ok(!allowedOrigins().includes("https://unrelated.vercel.app"));
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
test("cursor preserves stable ordering when timestamps match", () => {
  const message = { _id: new mongoose.Types.ObjectId(), createdAt: new Date() },
    decoded = decodeCursor(encodeCursor(message));
  assert.equal(String(decoded._id), String(message._id));
  assert.equal(+decoded.createdAt, +message.createdAt);
  assert.ok(cursorFilter(decoded, "before").$or[1]._id.$lt);
  assert.ok(cursorFilter(decoded, "after").$or[1]._id.$gt);
});
test("invalid or oversized cursors fail validation", () => {
  for (const cursor of [
    "not-a-cursor",
    "a".repeat(257),
    Buffer.from(JSON.stringify({ t: "invalid", i: "x" })).toString("base64url"),
  ])
    assert.throws(() => decodeCursor(cursor));
});
test("image validation checks content rather than trusting the data URL", () => {
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  assert.ok(validateImage(png).length > 0);
  for (const image of [
    "data:image/png;base64,aGVsbG8=",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/jpeg;base64," + png.split(",")[1],
  ])
    assert.throws(() => validateImage(image));
});
test("session expiry is the same fifteen-day duration as the cookie", () =>
  assert.equal(SESSION_SECONDS, 15 * 24 * 60 * 60));
test("security headers preserve Google popups, cross-site writes are rejected, and rate limits return 429", async (t) => {
  const app = express();
  app.use(securityHeaders());
  app.use(originGuard);
  app.get("/limited", createLimiter(2), (_req, res) => res.json({ ok: true }));
  app.post("/write", (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  let response = await fetch(origin + "/limited");
  assert.equal(
    response.headers.get("cross-origin-opener-policy"),
    "same-origin-allow-popups",
  );
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-powered-by"), null);
  await response.text();
  response = await fetch(origin + "/limited");
  assert.equal(response.status, 200);
  await response.text();
  response = await fetch(origin + "/limited");
  assert.equal(response.status, 429);
  assert.ok(response.headers.get("retry-after"));
  await response.text();
  response = await fetch(origin + "/write", {
    method: "POST",
    headers: { Origin: "https://untrusted.invalid" },
  });
  assert.equal(response.status, 403);
  await response.text();
  response = await fetch(origin + "/write", {
    method: "POST",
    headers: { Origin: allowedOrigins()[0] },
  });
  assert.equal(response.status, 200);
  await response.text();
});
